/**
 * 味见校园 · Express 服务端（路径 A：Node.js + SQLite）
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 启动：npm start  访问：http://localhost:3000
 */
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const express = require('express');
const { tangzhikeDb } = require('./db');

const tangzhikeApp = express();
const TANGZHIKE_PORT = Number(process.env.PORT) || 3000;
const TANGZHIKE_ROOT = path.join(__dirname, '..', 'frontend');
const TANGZHIKE_UPLOAD_DIR = path.join(TANGZHIKE_ROOT, 'images', 'uploads');
const TANGZHIKE_TOKEN_SECRET = process.env.TOKEN_SECRET || 'tangzhike-campus-food-2026-secret';
const TANGZHIKE_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

// LLM 配置：密钥只存在于服务端环境变量，前端不接触
const TANGZHIKE_LLM = {
  apiKey: process.env.LLM_API_KEY || '',
  baseUrl: process.env.LLM_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  model: process.env.LLM_MODEL || 'qwen-plus'
};

// 上传接口使用 base64 JSON；2MB 原图编码后低于 4MB，其余接口仍按字段长度校验
tangzhikeApp.use(express.json({ limit: '4mb' }));

// 路径参数 id 统一校验，避免非法值进入 SQL
tangzhikeApp.param('id', (req, res, next, id) => {
  const parsed = Number(id);
  if (!Number.isInteger(parsed) || parsed <= 0) return tangzhikeFail(res, 400, '参数 id 不合法');
  next();
});


// ------------------------------------------------------------------
// 通用工具
// ------------------------------------------------------------------
const tangzhikeOk = (res, data = null, message = 'ok') => res.json({ code: 0, message, data });
const tangzhikeFail = (res, code = 400, message = '参数错误', httpStatus = 200) =>
  res.status(httpStatus).json({ code, message, data: null });

function tangzhikeHashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function tangzhikeSignToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ uid: user.id, role: user.role, exp: Date.now() + TANGZHIKE_TOKEN_TTL })
  ).toString('base64url');
  const signature = crypto.createHmac('sha256', TANGZHIKE_TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function tangzhikeVerifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, signature] = token.split('.');
  const expect = crypto.createHmac('sha256', TANGZHIKE_TOKEN_SECRET).update(payload).digest('base64url');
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

function tangzhikePublicUser(row) {
  return {
    id: row.id,
    username: row.username,
    nickname: row.nickname,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at
  };
}

function tangzhikeGetUserById(id) {
  return tangzhikeDb.prepare('SELECT * FROM tangzhike_user WHERE id = ?').get(id);
}

// 鉴权中间件
function tangzhikeAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = tangzhikeVerifyToken(token);
  if (!payload) return tangzhikeFail(res, 401, '未登录或登录已过期', 401);
  const user = tangzhikeGetUserById(payload.uid);
  if (!user) return tangzhikeFail(res, 401, '用户不存在，请重新登录', 401);
  req.tangzhikeUser = user;
  next();
}

function tangzhikeAdminOnly(req, res, next) {
  if (!req.tangzhikeUser || req.tangzhikeUser.role !== 'admin') {
    return tangzhikeFail(res, 403, '无管理员权限', 403);
  }
  next();
}

// 图形验证码（内存存储，5 分钟有效）
const tangzhikeCaptchaStore = new Map();
const TANGZHIKE_CAPTCHA_CHARS = 'ABCDEFGHJKMNPQRSTUVWXY3456789';

