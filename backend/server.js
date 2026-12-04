/**
 * 味见校园 · Express 服务端（路径 A：Node.js + SQLite）
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 启动：npm start  访问：http://localhost:3000
 */
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { zhangDb } = require('./db');

const zhangApp = express();
const ZHANG_PORT = Number(process.env.PORT) || 3000;
const ZHANG_ROOT = path.join(__dirname, '..');
const ZHANG_TOKEN_SECRET = process.env.TOKEN_SECRET || 'zhang-campus-food-2026-secret';
const ZHANG_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

// LLM 配置：密钥只存在于服务端环境变量，前端不接触
const ZHANG_LLM = {
  apiKey: process.env.LLM_API_KEY || '',
  baseUrl: process.env.LLM_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  model: process.env.LLM_MODEL || 'qwen-plus'
};

zhangApp.use(express.json({ limit: '1mb' }));

// 路径参数 id 统一校验，避免非法值进入 SQL
zhangApp.param('id', (req, res, next, id) => {
  const parsed = Number(id);
  if (!Number.isInteger(parsed) || parsed <= 0) return zhangFail(res, 400, '参数 id 不合法');
  next();
});


// ------------------------------------------------------------------
// 通用工具
// ------------------------------------------------------------------
const zhangOk = (res, data = null, message = 'ok') => res.json({ code: 0, message, data });
const zhangFail = (res, code = 400, message = '参数错误', httpStatus = 200) =>
  res.status(httpStatus).json({ code, message, data: null });

function zhangHashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function zhangSignToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, role: user.role, exp: Date.now() + ZHANG_TOKEN_TTL })
  ).toString('base64url');
  const signature = crypto.createHmac('sha256', ZHANG_TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function zhangVerifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, signature] = token.split('.');
  const expect = crypto.createHmac('sha256', ZHANG_TOKEN_SECRET).update(payload).digest('base64url');
  if (!signature || signature.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expect))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function zhangPublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at
  };
}

function zhangGetUserById(id) {
  return zhangDb.prepare('SELECT * FROM zhang_user WHERE id = ?').get(id);
}

// 鉴权中间件
function zhangAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = zhangVerifyToken(token);
  if (!payload) return zhangFail(res, 401, '未登录或登录已过期', 401);
  const user = zhangGetUserById(payload.uid);
  if (!user) return zhangFail(res, 401, '用户不存在，请重新登录', 401);
  req.zhangUser = user;
  next();
}

function zhangAdminOnly(req, res, next) {
  if (!req.zhangUser || req.zhangUser.role !== 'admin') {
    return zhangFail(res, 403, '无管理员权限', 403);
  }
  next();
}

// 图形验证码（内存存储，5 分钟有效）
const zhangCaptchaStore = new Map();
const ZHANG_CAPTCHA_CHARS = 'ABCDEFGHJKMNPQRSTUVWXY3456789';

function zhangCreateCaptcha() {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += ZHANG_CAPTCHA_CHARS[crypto.randomInt(0, ZHANG_CAPTCHA_CHARS.length)];
  }
  const id = crypto.randomUUID();
  const rotate = [];
  const chars = code.split('').map((char, index) => {
    const x = 18 + index * 26;
    const y = 36 + crypto.randomInt(-4, 5);
    const deg = crypto.randomInt(-18, 19);
    rotate.push(deg);
    return `<text x="${x}" y="${y}" font-family="Georgia, serif" font-size="28" font-weight="700" fill="${
      ['#E8501F', '#2F6B4F', '#C98A12', '#8A4B2A'][index % 4]
    }" transform="rotate(${deg} ${x} ${y})">${char}</text>`;
  });
  const noise = Array.from({ length: 28 }, () => {
    const x = crypto.randomInt(0, 130);
    const y = crypto.randomInt(0, 48);
    return `<circle cx="${x}" cy="${y}" r="${crypto.randomInt(1, 3)}" fill="rgba(120,86,60,0.28)"/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="48" viewBox="0 0 130 48">
    <rect width="130" height="48" rx="10" fill="#FFF3E6"/>
    <path d="M2 40 Q 40 6 70 30 T 128 12" stroke="rgba(232,80,31,0.35)" fill="none" stroke-width="1.6"/>
    ${noise}${chars.join('')}
  </svg>`;
  zhangCaptchaStore.set(id, { code, expire: Date.now() + 5 * 60 * 1000 });
  return { id, image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}

function zhangCheckCaptcha(id, code) {
  const record = zhangCaptchaStore.get(id);
  zhangCaptchaStore.delete(id);
  if (!record) return false;
  if (record.expire < Date.now()) return false;
  return String(code || '').trim().toUpperCase() === record.code;
}

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of zhangCaptchaStore) {
    if (value.expire < now) zhangCaptchaStore.delete(key);
  }
}, 60 * 1000).unref();