function tangzhikeCreateCaptcha() {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += TANGZHIKE_CAPTCHA_CHARS[crypto.randomInt(0, TANGZHIKE_CAPTCHA_CHARS.length)];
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
  tangzhikeCaptchaStore.set(id, { code, expire: Date.now() + 5 * 60 * 1000 });
  return { id, image: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}` };
}

function tangzhikeCheckCaptcha(id, code) {
  const record = tangzhikeCaptchaStore.get(id);
  tangzhikeCaptchaStore.delete(id);
  if (!record) return false;
  if (record.expire < Date.now()) return false;
  return String(code || '').trim().toUpperCase() === record.code;
}

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of tangzhikeCaptchaStore) {
    if (value.expire < now) tangzhikeCaptchaStore.delete(key);
  }
}, 60 * 1000).unref();

// ------------------------------------------------------------------
// 健康检查：区分本机真实后端与 GitHub Pages 静态前台
// ------------------------------------------------------------------
tangzhikeApp.get('/api/health', (req, res) => {
  let dbStatus = 'connected';
  try {
    tangzhikeDb.prepare('SELECT 1').get();
  } catch {
    dbStatus = 'error';
  }
  tangzhikeOk(res, { db: dbStatus, time: Date.now() });
});

// ------------------------------------------------------------------
// 登录注册
// ------------------------------------------------------------------
tangzhikeApp.get('/api/captcha', (req, res) => {
  tangzhikeOk(res, tangzhikeCreateCaptcha());
});

tangzhikeApp.post('/api/user/register', (req, res) => {
  const { username = '', password = '', nickname = '', phone = '', captchaId = '', captcha = '' } = req.body || {};
  if (!tangzhikeCheckCaptcha(captchaId, captcha)) return tangzhikeFail(res, 400, '验证码错误或已过期');
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return tangzhikeFail(res, 400, '用户名需以字母开头，4-16 位字母数字下划线');
  if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(res, 400, '密码需 6-20 位且同时包含字母和数字');
  if (nickname && nickname.length > 12) return tangzhikeFail(res, 400, '昵称不能超过 12 个字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(res, 400, '手机号格式不正确');

  const exists = tangzhikeDb.prepare('SELECT id FROM tangzhike_user WHERE username = ?').get(username);
  if (exists) return tangzhikeFail(res, 400, '用户名已被占用');

  const salt = crypto.randomBytes(16).toString('hex');
  const info = tangzhikeDb
    .prepare('INSERT INTO tangzhike_user (username, password, salt, nickname, phone, role) VALUES (?, ?, ?, ?, ?, ?)')
    .run(username, tangzhikeHashPassword(password, salt), salt, nickname || username, phone, 'user');
  const user = tangzhikeGetUserById(Number(info.lastInsertRowid));
  const token = tangzhikeSignToken(user);
  return tangzhikeOk(res, { token, user: tangzhikePublicUser(user) }, '注册成功');
});

tangzhikeApp.post('/api/user/login', (req, res) => {
  const { username = '', password = '', captchaId = '', captcha = '' } = req.body || {};
  if (!tangzhikeCheckCaptcha(captchaId, captcha)) return tangzhikeFail(res, 400, '验证码错误或已过期');
  if (!username || !password) return tangzhikeFail(res, 400, '请输入用户名和密码');

  const user = tangzhikeDb.prepare('SELECT * FROM tangzhike_user WHERE username = ?').get(username);
  if (!user) return tangzhikeFail(res, 400, '用户名或密码不正确');
  const hash = tangzhikeHashPassword(password, user.salt);
  const same = hash.length === user.password.length && crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(user.password));
  if (!same) return tangzhikeFail(res, 400, '用户名或密码不正确');

  const token = tangzhikeSignToken(user);
  return tangzhikeOk(res, { token, user: tangzhikePublicUser(user) }, '登录成功');
});

tangzhikeApp.get('/api/user/profile', tangzhikeAuth, (req, res) => {
  const reviewCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_review WHERE user_id = ?').get(req.tangzhikeUser.id).total;
  tangzhikeOk(res, { ...tangzhikePublicUser(req.tangzhikeUser), reviewCount });
});

tangzhikeApp.put('/api/user/profile', tangzhikeAuth, (req, res) => {
  const { nickname = '', phone = '', password = '' } = req.body || {};
  if (nickname && nickname.length > 12) return tangzhikeFail(res, 400, '昵称不能超过 12 个字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(res, 400, '手机号格式不正确');
  if (password && !/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(res, 400, '新密码需 6-20 位且包含字母和数字');

  if (password) {
    const salt = crypto.randomBytes(16).toString('hex');
    tangzhikeDb.prepare('UPDATE tangzhike_user SET nickname = ?, phone = ?, password = ?, salt = ? WHERE id = ?')
      .run(nickname || req.tangzhikeUser.nickname, phone, tangzhikeHashPassword(password, salt), salt, req.tangzhikeUser.id);
  } else {
    tangzhikeDb.prepare('UPDATE tangzhike_user SET nickname = ?, phone = ? WHERE id = ?')
      .run(nickname || req.tangzhikeUser.nickname, phone, req.tangzhikeUser.id);
  }
  tangzhikeOk(res, tangzhikePublicUser(tangzhikeGetUserById(req.tangzhikeUser.id)), '资料已更新');
});

// ------------------------------------------------------------------
// 前台数据接口
// ------------------------------------------------------------------
tangzhikeApp.get('/api/categories', (req, res) => {
  const rows = tangzhikeDb.prepare(`
    SELECT c.id, c.name, c.icon, c.sort, COUNT(s.id) AS shop_count
    FROM tangzhike_category c
    LEFT JOIN tangzhike_shop s ON s.category_id = c.id AND s.status = 1
    GROUP BY c.id ORDER BY c.sort ASC, c.id ASC
  `).all();
  tangzhikeOk(res, rows);
});

function tangzhikeQueryShops({ page = 1, size = 10, category = 0, kw = '', sort = 'default' }) {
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

  const total = tangzhikeDb.prepare(`
    SELECT COUNT(*) AS total FROM tangzhike_shop s
    LEFT JOIN tangzhike_category c ON c.id = s.category_id
    ${where}
  `).get(...params).total;
  const list = tangzhikeDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
    ${where} ORDER BY ${order} LIMIT ? OFFSET ?
  `).all(...params, pageSize, (currentPage - 1) * pageSize);

  return { total, page: currentPage, size: pageSize, list };
}

tangzhikeApp.get('/api/shops', (req, res) => {
  const { page, size, category, sort } = req.query;
  tangzhikeOk(res, tangzhikeQueryShops({ page, size, category, sort }));
});

tangzhikeApp.get('/api/shops/search', (req, res) => {
  const { kw = '', page = 1, size = 10 } = req.query;
  if (!String(kw).trim()) return tangzhikeOk(res, { total: 0, page: 1, size: Number(size) || 10, list: [] });
  tangzhikeOk(res, tangzhikeQueryShops({ kw: String(kw).trim(), page, size, sort: 'hot' }));
});

tangzhikeApp.get('/api/shops/hot', (req, res) => {
  const limit = Math.min(10, Math.max(1, Number(req.query.limit) || 6));
  const list = tangzhikeDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
    WHERE s.status = 1 ORDER BY s.rating DESC, s.views DESC LIMIT ?
  `).all(limit);
  tangzhikeOk(res, list);
});

tangzhikeApp.get('/api/shops/:id', (req, res) => {
  const id = Number(req.params.id);
  const shop = tangzhikeDb.prepare(`
    SELECT s.*, c.name AS category_name
    FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
    WHERE s.id = ? AND s.status = 1
  `).get(id);
  if (!shop) return tangzhikeFail(res, 404, '店铺不存在或已下架');
  tangzhikeDb.prepare('UPDATE tangzhike_shop SET views = views + 1 WHERE id = ?').run(id);
  const reviewCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_review WHERE shop_id = ?').get(id).total;
  tangzhikeOk(res, { ...shop, views: shop.views + 1, review_count: reviewCount });
});

tangzhikeApp.get('/api/shops/:id/reviews', (req, res) => {
  const id = Number(req.params.id);
  const list = tangzhikeDb.prepare(`
    SELECT r.id, r.rating, r.content, r.created_at, u.nickname, u.username
    FROM tangzhike_review r JOIN tangzhike_user u ON u.id = r.user_id
    WHERE r.shop_id = ? ORDER BY r.id DESC LIMIT 50
  `).all(id);
  tangzhikeOk(res, list);
});

tangzhikeApp.get('/api/shops/:id/related', (req, res) => {
  const id = Number(req.params.id);
  const shop = tangzhikeDb.prepare('SELECT category_id FROM tangzhike_shop WHERE id = ?').get(id);
  if (!shop) return tangzhikeFail(res, 404, '店铺不存在');
  const list = tangzhikeDb.prepare(`
    SELECT s.id, s.name, s.cover, s.price, s.rating, s.tags, c.name AS category_name
    FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
    WHERE s.category_id = ? AND s.id <> ? AND s.status = 1
    ORDER BY s.rating DESC LIMIT 3
  `).all(shop.category_id, id);
  tangzhikeOk(res, list);
});

tangzhikeApp.post('/api/shops/:id/reviews', tangzhikeAuth, (req, res) => {
  const shopId = Number(req.params.id);
  const { rating = 5, content = '' } = req.body || {};
  const text = String(content).trim();
  if (!tangzhikeDb.prepare('SELECT id FROM tangzhike_shop WHERE id = ?').get(shopId)) return tangzhikeFail(res, 404, '店铺不存在');
  if (text.length < 2 || text.length > 200) return tangzhikeFail(res, 400, '评价内容需 2-200 字');
  const score = Math.min(5, Math.max(1, Number(rating) || 5));
  tangzhikeDb.prepare('INSERT INTO tangzhike_review (shop_id, user_id, rating, content) VALUES (?, ?, ?, ?)')
    .run(shopId, req.tangzhikeUser.id, score, text);
  tangzhikeOk(res, null, '评价发布成功');
});

tangzhikeApp.get('/api/favorites', (req, res) => {
  const ids = String(req.query.ids || '')
    .split(',')
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item > 0)
    .slice(0, 50);
  if (!ids.length) return tangzhikeOk(res, []);
  const list = tangzhikeDb.prepare(`
    SELECT s.id, s.name, s.cover, s.price, s.rating, s.tags, s.address, c.name AS category_name
    FROM tangzhike_shop s LEFT JOIN tangzhike_category c ON c.id = s.category_id
    WHERE s.id IN (${ids.map(() => '?').join(',')}) AND s.status = 1
  `).all(...ids);
  tangzhikeOk(res, list);
});

// ------------------------------------------------------------------
// AI 摘要（服务端代理，密钥不暴露给前端）
// ------------------------------------------------------------------
tangzhikeApp.get('/api/ai/status', (req, res) => {
  tangzhikeOk(res, { enabled: Boolean(TANGZHIKE_LLM.apiKey), model: TANGZHIKE_LLM.model });
});

tangzhikeApp.post('/api/ai/summary', async (req, res) => {
  const shop = tangzhikeDb.prepare(`
    SELECT s.*, c.name AS category_name FROM tangzhike_shop s
    LEFT JOIN tangzhike_category c ON c.id = s.category_id
    WHERE s.id = ? AND s.status = 1
  `).get(Number(req.body?.shopId));
  if (!shop) return tangzhikeFail(res, 404, '店铺不存在');

  const reviewCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_review WHERE shop_id = ?').get(shop.id).total;
  const tangzhikeFmtViews = (views) => (views >= 10000 ? `${(views / 10000).toFixed(1)} 万` : `${views}`);
  const tangzhikeLocalSummary = () =>
    `「${shop.name}」是${shop.category_name || '校园周边'}里评分 ${shop.rating} 的人气店，人均约 ${Number(shop.price).toFixed(0)} 元。` +
    `${shop.tags ? `主打${shop.tags.replace(/,/g, '、')}，` : ''}${shop.intro}已累计 ${tangzhikeFmtViews(shop.views)} 次浏览、${reviewCount} 条真实评价，适合错峰前往。`;


  if (!TANGZHIKE_LLM.apiKey) {
    return tangzhikeOk(res, {
      source: 'local',
      model: 'local-rule',
      summary: tangzhikeLocalSummary(),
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
    const response = await fetch(`${TANGZHIKE_LLM.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TANGZHIKE_LLM.apiKey}`
      },
      body: JSON.stringify({
        model: TANGZHIKE_LLM.model,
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
    return tangzhikeOk(res, { source: 'llm', model: TANGZHIKE_LLM.model, summary, note: '' });
  } catch (error) {
    console.warn('[ai] 调用失败，回退到本地摘要：', error.message);
    return tangzhikeOk(res, {
      source: 'local',
      model: 'local-rule',
      summary: tangzhikeLocalSummary(),
      note: '大模型调用失败，已自动回退到本地规则摘要。'
    });
  }
});

// ------------------------------------------------------------------
// 后台统计
// ------------------------------------------------------------------
tangzhikeApp.get('/api/admin/overview', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const shopCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_shop').get().total;
  const userCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_user').get().total;
  const reviewCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_review').get().total;
  const categoryCount = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_category').get().total;
  const viewsTotal = tangzhikeDb.prepare('SELECT IFNULL(SUM(views), 0) AS total FROM tangzhike_shop').get().total;
  const avgRating = tangzhikeDb.prepare('SELECT IFNULL(ROUND(AVG(rating), 2), 0) AS avg FROM tangzhike_shop').get().avg;

  const categoryStats = tangzhikeDb.prepare(`
    SELECT c.name, COUNT(s.id) AS count
    FROM tangzhike_category c LEFT JOIN tangzhike_shop s ON s.category_id = c.id
    GROUP BY c.id ORDER BY c.sort ASC
  `).all();

  const trendRows = tangzhikeDb.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS count
    FROM tangzhike_review
    WHERE date(created_at) >= date('now', '-6 days', 'localtime')
    GROUP BY day
  `).all();
  const trendMap = new Map(trendRows.map((row) => [row.day, row.count]));
  const trend = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.now() - (6 - index) * 86400000);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return { date: `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, count: trendMap.get(key) || 0 };
  });

  const topShops = tangzhikeDb.prepare('SELECT name, views FROM tangzhike_shop ORDER BY views DESC LIMIT 5').all();

  tangzhikeOk(res, { shopCount, userCount, reviewCount, categoryCount, viewsTotal, avgRating, categoryStats, trend, topShops });
});

// ------------------------------------------------------------------
// 后台：店铺管理
// ------------------------------------------------------------------
function tangzhikeValidateShop(body, partial = false) {
  const errors = [];
  if (!partial || body.name !== undefined) {
    if (!String(body.name || '').trim()) errors.push('店铺名称不能为空');
    else if (String(body.name).length > 30) errors.push('店铺名称不能超过 30 字');
  }
  if (!partial || body.category_id !== undefined) {
    const category = tangzhikeDb.prepare('SELECT id FROM tangzhike_category WHERE id = ?').get(Number(body.category_id));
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

// 管理员图片上传：仅接收常见位图，解码后不超过 2MB；随机文件名防止路径穿越
tangzhikeApp.post('/api/admin/upload', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const match = String(req.body?.data || '').match(/^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return tangzhikeFail(res, 400, '仅支持 JPG、PNG、WebP、GIF 图片');
  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 2 * 1024 * 1024) return tangzhikeFail(res, 400, '图片大小不能超过 2MB');

  const mime = match[1];
  const signatures = {
    jpeg: buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    png: buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    gif: buffer.length > 6 && ['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString('ascii')),
    webp: buffer.length > 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  };
  if (!signatures[mime]) return tangzhikeFail(res, 400, '文件内容不是有效的图片');

  const extension = mime === 'jpeg' ? 'jpg' : mime;
  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${extension}`;
  fs.mkdirSync(TANGZHIKE_UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(TANGZHIKE_UPLOAD_DIR, filename), buffer, { flag: 'wx' });
  tangzhikeOk(res, { path: `images/uploads/${filename}`, size: buffer.length }, '上传成功');
});