// ------------------------------------------------------------------
// 登录注册
// ------------------------------------------------------------------
zhangApp.get('/api/captcha', (req, res) => {
  zhangOk(res, zhangCreateCaptcha());
});

zhangApp.post('/api/user/register', (req, res) => {
  const { username = '', password = '', nickname = '', phone = '', captchaId = '', captcha = '' } = req.body || {};
  if (!zhangCheckCaptcha(captchaId, captcha)) return zhangFail(res, 400, '验证码错误或已过期');
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return zhangFail(res, 400, '用户名需以字母开头，4-16 位字母数字下划线');
  if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return zhangFail(res, 400, '密码需 6-20 位且同时包含字母和数字');
  if (nickname && nickname.length > 12) return zhangFail(res, 400, '昵称不能超过 12 个字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return zhangFail(res, 400, '手机号格式不正确');

  const exists = zhangDb.prepare('SELECT id FROM zhang_user WHERE username = ?').get(username);
  if (exists) return zhangFail(res, 400, '用户名已被占用');

  const salt = crypto.randomBytes(16).toString('hex');
  const info = zhangDb
    .prepare('INSERT INTO zhang_user (username, password, salt, nickname, phone, role) VALUES (?, ?, ?, ?, ?, ?)')
    .run(username, zhangHashPassword(password, salt), salt, nickname || username, phone, 'user');
  const user = zhangGetUserById(Number(info.lastInsertRowid));
  const token = zhangSignToken(user);
  return zhangOk(res, { token, user: zhangPublicUser(user) }, '注册成功');
});

zhangApp.post('/api/user/login', (req, res) => {
  const { username = '', password = '', captchaId = '', captcha = '' } = req.body || {};
  if (!zhangCheckCaptcha(captchaId, captcha)) return zhangFail(res, 400, '验证码错误或已过期');
  if (!username || !password) return zhangFail(res, 400, '请输入用户名和密码');

  const user = zhangDb.prepare('SELECT * FROM zhang_user WHERE username = ?').get(username);
  if (!user) return zhangFail(res, 400, '用户名或密码不正确');
  const hash = zhangHashPassword(password, user.salt);
  const same = hash.length === user.password.length && crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(user.password));
  if (!same) return zhangFail(res, 400, '用户名或密码不正确');

  const token = zhangSignToken(user);
  return zhangOk(res, { token, user: zhangPublicUser(user) }, '登录成功');
});

zhangApp.get('/api/user/profile', zhangAuth, (req, res) => {
  const reviewCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_review WHERE user_id = ?').get(req.zhangUser.id).total;
  zhangOk(res, { ...zhangPublicUser(req.zhangUser), reviewCount });
});