tangzhikeApp.get('/api/admin/shops', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const kw = String(req.query.kw || '').trim();
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (s.name LIKE ? OR s.tags LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`);
  }
  const total = tangzhikeDb.prepare(`SELECT COUNT(*) AS total FROM tangzhike_shop s ${where}`).get(...params).total;
  const list = tangzhikeDb.prepare(`
    SELECT s.*, c.name AS category_name FROM tangzhike_shop s
    LEFT JOIN tangzhike_category c ON c.id = s.category_id
    ${where} ORDER BY s.id DESC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  tangzhikeOk(res, { total, page, size, list });
});

tangzhikeApp.post('/api/admin/shops', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const body = req.body || {};
  const errors = tangzhikeValidateShop(body);
  if (errors.length) return tangzhikeFail(res, 400, errors[0]);
  const info = tangzhikeDb.prepare(`
    INSERT INTO tangzhike_shop (name, category_id, cover, price, rating, address, open_time, phone, tags, intro, detail, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(body.name).trim(), Number(body.category_id), String(body.cover).trim(), Number(body.price),
    Number(body.rating), String(body.address).trim(), String(body.open_time || ''), String(body.phone || ''),
    String(body.tags || ''), String(body.intro || ''), String(body.detail || ''), Number(body.status) === 0 ? 0 : 1
  );
  tangzhikeOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

tangzhikeApp.put('/api/admin/shops/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const old = tangzhikeDb.prepare('SELECT * FROM tangzhike_shop WHERE id = ?').get(id);
  if (!old) return tangzhikeFail(res, 404, '店铺不存在');
  const body = req.body || {};
  const errors = tangzhikeValidateShop(body);
  if (errors.length) return tangzhikeFail(res, 400, errors[0]);
  tangzhikeDb.prepare(`
    UPDATE tangzhike_shop SET name = ?, category_id = ?, cover = ?, price = ?, rating = ?, address = ?,
      open_time = ?, phone = ?, tags = ?, intro = ?, detail = ?, status = ? WHERE id = ?
  `).run(
    String(body.name).trim(), Number(body.category_id), String(body.cover).trim(), Number(body.price),
    Number(body.rating), String(body.address).trim(), String(body.open_time || ''), String(body.phone || ''),
    String(body.tags || ''), String(body.intro || ''), String(body.detail || ''), Number(body.status) === 0 ? 0 : 1, id
  );
  tangzhikeOk(res, null, '修改成功');
});

tangzhikeApp.delete('/api/admin/shops/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const info = tangzhikeDb.prepare('DELETE FROM tangzhike_shop WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return tangzhikeFail(res, 404, '店铺不存在');
  tangzhikeOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：分类管理
// ------------------------------------------------------------------
tangzhikeApp.get('/api/admin/categories', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND c.name LIKE ?';
    params.push(`%${kw}%`);
  }
  const total = tangzhikeDb.prepare(`SELECT COUNT(*) AS total FROM tangzhike_category c ${where}`).get(...params).total;
  const list = tangzhikeDb.prepare(`
    SELECT c.*, COUNT(s.id) AS shop_count FROM tangzhike_category c
    LEFT JOIN tangzhike_shop s ON s.category_id = c.id
    ${where} GROUP BY c.id ORDER BY c.sort ASC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  tangzhikeOk(res, { total, page, size, list });
});

tangzhikeApp.post('/api/admin/categories', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const { name = '', icon = 'icon-cate', sort = 0 } = req.body || {};
  if (!String(name).trim()) return tangzhikeFail(res, 400, '分类名称不能为空');
  if (tangzhikeDb.prepare('SELECT id FROM tangzhike_category WHERE name = ?').get(String(name).trim())) {
    return tangzhikeFail(res, 400, '分类名称已存在');
  }
  const info = tangzhikeDb.prepare('INSERT INTO tangzhike_category (name, icon, sort) VALUES (?, ?, ?)')
    .run(String(name).trim(), String(icon || 'icon-cate'), Number(sort) || 0);
  tangzhikeOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

tangzhikeApp.put('/api/admin/categories/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!tangzhikeDb.prepare('SELECT id FROM tangzhike_category WHERE id = ?').get(id)) return tangzhikeFail(res, 404, '分类不存在');
  const { name = '', icon = 'icon-cate', sort = 0 } = req.body || {};
  if (!String(name).trim()) return tangzhikeFail(res, 400, '分类名称不能为空');
  const same = tangzhikeDb.prepare('SELECT id FROM tangzhike_category WHERE name = ? AND id <> ?').get(String(name).trim(), id);
  if (same) return tangzhikeFail(res, 400, '分类名称已存在');
  tangzhikeDb.prepare('UPDATE tangzhike_category SET name = ?, icon = ?, sort = ? WHERE id = ?')
    .run(String(name).trim(), String(icon || 'icon-cate'), Number(sort) || 0, id);
  tangzhikeOk(res, null, '修改成功');
});