zhangApp.put('/api/user/profile', zhangAuth, (req, res) => {
  const { nickname = '', phone = '', password = '' } = req.body || {};
  if (nickname && nickname.length > 12) return zhangFail(res, 400, '昵称不能超过 12 个字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return zhangFail(res, 400, '手机号格式不正确');
  if (password && !/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return zhangFail(res, 400, '新密码需 6-20 位且包含字母和数字');

  if (password) {
    const salt = crypto.randomBytes(16).toString('hex');
    zhangDb.prepare('UPDATE zhang_user SET nickname = ?, phone = ?, password = ?, salt = ? WHERE id = ?')
      .run(nickname || req.zhangUser.nickname, phone, zhangHashPassword(password, salt), salt, req.zhangUser.id);
  } else {
    zhangDb.prepare('UPDATE zhang_user SET nickname = ?, phone = ? WHERE id = ?')
      .run(nickname || req.zhangUser.nickname, phone, req.zhangUser.id);
  }
  zhangOk(res, zhangPublicUser(zhangGetUserById(req.zhangUser.id)), '资料已更新');
});

// ------------------------------------------------------------------
// 前台数据接口
// ------------------------------------------------------------------
zhangApp.get('/api/categories', (req, res) => {
  const rows = zhangDb.prepare(`
    SELECT c.id, c.name, c.icon, c.sort, COUNT(s.id) AS shop_count
    FROM zhang_category c
    LEFT JOIN zhang_shop s ON s.category_id = c.id AND s.status = 1
    GROUP BY c.id ORDER BY c.sort ASC, c.id ASC
  `).all();
  zhangOk(res, rows);
});

function zhangQueryShops({ page = 1, size = 10, category = 0, kw = '', sort = 'default' }) {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(20, Math.max(1, Number(size) || 10));
  const params = [];
  let where = 'WHERE s.status = 1';

  if (Number(category) > 0) {
    where += ' AND s.category_id = ?';
    params.push(Number(category));
  }
  if (kw) {
    where += ' AND (s.name LIKE ? OR s.tags LIKE ? OR s.intro LIKE ? OR c.name LIKE ?)';
    const like = `%${kw}%`;
    params.push(like, like, like, like);
  }

  const orderMap = {
    default: 's.id DESC',
    rating: 's.rating DESC, s.views DESC',
    price: 's.price ASC',
    hot: 's.views DESC'
  };
  const order = orderMap[sort] || orderMap.default;

  const total = zhangDb.prepare(`
    SELECT COUNT(*) AS total FROM zhang_shop s
    LEFT JOIN zhang_category c ON c.id = s.category_id
    ${where}
  `).get(...params).total;
  const list = zhangDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM zhang_shop s LEFT JOIN zhang_category c ON c.id = s.category_id
    ${where} ORDER BY ${order} LIMIT ? OFFSET ?
  `).all(...params, pageSize, (currentPage - 1) * pageSize);

  return { total, page: currentPage, size: pageSize, list };
}

zhangApp.get('/api/shops', (req, res) => {
  const { page, size, category, sort } = req.query;
  zhangOk(res, zhangQueryShops({ page, size, category, sort }));
});

zhangApp.get('/api/shops/search', (req, res) => {
  const { kw = '', page = 1, size = 10 } = req.query;
  if (!String(kw).trim()) return zhangOk(res, { total: 0, page: 1, size: Number(size) || 10, list: [] });
  zhangOk(res, zhangQueryShops({ kw: String(kw).trim(), page, size, sort: 'hot' }));
});

zhangApp.get('/api/shops/hot', (req, res) => {
  const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 6));
  const list = zhangDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM zhang_shop s LEFT JOIN zhang_category c ON c.id = s.category_id
    WHERE s.status = 1 ORDER BY s.rating DESC, s.views DESC LIMIT ?
  `).all(limit);
  zhangOk(res, list);
});

zhangApp.get('/api/shops/:id', (req, res) => {
  const id = Number(req.params.id);
  const shop = zhangDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM zhang_shop s LEFT JOIN zhang_category c ON c.id = s.category_id
    WHERE s.id = ? AND s.status = 1
  `).get(id);
  if (!shop) return zhangFail(res, 404, '店铺不存在或已下架');
  zhangDb.prepare('UPDATE zhang_shop SET views = views + 1 WHERE id = ?').run(id);
  const reviewCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_review WHERE shop_id = ?').get(id).total;
  zhangOk(res, { ...shop, views: shop.views + 1, review_count: reviewCount });
});

zhangApp.get('/api/shops/:id/reviews', (req, res) => {
  const id = Number(req.params.id);
  const list = zhangDb.prepare(`
    SELECT r.id, r.rating, r.content, r.created_at, u.nickname, u.username
    FROM zhang_review r JOIN zhang_user u ON u.id = r.user_id
    WHERE r.shop_id = ? ORDER BY r.id DESC LIMIT 50
  `).all(id);
  zhangOk(res, list);
});

zhangApp.get('/api/shops/:id/related', (req, res) => {
  const id = Number(req.params.id);
  const shop = zhangDb.prepare('SELECT category_id FROM zhang_shop WHERE id = ?').get(id);
  if (!shop) return zhangFail(res, 404, '店铺不存在');
  const list = zhangDb.prepare(`
    SELECT s.id, s.name, s.cover, s.price, s.rating, s.tags, c.name AS category_name
    FROM zhang_shop s LEFT JOIN zhang_category c ON c.id = s.category_id
    WHERE s.category_id = ? AND s.id <> ? AND s.status = 1
    ORDER BY s.rating DESC LIMIT 3
  `).all(shop.category_id, id);
  zhangOk(res, list);
});

zhangApp.post('/api/shops/:id/reviews', zhangAuth, (req, res) => {
  const shopId = Number(req.params.id);
  const { rating = 5, content = '' } = req.body || {};
  const text = String(content).trim();
  if (!zhangDb.prepare('SELECT id FROM zhang_shop WHERE id = ?').get(shopId)) return zhangFail(res, 404, '店铺不存在');
  if (text.length < 2 || text.length > 200) return zhangFail(res, 400, '评价内容需 2-200 字');
  const score = Math.min(5, Math.max(1, Number(rating) || 5));
  zhangDb.prepare('INSERT INTO zhang_review (shop_id, user_id, rating, content) VALUES (?, ?, ?, ?)')
    .run(shopId, req.zhangUser.id, score, text);
  zhangOk(res, null, '评价发布成功');
});

zhangApp.get('/api/favorites', (req, res) => {
  const ids = String(req.query.ids || '')
    .split(',')
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0)
    .slice(0, 50);
  if (!ids.length) return zhangOk(res, []);
  const list = zhangDb.prepare(`
    SELECT s.id, s.name, s.cover, s.price, s.rating, s.tags, s.address, c.name AS category_name
    FROM zhang_shop s LEFT JOIN zhang_category c ON c.id = s.category_id
    WHERE s.id IN (${ids.map(() => '?').join(',')}) AND s.status = 1
  `).all(...ids);
  zhangOk(res, list);
});

// ------------------------------------------------------------------
// AI 摘要（服务端代理，密钥不暴露给前端）
// ------------------------------------------------------------------
zhangApp.get('/api/ai/status', (req, res) => {
  zhangOk(res, { enabled: Boolean(ZHANG_LLM.apiKey), model: ZHANG_LLM.model });
});

zhangApp.post('/api/ai/summary', async (req, res) => {
  const shop = zhangDb.prepare(`
    SELECT s.*, c.name AS category_name FROM zhang_shop s
    LEFT JOIN zhang_category c ON c.id = s.category_id
    WHERE s.id = ? AND s.status = 1
  `).get(Number(req.body?.shopId));
  if (!shop) return zhangFail(res, 404, '店铺不存在');

  const reviewCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_review WHERE shop_id = ?').get(shop.id).total;
  const zhangFmtViews = (views) => (views >= 10000 ? `${(views / 10000).toFixed(1)} 万` : `${views}`);
  const zhangLocalSummary = () =>
    `「${shop.name}」是${shop.category_name || '校园周边'}里评分 ${shop.rating} 的人气店，人均约 ${Number(shop.price).toFixed(0)} 元。` +
    `${shop.tags ? `主打${shop.tags.replace(/,/g, '、')}，` : ''}${shop.intro}已累计 ${zhangFmtViews(shop.views)} 次浏览、${reviewCount} 条真实评价，适合错峰前往。`;


  if (!ZHANG_LLM.apiKey) {
    return zhangOk(res, {
      source: 'local',
      model: 'local-rule',
      summary: zhangLocalSummary(),
      note: '当前未配置 LLM_API_KEY，展示本地规则摘要；配置环境变量后自动切换为大模型生成。'
    });
  }

  const prompt = [
    '你是一名校园美食编辑，请根据以下店铺资料，写一段 80-120 字的中文推荐语。',
    '要求：口语化、有画面感，突出招牌和适合的场景，不要编造资料以外的信息，不要使用 Markdown。',
    `店名：${shop.name}`,
    `分类：${shop.category_name || ''}`,
    `人均：${shop.price} 元`,
    `评分：${shop.rating}`,
    `标签：${shop.tags}`,
    `简介：${shop.intro}`,
    `详情：${String(shop.detail).slice(0, 300)}`
  ].join('\n');

  try {
    const response = await fetch(`${ZHANG_LLM.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ZHANG_LLM.apiKey}`
      },
      body: JSON.stringify({
        model: ZHANG_LLM.model,
        messages: [
          { role: 'system', content: '你是校园美食推荐助手，回答简洁、真实、有感染力。' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7
      }),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`LLM HTTP ${response.status}`);
    const data = await response.json();
    const summary = data?.choices?.[0]?.message?.content?.trim();
    if (!summary) throw new Error('LLM 返回内容为空');
    return zhangOk(res, { source: 'llm', model: ZHANG_LLM.model, summary, note: '' });
  } catch (error) {
    console.warn('[ai] 调用失败，回退到本地摘要：', error.message);
    return zhangOk(res, {
      source: 'local',
      model: 'local-rule',
      summary: zhangLocalSummary(),
      note: '大模型调用失败，已自动回退到本地规则摘要。'
    });
  }
});

// ------------------------------------------------------------------
// 后台统计
// ------------------------------------------------------------------
zhangApp.get('/api/admin/overview', zhangAuth, zhangAdminOnly, (req, res) => {
  const shopCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_shop').get().total;
  const userCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_user').get().total;
  const reviewCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_review').get().total;
  const categoryCount = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_category').get().total;
  const viewsTotal = zhangDb.prepare('SELECT IFNULL(SUM(views), 0) AS total FROM zhang_shop').get().total;
  const avgRating = zhangDb.prepare('SELECT IFNULL(ROUND(AVG(rating), 2), 0) AS avg FROM zhang_shop').get().avg;

  const categoryStats = zhangDb.prepare(`
    SELECT c.name, COUNT(s.id) AS count
    FROM zhang_category c LEFT JOIN zhang_shop s ON s.category_id = c.id
    GROUP BY c.id ORDER BY c.sort ASC
  `).all();

  const trendRows = zhangDb.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS count
    FROM zhang_review
    WHERE date(created_at) >= date('now', '-6 days', 'localtime')
    GROUP BY day
  `).all();
  const trendMap = new Map(trendRows.map((row) => [row.day, row.count]));
  const trend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 86400000);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { date: `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, count: trendMap.get(key) || 0 };
  });

  const topShops = zhangDb.prepare('SELECT name, views FROM zhang_shop ORDER BY views DESC LIMIT 5').all();

  zhangOk(res, { shopCount, userCount, reviewCount, categoryCount, viewsTotal, avgRating, categoryStats, trend, topShops });
});

// ------------------------------------------------------------------
// 后台：店铺管理
// ------------------------------------------------------------------
function zhangValidateShop(body, partial = false) {
  const errors = [];
  if (!partial || body.name !== undefined) {
    if (!String(body.name || '').trim()) errors.push('店铺名称不能为空');
    else if (String(body.name).length > 30) errors.push('店铺名称不能超过 30 字');
  }
  if (!partial || body.category_id !== undefined) {
    const category = zhangDb.prepare('SELECT id FROM zhang_category WHERE id = ?').get(Number(body.category_id));
    if (!category) errors.push('分类不存在');
  }
  if (!partial || body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 999) errors.push('人均价格需在 0-999 之间');
  }
  if (!partial || body.rating !== undefined) {
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) errors.push('评分需在 0-5 之间');
  }
  if (!partial || body.cover !== undefined) {
    if (!String(body.cover || '').trim()) errors.push('封面图不能为空');
  }
  if (!partial || body.address !== undefined) {
    if (!String(body.address || '').trim()) errors.push('地址不能为空');
  }
  return errors;
}

zhangApp.get('/api/admin/shops', zhangAuth, zhangAdminOnly, (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const kw = String(req.query.kw || '').trim();
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (s.name LIKE ? OR s.tags LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`);
  }
  const total = zhangDb.prepare(`SELECT COUNT(*) AS total FROM zhang_shop s ${where}`).get(...params).total;
  const list = zhangDb.prepare(`
    SELECT s.*, c.name AS category_name FROM zhang_shop s
    LEFT JOIN zhang_category c ON c.id = s.category_id
    ${where} ORDER BY s.id DESC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  zhangOk(res, { total, page, size, list });
});

zhangApp.post('/api/admin/shops', zhangAuth, zhangAdminOnly, (req, res) => {
  const body = req.body || {};
  const errors = zhangValidateShop(body);
  if (errors.length) return zhangFail(res, 400, errors[0]);
  const info = zhangDb.prepare(`
    INSERT INTO zhang_shop (name, category_id, cover, price, rating, address, open_time, phone, tags, intro, detail, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(body.name).trim(), Number(body.category_id), String(body.cover).trim(), Number(body.price),
    Number(body.rating), String(body.address).trim(), String(body.open_time || ''), String(body.phone || ''),
    String(body.tags || ''), String(body.intro || ''), String(body.detail || ''), Number(body.status) === 0 ? 0 : 1
  );
  zhangOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

zhangApp.put('/api/admin/shops/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const old = zhangDb.prepare('SELECT * FROM zhang_shop WHERE id = ?').get(id);
  if (!old) return zhangFail(res, 404, '店铺不存在');
  const body = req.body || {};
  const errors = zhangValidateShop(body);
  if (errors.length) return zhangFail(res, 400, errors[0]);
  zhangDb.prepare(`
    UPDATE zhang_shop SET name = ?, category_id = ?, cover = ?, price = ?, rating = ?, address = ?,
      open_time = ?, phone = ?, tags = ?, intro = ?, detail = ?, status = ? WHERE id = ?
  `).run(
    String(body.name).trim(), Number(body.category_id), String(body.cover).trim(), Number(body.price),
    Number(body.rating), String(body.address).trim(), String(body.open_time || ''), String(body.phone || ''),
    String(body.tags || ''), String(body.intro || ''), String(body.detail || ''), Number(body.status) === 0 ? 0 : 1, id
  );
  zhangOk(res, null, '修改成功');
});