tangzhikeApp.delete('/api/admin/categories/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const used = tangzhikeDb.prepare('SELECT COUNT(*) AS total FROM tangzhike_shop WHERE category_id = ?').get(id).total;
  if (used > 0) return tangzhikeFail(res, 400, `该分类下还有 ${used} 家店铺，请先转移或删除`);
  const info = tangzhikeDb.prepare('DELETE FROM tangzhike_category WHERE id = ?').run(id);
  if (!info.changes) return tangzhikeFail(res, 404, '分类不存在');
  tangzhikeOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：用户管理
// ------------------------------------------------------------------
tangzhikeApp.get('/api/admin/users', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (u.username LIKE ? OR u.nickname LIKE ? OR u.phone LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`, `%${kw}%`);
  }
  const total = tangzhikeDb.prepare(`SELECT COUNT(*) AS total FROM tangzhike_user u ${where}`).get(...params).total;
  const list = tangzhikeDb.prepare(`
    SELECT u.id, u.username, u.nickname, u.phone, u.role, u.created_at,
      (SELECT COUNT(*) FROM tangzhike_review r WHERE r.user_id = u.id) AS review_count
    FROM tangzhike_user u ${where} ORDER BY u.id ASC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  tangzhikeOk(res, { total, page, size, list });
});

tangzhikeApp.post('/api/admin/users', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const { username = '', password = '', nickname = '', phone = '', role = 'user' } = req.body || {};
  if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return tangzhikeFail(res, 400, '用户名格式不正确');
  if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(res, 400, '密码需 6-20 位且包含字母和数字');
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(res, 400, '手机号格式不正确');
  if (tangzhikeDb.prepare('SELECT id FROM tangzhike_user WHERE username = ?').get(username)) return tangzhikeFail(res, 400, '用户名已存在');
  const salt = crypto.randomBytes(16).toString('hex');
  const info = tangzhikeDb.prepare('INSERT INTO tangzhike_user (username, password, salt, nickname, phone, role) VALUES (?, ?, ?, ?, ?, ?)')
    .run(username, tangzhikeHashPassword(password, salt), salt, nickname || username, phone, role === 'admin' ? 'admin' : 'user');
  tangzhikeOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

tangzhikeApp.put('/api/admin/users/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  const user = tangzhikeGetUserById(id);
  if (!user) return tangzhikeFail(res, 404, '用户不存在');
  const { nickname = user.nickname, phone = user.phone, role = user.role, password = '' } = req.body || {};
  if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(res, 400, '手机号格式不正确');
  if (user.role === 'admin' && role !== 'admin') {
    const adminCount = tangzhikeDb.prepare("SELECT COUNT(*) AS total FROM tangzhike_user WHERE role = 'admin'").get().total;
    if (adminCount <= 1) return tangzhikeFail(res, 400, '至少保留一名管理员');
  }
  if (password) {
    if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(res, 400, '密码需 6-20 位且包含字母和数字');
    const salt = crypto.randomBytes(16).toString('hex');
    tangzhikeDb.prepare('UPDATE tangzhike_user SET nickname = ?, phone = ?, role = ?, password = ?, salt = ? WHERE id = ?')
      .run(nickname, phone, role === 'admin' ? 'admin' : 'user', tangzhikeHashPassword(password, salt), salt, id);
  } else {
    tangzhikeDb.prepare('UPDATE tangzhike_user SET nickname = ?, phone = ?, role = ? WHERE id = ?')
      .run(nickname, phone, role === 'admin' ? 'admin' : 'user', id);
  }
  tangzhikeOk(res, null, '修改成功');
});

tangzhikeApp.delete('/api/admin/users/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.tangzhikeUser.id) return tangzhikeFail(res, 400, '不能删除当前登录账号');
  const user = tangzhikeGetUserById(id);
  if (!user) return tangzhikeFail(res, 404, '用户不存在');
  if (user.role === 'admin') {
    const adminCount = tangzhikeDb.prepare("SELECT COUNT(*) AS total FROM tangzhike_user WHERE role = 'admin'").get().total;
    if (adminCount <= 1) return tangzhikeFail(res, 400, '至少保留一名管理员');
  }
  tangzhikeDb.prepare('DELETE FROM tangzhike_user WHERE id = ?').run(id);
  tangzhikeOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 后台：评价管理
// ------------------------------------------------------------------
tangzhikeApp.get('/api/admin/reviews', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const kw = String(req.query.kw || '').trim();
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(50, Math.max(1, Number(req.query.size) || 8));
  const params = [];
  let where = 'WHERE 1 = 1';
  if (kw) {
    where += ' AND (r.content LIKE ? OR s.name LIKE ? OR u.nickname LIKE ?)';
    params.push(`%${kw}%`, `%${kw}%`, `%${kw}%`);
  }
  const total = tangzhikeDb.prepare(`
    SELECT COUNT(*) AS total FROM tangzhike_review r
    JOIN tangzhike_shop s ON s.id = r.shop_id JOIN tangzhike_user u ON u.id = r.user_id ${where}
  `).get(...params).total;
  const list = tangzhikeDb.prepare(`
    SELECT r.*, s.name AS shop_name, u.nickname, u.username FROM tangzhike_review r
    JOIN tangzhike_shop s ON s.id = r.shop_id JOIN tangzhike_user u ON u.id = r.user_id
    ${where} ORDER BY r.id DESC LIMIT ? OFFSET ?
  `).all(...params, size, (page - 1) * size);
  tangzhikeOk(res, { total, page, size, list });
});

tangzhikeApp.post('/api/admin/reviews', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const { shop_id = 0, user_id = 0, rating = 5, content = '' } = req.body || {};
  if (!tangzhikeDb.prepare('SELECT id FROM tangzhike_shop WHERE id = ?').get(Number(shop_id))) return tangzhikeFail(res, 400, '店铺不存在');
  if (!tangzhikeDb.prepare('SELECT id FROM tangzhike_user WHERE id = ?').get(Number(user_id))) return tangzhikeFail(res, 400, '用户不存在');
  if (String(content).trim().length < 2) return tangzhikeFail(res, 400, '评价内容至少 2 个字');
  const info = tangzhikeDb.prepare('INSERT INTO tangzhike_review (shop_id, user_id, rating, content) VALUES (?, ?, ?, ?)')
    .run(Number(shop_id), Number(user_id), Math.min(5, Math.max(1, Number(rating) || 5)), String(content).trim());
  tangzhikeOk(res, { id: Number(info.lastInsertRowid) }, '新增成功');
});

tangzhikeApp.put('/api/admin/reviews/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!tangzhikeDb.prepare('SELECT id FROM tangzhike_review WHERE id = ?').get(id)) return tangzhikeFail(res, 404, '评价不存在');
  const { rating = 5, content = '' } = req.body || {};
  if (String(content).trim().length < 2) return tangzhikeFail(res, 400, '评价内容至少 2 个字');
  tangzhikeDb.prepare('UPDATE tangzhike_review SET rating = ?, content = ? WHERE id = ?')
    .run(Math.min(5, Math.max(1, Number(rating) || 5)), String(content).trim(), id);
  tangzhikeOk(res, null, '修改成功');
});

tangzhikeApp.delete('/api/admin/reviews/:id', tangzhikeAuth, tangzhikeAdminOnly, (req, res) => {
  const info = tangzhikeDb.prepare('DELETE FROM tangzhike_review WHERE id = ?').run(Number(req.params.id));
  if (!info.changes) return tangzhikeFail(res, 404, '评价不存在');
  tangzhikeOk(res, null, '删除成功');
});

// ------------------------------------------------------------------
// 静态资源与兜底
// ------------------------------------------------------------------
const tangzhikeBlocked = ['/node_modules', '/backend', '/docs', '/.git'];
tangzhikeApp.use((req, res, next) => {
  if (tangzhikeBlocked.some((prefix) => req.path.startsWith(prefix))) return res.status(404).send('Not Found');
  next();
});

tangzhikeApp.get('/admin', (req, res) => res.redirect('/admin.html'));

tangzhikeApp.use(express.static(TANGZHIKE_ROOT, {
  index: 'index.html',
  dotfiles: 'ignore',
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
  }
}));

tangzhikeApp.use('/api', (req, res) => tangzhikeFail(res, 404, '接口不存在'));

tangzhikeApp.use((error, req, res, next) => {
  console.error('[server]', error);
  if (res.headersSent) return next(error);
  tangzhikeFail(res, 500, '服务器内部错误');
});

tangzhikeApp.listen(TANGZHIKE_PORT, () => {
  console.log(`味见校园已启动：http://localhost:${TANGZHIKE_PORT}`);
  console.log(`后台管理：http://localhost:${TANGZHIKE_PORT}/admin.html`);
});