zhangApp.delete('/api/admin/shops/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const info = zhangDb.prepare('DELETE FROM zhang_shop WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return zhangFail(res, 404, '店铺不存在');
  zhangOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：分类管理
// ------------------------------------------------------------------
zhangApp.get('/api/admin/categories', zhangAuth, zhangAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND c.name LIKE ?';
    params.push(`%${kw}%`);
  }
  const total = zhangDb.prepare(`SELECT COUNT(*) AS total FROM zhang_category c ${where}`).get(...params).total;
  const list = zhangDb.prepare(`
    SELECT c.*, COUNT(s.id) AS shop_count FROM zhang_category c
    LEFT JOIN zhang_shop s ON s.category_id = c.id
    ${where} GROUP BY c.id ORDER BY c.sort ASC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  zhangOk(res, { total, page, size, list });
});

zhangApp.post('/api/admin/categories', zhangAuth, zhangAdminOnly, (req, res) => {
  const { name = '', icon = 'icon-cate', sort = 0 } = req.body || {};
  if (!String(name).trim()) return zhangFail(res, 400, '分类名称不能为空');
  if (zhangDb.prepare('SELECT id FROM zhang_category WHERE name = ?').get(String(name).trim())) {
    return zhangFail(res, 400, '分类名称已存在');
  }
  const info = zhangDb.prepare('INSERT INTO zhang_category (name, icon, sort) VALUES (?, ?, ?)')
    .run(String(name).trim(), String(icon || 'icon-cate'), Number(sort) || 0);
  zhangOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

zhangApp.put('/api/admin/categories/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!zhangDb.prepare('SELECT id FROM zhang_category WHERE id = ?').get(id)) return zhangFail(res, 404, '分类不存在');
  const { name = '', icon = 'icon-cate', sort = 0 } = req.body || {};
  if (!String(name).trim()) return zhangFail(res, 400, '分类名称不能为空');
  const same = zhangDb.prepare('SELECT id FROM zhang_category WHERE name = ? AND id <> ?').get(String(name).trim(), id);
  if (same) return zhangFail(res, 400, '分类名称已存在');
  zhangDb.prepare('UPDATE zhang_category SET name = ?, icon = ?, sort = ? WHERE id = ?')
    .run(String(name).trim(), String(icon || 'icon-cate'), Number(sort) || 0, id);
  zhangOk(res, null, '修改成功');
});

zhangApp.delete('/api/admin/categories/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const used = zhangDb.prepare('SELECT COUNT(*) AS total FROM zhang_shop WHERE category_id = ?').get(id).total;
  if (used > 0) return zhangFail(res, 400, `该分类下还有 ${used} 家店铺，请先转移或删除`);
  const info = zhangDb.prepare('DELETE FROM zhang_category WHERE id = ?').run(id);
  if (!info.changes) return zhangFail(res, 404, '分类不存在');
  zhangOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：用户管理
// ------------------------------------------------------------------
zhangApp.get('/api/admin/users', zhangAuth, zhangAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (u.username LIKE ? OR u.nickname LIKE ? OR u.phone LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`, `%${kw}%`);
  }
  const total = zhangDb.prepare(`SELECT COUNT(*) AS total FROM zhang_user u ${where}`).get(...params).total;
  const list = zhangDb.prepare(`
    SELECT u.id, u.username, u.nickname, u.phone, u.role, u.created_at,
      (SELECT COUNT(*) FROM zhang_review r WHERE r.user_id = u.id) AS review_count
    FROM zhang_user u ${where} ORDER BY u.id ASC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  zhangOk(res, { total, page, size, list });
});

zhangApp.post('/api/admin/users', zhangAuth, zhangAdminOnly, (req, res) => {
  const { username = '', password = '', nickname = '', phone = '', role = 'user' } = req.body || {};
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return zhangFail(res, 400, '用户名格式不正确');
  if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return zhangFail(res, 400, '密码需 6-20 位且包含字母和数字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return zhangFail(res, 400, '手机号格式不正确');
  if (zhangDb.prepare('SELECT id FROM zhang_user WHERE username = ?').get(username)) return zhangFail(res, 400, '用户名已存在');
  const salt = crypto.randomBytes(16).toString('hex');
  const info = zhangDb.prepare('INSERT INTO zhang_user (username, password, salt, nickname, phone, role) VALUES (?, ?, ?, ?, ?, ?)')
    .run(username, zhangHashPassword(password, salt), salt, nickname || username, phone, role === 'admin' ? 'admin' : 'user');
  zhangOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

zhangApp.put('/api/admin/users/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const user = zhangGetUserById(id);
  if (!user) return zhangFail(res, 404, '用户不存在');
  const { nickname = user.nickname, phone = user.phone, role = user.role, password = '' } = req.body || {};
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return zhangFail(res, 400, '手机号格式不正确');
  if (user.role === 'admin' && role !== 'admin') {
    const adminCount = zhangDb.prepare("SELECT COUNT(*) AS total FROM zhang_user WHERE role = 'admin'").get().total;
    if (adminCount <= 1) return zhangFail(res, 400, '至少保留一名管理员');
  }
  if (password) {
    if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return zhangFail(res, 400, '密码需 6-20 位且包含字母和数字');
    const salt = crypto.randomBytes(16).toString('hex');
    zhangDb.prepare('UPDATE zhang_user SET nickname = ?, phone = ?, role = ?, password = ?, salt = ? WHERE id = ?')
      .run(nickname, phone, role === 'admin' ? 'admin' : 'user', zhangHashPassword(password, salt), salt, id);
  } else {
    zhangDb.prepare('UPDATE zhang_user SET nickname = ?, phone = ?, role = ? WHERE id = ?')
      .run(nickname, phone, role === 'admin' ? 'admin' : 'user', id);
  }
  zhangOk(res, null, '修改成功');
});

zhangApp.delete('/api/admin/users/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.zhangUser.id) return zhangFail(res, 400, '不能删除当前登录账号');
  const user = zhangGetUserById(id);
  if (!user) return zhangFail(res, 404, '用户不存在');
  if (user.role === 'admin') {
    const adminCount = zhangDb.prepare("SELECT COUNT(*) AS total FROM zhang_user WHERE role = 'admin'").get().total;
    if (adminCount <= 1) return zhangFail(res, 400, '至少保留一名管理员');
  }
  zhangDb.prepare('DELETE FROM zhang_user WHERE id = ?').run(id);
  zhangOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：评价管理
// ------------------------------------------------------------------
zhangApp.get('/api/admin/reviews', zhangAuth, zhangAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (r.content LIKE ? OR s.name LIKE ? OR u.nickname LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`, `%${kw}%`);
  }
  const total = zhangDb.prepare(`
    SELECT COUNT(*) AS total FROM zhang_review r
    JOIN zhang_shop s ON s.id = r.shop_id JOIN zhang_user u ON u.id = r.user_id ${where}
  `).get(...params).total;
  const list = zhangDb.prepare(`
    SELECT r.*, s.name AS shop_name, u.nickname, u.username FROM zhang_review r
    JOIN zhang_shop s ON s.id = r.shop_id JOIN zhang_user u ON u.id = r.user_id
    ${where} ORDER BY r.id DESC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  zhangOk(res, { total, page, size, list });
});

zhangApp.post('/api/admin/reviews', zhangAuth, zhangAdminOnly, (req, res) => {
  const { shop_id = 0, user_id = 0, rating = 5, content = '' } = req.body || {};
  if (!zhangDb.prepare('SELECT id FROM zhang_shop WHERE id = ?').get(Number(shop_id))) return zhangFail(res, 400, '店铺不存在');
  if (!zhangDb.prepare('SELECT id FROM zhang_user WHERE id = ?').get(Number(user_id))) return zhangFail(res, 400, '用户不存在');
  if (String(content).trim().length < 2) return zhangFail(res, 400, '评价内容至少 2 个字');
  const info = zhangDb.prepare('INSERT INTO zhang_review (shop_id, user_id, rating, content) VALUES (?, ?, ?, ?)')
    .run(Number(shop_id), Number(user_id), Math.min(5, Math.max(1, Number(rating) || 5)), String(content).trim());
  zhangOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

zhangApp.put('/api/admin/reviews/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!zhangDb.prepare('SELECT id FROM zhang_review WHERE id = ?').get(id)) return zhangFail(res, 404, '评价不存在');
  const { rating = 5, content = '' } = req.body || {};
  if (String(content).trim().length < 2) return zhangFail(res, 400, '评价内容至少 2 个字');
  zhangDb.prepare('UPDATE zhang_review SET rating = ?, content = ? WHERE id = ?')
    .run(Math.min(5, Math.max(1, Number(rating) || 5)), String(content).trim(), id);
  zhangOk(res, null, '修改成功');
});

zhangApp.delete('/api/admin/reviews/:id', zhangAuth, zhangAdminOnly, (req, res) => {
  const info = zhangDb.prepare('DELETE FROM zhang_review WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return zhangFail(res, 404, '评价不存在');
  zhangOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 静态资源与兜底
// ------------------------------------------------------------------
const zhangBlocked = ['/node_modules', '/backend', '/docs', '/.git'];
zhangApp.use((req, res, next) => {
  if (zhangBlocked.some((prefix) => req.path.startsWith(prefix))) return res.status(404).send('Not Found');
  next();
});

zhangApp.get('/admin', (req, res) => res.redirect('/admin.html'));

zhangApp.use(express.static(ZHANG_ROOT, { index: 'index.html', dotfiles: 'ignore' }));

zhangApp.use('/api', (req, res) => zhangFail(res, 404, '接口不存在'));

zhangApp.use((error, req, res, next) => {
  console.error('[server]', error);
  if (res.headersSent) return next(error);
  zhangFail(res, 500, '服务器内部错误');
});

zhangApp.listen(ZHANG_PORT, () => {
  console.log(`味见校园已启动：http://localhost:${ZHANG_PORT}`);
  console.log(`后台管理：http://localhost:${ZHANG_PORT}/admin.html`);
});
