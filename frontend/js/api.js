/**
 * 味见校园 · 接口请求封装（在线 / 离线双模式）
 * 姓名：汤智科    学号：24001010902    时间：2026-12-14
 * 说明：
 *   1. 启动后探测 /api/health，后端在线则走真实 REST 接口（原行为不变）；
 *   2. 后端不可用（GitHub Pages / Netlify 静态托管、file:// 直接打开）时，
 *      自动回退读取 frontend/data/*.json，并在本地模拟全部接口的增删改查，
 *      保证前台与后台在任何环境下都能完整展示与演示；
 *   3. 接口统一返回 { code, message, data }，code === 0 表示成功，401 未登录。
 */
(function tangzhikeApiModule() {
  'use strict';

  const TANGZHIKE_TOKEN_KEY = 'tangzhike_token';
  const TANGZHIKE_USER_KEY = 'tangzhike_user';
  const TANGZHIKE_OFFLINE_KEY = 'tangzhike_offline_db';
  const TANGZHIKE_OFFLINE_VERSION = '2026-12-14';
  const TANGZHIKE_DEMO_CODE = '8888'; // 离线演示验证码（自动填充，无需用户识别）

  /* ============================================================
   * 登录态（在线 / 离线共用）
   * ============================================================ */
  function tangzhikeGetToken() {
    return localStorage.getItem(TANGZHIKE_TOKEN_KEY) || '';
  }
  function tangzhikeGetUser() {
    try {
      return JSON.parse(localStorage.getItem(TANGZHIKE_USER_KEY) || 'null');
    } catch {
      return null;
    }
  }
  function tangzhikeSaveAuth(token, user) {
    localStorage.setItem(TANGZHIKE_TOKEN_KEY, token);
    localStorage.setItem(TANGZHIKE_USER_KEY, JSON.stringify(user));
  }
  function tangzhikeClearAuth() {
    localStorage.removeItem(TANGZHIKE_TOKEN_KEY);
    localStorage.removeItem(TANGZHIKE_USER_KEY);
  }
  function tangzhikeToLogin() {
    if (location.pathname.endsWith('login.html') || location.pathname.endsWith('register.html')) return;
    const redirect = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.href = `login.html?redirect=${redirect}`;
  }

  /* ============================================================
   * 在线探测：结果用 sessionStorage 缓存 30 秒（同会话只探一次），
   * 模块加载即后台启动探测。状态三态：true 在线 / false 离线 / null 未知。
   * ============================================================ */
  const TANGZHIKE_PROBE_CACHE_KEY = 'tangzhike_probe_cache';
  let tangzhikeOnlineState = null;
  let tangzhikeProbePromise = null;

  function tangzhikeReadProbeCache() {
    try {
      const raw = sessionStorage.getItem(TANGZHIKE_PROBE_CACHE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && typeof obj.online === 'boolean' && Date.now() - obj.t < 30000) return obj.online;
    } catch { /* ignore */ }
    return null;
  }
  function tangzhikeWriteProbeCache(online) {
    try {
      sessionStorage.setItem(TANGZHIKE_PROBE_CACHE_KEY, JSON.stringify({ online, t: Date.now() }));
    } catch { /* ignore */ }
  }
  function tangzhikeDoProbe() {
    if (location.protocol === 'file:') return Promise.resolve(false);
    return fetch('api/health', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => !!(json && json.code === 0))
      .catch(() => false);
  }
  function tangzhikeProbeAPI() {
    const cached = tangzhikeReadProbeCache();
    if (cached !== null) {
      tangzhikeOnlineState = cached;
      // 后台异步刷新缓存，不阻塞调用者
      if (!tangzhikeProbePromise) {
        tangzhikeProbePromise = tangzhikeDoProbe().then((online) => {
          tangzhikeOnlineState = online;
          tangzhikeWriteProbeCache(online);
          tangzhikeProbePromise = null;
          return online;
        });
      }
      return Promise.resolve(cached);
    }
    if (!tangzhikeProbePromise) {
      tangzhikeProbePromise = tangzhikeDoProbe().then((online) => {
        tangzhikeOnlineState = online;
        tangzhikeWriteProbeCache(online);
        return online;
      });
    }
    return tangzhikeProbePromise;
  }

  // 模块加载即后台启动探测，与页面渲染并行
  tangzhikeProbeAPI();

  /* ============================================================
   * 离线数据层：加载 frontend/data/*.json，写操作持久化到 localStorage
   * ============================================================ */
  const tangzhikeOffline = {
    loaded: false,
    loading: null,
    db: { categories: [], shops: [], reviews: [], users: [] },
    // 预设演示账号（与 backend/sql/seed.sql 一致），仅用于离线登录校验
    accounts: [
      { id: 1, username: 'tangzhike_admin', password: 'admin123456', nickname: '味见小管家', phone: '13800000001', role: 'admin', created_at: '2026-11-14 10:00:00' },
      { id: 2, username: 'tangzhike_xiaoyu', password: '123456', nickname: '小雨同学', phone: '13800000002', role: 'user', created_at: '2026-11-24 10:00:00' },
      { id: 3, username: 'tangzhike_lin', password: 'lin123456', nickname: '林同学', phone: '13800000003', role: 'user', created_at: '2026-12-02 10:00:00' }
    ],
    ensureLoaded() {
      if (this.loaded) return Promise.resolve(this.db);
      if (this.loading) return this.loading;
      this.loading = (async () => {
        const cached = this.readCache();
        if (cached) {
          this.db = cached;
          this.loaded = true;
          return this.db;
        }
        const [categories, shops, reviews, users] = await Promise.all([
          tangzhikeFetchJson('data/categories.json'),
          tangzhikeFetchJson('data/shops.json'),
          tangzhikeFetchJson('data/reviews.json'),
          tangzhikeFetchJson('data/users.json')
        ]);
        this.db = { categories: categories || [], shops: shops || [], reviews: reviews || [], users: users || [] };
        this.loaded = true;
        this.writeCache();
        return this.db;
      })();
      return this.loading;
    },
    readCache() {
      try {
        const raw = localStorage.getItem(TANGZHIKE_OFFLINE_KEY);
        if (!raw) return null;
        const obj = JSON.parse(raw);
        if (obj && obj.version === TANGZHIKE_OFFLINE_VERSION && obj.db) return obj.db;
        return null;
      } catch {
        return null;
      }
    },
    writeCache() {
      try {
        localStorage.setItem(TANGZHIKE_OFFLINE_KEY, JSON.stringify({ version: TANGZHIKE_OFFLINE_VERSION, db: this.db }));
      } catch {
        /* 隐私模式忽略 */
      }
    },
    persist() {
      this.writeCache();
    },
    reset() {
      try {
        localStorage.removeItem(TANGZHIKE_OFFLINE_KEY);
      } catch {
        /* ignore */
      }
      this.loaded = false;
      this.loading = null;
      this.db = { categories: [], shops: [], reviews: [], users: [] };
    }
  };

  // 预加载离线数据，与后台探测并行，加快首次渲染
  tangzhikeOffline.ensureLoaded();

  function tangzhikeFetchJson(url) {
    return fetch(url, { headers: { Accept: 'application/json' } }).then((res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  /* ============================================================
   * 离线鉴权：token 以 offline- 开头即视为本地登录态
   * ============================================================ */
  function tangzhikeOfflineCurrentUser() {
    const token = tangzhikeGetToken();
    const user = tangzhikeGetUser();
    if (!token || !token.startsWith('offline-') || !user) return null;
    return user;
  }
  function tangzhikeOfflineRequireAuth(role) {
    const user = tangzhikeOfflineCurrentUser();
    if (!user) throw { code: 401, message: '未登录或登录已过期' };
    if (role === 'admin' && user.role !== 'admin') throw { code: 403, message: '无管理员权限' };
    return user;
  }

  /* ============================================================
   * 通用工具
   * ============================================================ */
  function tangzhikeOk(data, message = 'ok') {
    return { code: 0, message, data };
  }
  function tangzhikeFail(code, message) {
    return { code, message, data: null };
  }
  function tangzhikePad(n) {
    return String(n).padStart(2, '0');
  }
  function tangzhikeNowStr() {
    const d = new Date();
    return `${d.getFullYear()}-${tangzhikePad(d.getMonth() + 1)}-${tangzhikePad(d.getDate())} ${tangzhikePad(d.getHours())}:${tangzhikePad(d.getMinutes())}:${tangzhikePad(d.getSeconds())}`;
  }
  function tangzhikeParseApiPath(path) {
    const url = new URL(path, location.origin);
    return { pathname: url.pathname.replace(/\/+$/, ''), query: url.searchParams };
  }
  function tangzhikeMatchPath(pathname, pattern) {
    const pa = pathname.split('/').filter(Boolean);
    const pb = pattern.split('/').filter(Boolean);
    if (pa.length !== pb.length) return null;
    const params = {};
    for (let i = 0; i < pb.length; i += 1) {
      if (pb[i].startsWith(':')) params[pb[i].slice(1)] = pa[i];
      else if (pb[i] !== pa[i]) return null;
    }
    return params;
  }
  function tangzhikePaginate(list, page, size) {
    const total = list.length;
    const p = Math.max(1, Number(page) || 1);
    const s = Math.min(50, Math.max(1, Number(size) || 10));
    const start = (p - 1) * s;
    return { total, page: p, size: s, list: list.slice(start, start + s) };
  }
  function tangzhikeMaxId(rows) {
    return rows.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0);
  }

  /* ============================================================
   * 离线接口模拟：与 backend/server.js 路由一一对应
   * ============================================================ */
  async function tangzhikeOfflineHandle(method, path, body) {
    await tangzhikeOffline.ensureLoaded();
    const { pathname, query } = tangzhikeParseApiPath(path);
    const db = tangzhikeOffline.db;
    const m = method.toUpperCase();
    let p;

    /* ---------- 公开接口 ---------- */
    if (m === 'GET' && pathname === '/api/categories') {
      return tangzhikeOk([...db.categories].sort((a, b) => (a.sort - b.sort) || (a.id - b.id)));
    }

    if (m === 'GET' && pathname === '/api/shops') {
      let list = db.shops.filter((s) => s.status === 1);
      const category = Number(query.get('category')) || 0;
      const kw = (query.get('kw') || '').trim().toLowerCase();
      if (category > 0) list = list.filter((s) => Number(s.category_id) === category);
      if (kw) list = list.filter((s) => `${s.name}${s.tags}${s.intro}${s.category_name || ''}`.toLowerCase().includes(kw));
      const sort = query.get('sort') || 'default';
      const orderMap = {
        default: (a, b) => b.id - a.id,
        rating: (a, b) => b.rating - a.rating || b.views - a.views,
        price: (a, b) => a.price - b.price,
        hot: (a, b) => b.views - a.views
      };
      list.sort(orderMap[sort] || orderMap.default);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }

    if (m === 'GET' && pathname === '/api/shops/search') {
      const kw = (query.get('kw') || '').trim();
      if (!kw) return tangzhikeOk({ total: 0, page: 1, size: Number(query.get('size')) || 10, list: [] });
      const lower = kw.toLowerCase();
      let list = db.shops.filter((s) => s.status === 1 && `${s.name}${s.tags}${s.intro}${s.category_name || ''}`.toLowerCase().includes(lower));
      list.sort((a, b) => b.views - a.views);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }

    if (m === 'GET' && pathname === '/api/shops/hot') {
      const limit = Math.min(10, Math.max(1, Number(query.get('limit')) || 6));
      const list = db.shops.filter((s) => s.status === 1).sort((a, b) => b.rating - a.rating || b.views - a.views).slice(0, limit);
      return tangzhikeOk(list);
    }

    if (m === 'GET' && (p = tangzhikeMatchPath(pathname, '/api/shops/:id/reviews'))) {
      const id = Number(p.id);
      const list = db.reviews.filter((r) => r.shop_id === id).sort((a, b) => b.id - a.id).slice(0, 50)
        .map((r) => ({ id: r.id, rating: r.rating, content: r.content, created_at: r.created_at, nickname: r.nickname, username: r.username }));
      return tangzhikeOk(list);
    }

    if (m === 'GET' && (p = tangzhikeMatchPath(pathname, '/api/shops/:id/related'))) {
      const id = Number(p.id);
      const shop = db.shops.find((s) => s.id === id);
      if (!shop) return tangzhikeFail(404, '店铺不存在');
      const list = db.shops.filter((s) => s.category_id === shop.category_id && s.id !== id && s.status === 1)
        .sort((a, b) => b.rating - a.rating).slice(0, 3)
        .map((s) => ({ id: s.id, name: s.name, cover: s.cover, price: s.price, rating: s.rating, tags: s.tags, category_name: s.category_name }));
      return tangzhikeOk(list);
    }

    if (m === 'POST' && (p = tangzhikeMatchPath(pathname, '/api/shops/:id/reviews'))) {
      const user = tangzhikeOfflineRequireAuth();
      const id = Number(p.id);
      const shop = db.shops.find((s) => s.id === id);
      if (!shop) return tangzhikeFail(404, '店铺不存在');
      const text = String((body && body.content) || '').trim();
      if (text.length < 2 || text.length > 200) return tangzhikeFail(400, '评价内容需 2-200 字');
      const score = Math.min(5, Math.max(1, Number(body && body.rating) || 5));
      const review = {
        id: tangzhikeMaxId(db.reviews) + 1, shop_id: id, user_id: user.id, rating: score, content: text,
        created_at: tangzhikeNowStr(), shop_name: shop.name, nickname: user.nickname, username: user.username
      };
      db.reviews.push(review);
      tangzhikeOffline.persist();
      return tangzhikeOk(null, '评价发布成功');
    }

    if (m === 'GET' && (p = tangzhikeMatchPath(pathname, '/api/shops/:id'))) {
      const id = Number(p.id);
      const shop = db.shops.find((s) => s.id === id && s.status === 1);
      if (!shop) return tangzhikeFail(404, '店铺不存在或已下架');
      shop.views = Number(shop.views || 0) + 1;
      tangzhikeOffline.persist();
      const reviewCount = db.reviews.filter((r) => r.shop_id === id).length;
      return tangzhikeOk({ ...shop, review_count: reviewCount });
    }

    if (m === 'GET' && pathname === '/api/favorites') {
      const ids = String(query.get('ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
      if (!ids.length) return tangzhikeOk([]);
      const list = db.shops.filter((s) => ids.includes(s.id) && s.status === 1)
        .map((s) => ({ id: s.id, name: s.name, cover: s.cover, price: s.price, rating: s.rating, tags: s.tags, address: s.address, category_name: s.category_name }));
      return tangzhikeOk(list);
    }

    if (m === 'GET' && pathname === '/api/captcha') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="130" height="48" viewBox="0 0 130 48"><rect width="130" height="48" rx="10" fill="#FFF3E6"/><text x="65" y="33" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="700" fill="#E8501F">${TANGZHIKE_DEMO_CODE}</text></svg>`;
      const image = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
      return tangzhikeOk({ id: 'offline-captcha', image, offline: true, demoCode: TANGZHIKE_DEMO_CODE });
    }

    /* ---------- AI 摘要（离线走本地规则，与后端 local 分支一致） ---------- */
    if (m === 'GET' && pathname === '/api/ai/status') {
      return tangzhikeOk({ enabled: false, model: 'local-rule' });
    }
    if (m === 'POST' && pathname === '/api/ai/summary') {
      const shop = db.shops.find((s) => s.id === Number(body && body.shopId) && s.status === 1);
      if (!shop) return tangzhikeFail(404, '店铺不存在');
      const reviewCount = db.reviews.filter((r) => r.shop_id === shop.id).length;
      const fmtViews = (v) => (v >= 10000 ? `${(v / 10000).toFixed(1)} 万` : `${v}`);
      const summary = `「${shop.name}」是${shop.category_name || '校园周边'}里评分 ${shop.rating} 的人气店，人均约 ${Number(shop.price).toFixed(0)} 元。` +
        `${shop.tags ? `主打${shop.tags.replace(/,/g, '、')}，` : ''}${shop.intro}已累计 ${fmtViews(shop.views)} 次浏览、${reviewCount} 条真实评价，适合错峰前往。`;
      return tangzhikeOk({ source: 'local', model: 'local-rule', summary, note: '当前为静态演示模式，展示本地规则摘要；部署后端后可切换为大模型生成。' });
    }

    /* ---------- 登录注册 ---------- */
    if (m === 'POST' && pathname === '/api/user/login') {
      const username = String((body && body.username) || '');
      const password = String((body && body.password) || '');
      let acc = tangzhikeOffline.accounts.find((a) => a.username === username && a.password === password);
      if (!acc) acc = db.users.find((u) => u.username === username && u._password === password);
      if (!acc) return tangzhikeFail(400, '用户名或密码不正确');
      const user = { id: acc.id, username: acc.username, nickname: acc.nickname || acc.username, phone: acc.phone || '', role: acc.role, createdAt: acc.created_at };
      return tangzhikeOk({ token: `offline-${acc.id}-${Date.now()}`, user }, '登录成功');
    }

    if (m === 'POST' && pathname === '/api/user/register') {
      const { username = '', password = '', nickname = '', phone = '' } = body || {};
      if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return tangzhikeFail(400, '用户名需以字母开头，4-16 位字母数字下划线');
      if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(400, '密码需 6-20 位且同时包含字母和数字');
      if (nickname && nickname.length > 12) return tangzhikeFail(400, '昵称不能超过 12 个字');
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(400, '手机号格式不正确');
      const exists = tangzhikeOffline.accounts.some((a) => a.username === username) || db.users.some((u) => u.username === username);
      if (exists) return tangzhikeFail(400, '用户名已被占用');
      const id = Math.max(tangzhikeMaxId(db.users), tangzhikeMaxId(tangzhikeOffline.accounts)) + 1;
      const createdAt = tangzhikeNowStr();
      const user = { id, username, nickname: nickname || username, phone, role: 'user', created_at: createdAt, review_count: 0, _password: password };
      db.users.push(user);
      tangzhikeOffline.persist();
      return tangzhikeOk({ token: `offline-${id}-${Date.now()}`, user: { id, username, nickname: nickname || username, phone, role: 'user', createdAt } }, '注册成功');
    }

    if (m === 'GET' && pathname === '/api/user/profile') {
      const user = tangzhikeOfflineRequireAuth();
      const reviewCount = db.reviews.filter((r) => r.user_id === user.id).length;
      return tangzhikeOk({ id: user.id, username: user.username, nickname: user.nickname, phone: user.phone, role: user.role, createdAt: user.createdAt, reviewCount });
    }

    if (m === 'PUT' && pathname === '/api/user/profile') {
      const user = tangzhikeOfflineRequireAuth();
      const { nickname = '', phone = '', password = '' } = body || {};
      if (nickname && nickname.length > 12) return tangzhikeFail(400, '昵称不能超过 12 个字');
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(400, '手机号格式不正确');
      if (password && !/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(400, '新密码需 6-20 位且包含字母和数字');
      const target = db.users.find((u) => u.id === user.id) || tangzhikeOffline.accounts.find((a) => a.id === user.id);
      const nextNick = nickname || (target ? target.nickname : user.nickname);
      if (target) {
        target.nickname = nextNick;
        target.phone = phone;
        if (password) {
          if ('_password' in target) target._password = password;
          else target.password = password;
        }
      }
      const saved = tangzhikeGetUser();
      if (saved) {
        saved.nickname = nextNick;
        saved.phone = phone;
        localStorage.setItem(TANGZHIKE_USER_KEY, JSON.stringify(saved));
      }
      tangzhikeOffline.persist();
      return tangzhikeOk({ id: user.id, username: user.username, nickname: nextNick, phone, role: user.role, createdAt: user.createdAt }, '资料已更新');
    }

    /* ---------- 后台：统计 ---------- */
    if (m === 'GET' && pathname === '/api/admin/overview') {
      tangzhikeOfflineRequireAuth('admin');
      const shopCount = db.shops.length;
      const userCount = db.users.length;
      const reviewCount = db.reviews.length;
      const categoryCount = db.categories.length;
      const viewsTotal = db.shops.reduce((sum, s) => sum + Number(s.views || 0), 0);
      const avgRating = shopCount ? db.shops.reduce((sum, s) => sum + Number(s.rating || 0), 0) / shopCount : 0;
      const categoryStats = db.categories.map((c) => ({ name: c.name, count: db.shops.filter((s) => s.category_id === c.id).length }));
      const trendMap = {};
      db.reviews.forEach((r) => {
        const day = String(r.created_at || '').slice(0, 10);
        if (day) trendMap[day] = (trendMap[day] || 0) + 1;
      });
      const trend = [];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 86400000);
        const key = `${d.getFullYear()}-${tangzhikePad(d.getMonth() + 1)}-${tangzhikePad(d.getDate())}`;
        trend.push({ date: `${tangzhikePad(d.getMonth() + 1)}-${tangzhikePad(d.getDate())}`, count: trendMap[key] || 0 });
      }
      const topShops = [...db.shops].sort((a, b) => b.views - a.views).slice(0, 5).map((s) => ({ name: s.name, views: s.views }));
      return tangzhikeOk({ shopCount, userCount, reviewCount, categoryCount, viewsTotal, avgRating: Number(avgRating.toFixed(2)), categoryStats, trend, topShops });
    }

    /* ---------- 后台：店铺 ---------- */
    if (m === 'GET' && pathname === '/api/admin/shops') {
      tangzhikeOfflineRequireAuth('admin');
      let list = [...db.shops];
      const kw = (query.get('kw') || '').trim().toLowerCase();
      if (kw) list = list.filter((s) => `${s.name}${s.tags}`.toLowerCase().includes(kw));
      list.sort((a, b) => b.id - a.id);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }
    if (m === 'POST' && pathname === '/api/admin/shops') {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveShop(body, null);
    }
    if (m === 'PUT' && (p = tangzhikeMatchPath(pathname, '/api/admin/shops/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveShop(body, Number(p.id));
    }
    if (m === 'DELETE' && (p = tangzhikeMatchPath(pathname, '/api/admin/shops/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      const id = Number(p.id);
      const idx = db.shops.findIndex((s) => s.id === id);
      if (idx < 0) return tangzhikeFail(404, '店铺不存在');
      db.shops.splice(idx, 1);
      tangzhikeOffline.persist();
      return tangzhikeOk(null, '删除成功');
    }

    /* ---------- 后台：分类 ---------- */
    if (m === 'GET' && pathname === '/api/admin/categories') {
      tangzhikeOfflineRequireAuth('admin');
      let list = db.categories.map((c) => ({ ...c, shop_count: db.shops.filter((s) => s.category_id === c.id).length }));
      const kw = (query.get('kw') || '').trim().toLowerCase();
      if (kw) list = list.filter((c) => String(c.name).toLowerCase().includes(kw));
      list.sort((a, b) => a.sort - b.sort);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }
    if (m === 'POST' && pathname === '/api/admin/categories') {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveCategory(body, null);
    }
    if (m === 'PUT' && (p = tangzhikeMatchPath(pathname, '/api/admin/categories/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveCategory(body, Number(p.id));
    }
    if (m === 'DELETE' && (p = tangzhikeMatchPath(pathname, '/api/admin/categories/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      const id = Number(p.id);
      const used = db.shops.filter((s) => s.category_id === id).length;
      if (used > 0) return tangzhikeFail(400, `该分类下还有 ${used} 家店铺，请先转移或删除`);
      const idx = db.categories.findIndex((c) => c.id === id);
      if (idx < 0) return tangzhikeFail(404, '分类不存在');
      db.categories.splice(idx, 1);
      tangzhikeOffline.persist();
      return tangzhikeOk(null, '删除成功');
    }

    /* ---------- 后台：用户 ---------- */
    if (m === 'GET' && pathname === '/api/admin/users') {
      tangzhikeOfflineRequireAuth('admin');
      let list = db.users.map((u) => ({ ...u, review_count: db.reviews.filter((r) => r.user_id === u.id).length }));
      const kw = (query.get('kw') || '').trim().toLowerCase();
      if (kw) list = list.filter((u) => `${u.username}${u.nickname}${u.phone}`.toLowerCase().includes(kw));
      list.sort((a, b) => a.id - b.id);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }
    if (m === 'POST' && pathname === '/api/admin/users') {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveUser(body, null);
    }
    if (m === 'PUT' && (p = tangzhikeMatchPath(pathname, '/api/admin/users/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveUser(body, Number(p.id));
    }
    if (m === 'DELETE' && (p = tangzhikeMatchPath(pathname, '/api/admin/users/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      const id = Number(p.id);
      const current = tangzhikeOfflineCurrentUser();
      if (current && id === current.id) return tangzhikeFail(400, '不能删除当前登录账号');
      const target = db.users.find((u) => u.id === id);
      if (!target) return tangzhikeFail(404, '用户不存在');
      const adminCount = db.users.filter((u) => u.role === 'admin').length + tangzhikeOffline.accounts.filter((a) => a.role === 'admin' && !db.users.some((u) => u.id === a.id)).length;
      if (target.role === 'admin' && adminCount <= 1) return tangzhikeFail(400, '至少保留一名管理员');
      const idx = db.users.findIndex((u) => u.id === id);
      db.users.splice(idx, 1);
      tangzhikeOffline.persist();
      return tangzhikeOk(null, '删除成功');
    }

    /* ---------- 后台：评价 ---------- */
    if (m === 'GET' && pathname === '/api/admin/reviews') {
      tangzhikeOfflineRequireAuth('admin');
      let list = [...db.reviews];
      const kw = (query.get('kw') || '').trim().toLowerCase();
      if (kw) list = list.filter((r) => `${r.content}${r.shop_name}${r.nickname}`.toLowerCase().includes(kw));
      list.sort((a, b) => b.id - a.id);
      return tangzhikeOk(tangzhikePaginate(list, query.get('page'), query.get('size')));
    }
    if (m === 'POST' && pathname === '/api/admin/reviews') {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveReview(body, null);
    }
    if (m === 'PUT' && (p = tangzhikeMatchPath(pathname, '/api/admin/reviews/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      return tangzhikeOfflineSaveReview(body, Number(p.id));
    }
    if (m === 'DELETE' && (p = tangzhikeMatchPath(pathname, '/api/admin/reviews/:id'))) {
      tangzhikeOfflineRequireAuth('admin');
      const id = Number(p.id);
      const idx = db.reviews.findIndex((r) => r.id === id);
      if (idx < 0) return tangzhikeFail(404, '评价不存在');
      db.reviews.splice(idx, 1);
      tangzhikeOffline.persist();
      return tangzhikeOk(null, '删除成功');
    }

    return tangzhikeFail(404, '接口不存在');
  }

  /* ---------- 后台店铺保存（新增 / 编辑） ---------- */
  function tangzhikeOfflineSaveShop(body, editId) {
    const db = tangzhikeOffline.db;
    const name = String((body && body.name) || '').trim();
    const address = String((body && body.address) || '').trim();
    const categoryId = Number(body && body.category_id);
    const price = Number(body && body.price);
    const rating = Number(body && body.rating);
    if (!name) return tangzhikeFail(400, '店铺名称不能为空');
    if (name.length > 30) return tangzhikeFail(400, '店铺名称不能超过 30 字');
    if (!db.categories.some((c) => c.id === categoryId)) return tangzhikeFail(400, '分类不存在');
    if (!Number.isFinite(price) || price < 0 || price > 999) return tangzhikeFail(400, '人均价格需在 0-999 之间');
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) return tangzhikeFail(400, '评分需在 0-5 之间');
    if (!String((body && body.cover) || '').trim()) return tangzhikeFail(400, '封面图不能为空');
    if (!address) return tangzhikeFail(400, '地址不能为空');
    const cat = db.categories.find((c) => c.id === categoryId);
    if (editId == null) {
      const shop = {
        id: tangzhikeMaxId(db.shops) + 1, name, category_id: categoryId, cover: String(body.cover).trim(),
        price, rating, address, open_time: String(body.open_time || ''), phone: String(body.phone || ''),
        tags: String(body.tags || ''), intro: String(body.intro || ''), detail: String(body.detail || ''),
        status: Number(body.status) === 0 ? 0 : 1, views: 0, likes: 0, created_at: tangzhikeNowStr(), category_name: cat ? cat.name : ''
      };
      db.shops.push(shop);
      tangzhikeOffline.persist();
      return tangzhikeOk({ id: shop.id }, '新增成功');
    }
    const target = db.shops.find((s) => s.id === editId);
    if (!target) return tangzhikeFail(404, '店铺不存在');
    Object.assign(target, {
      name, category_id: categoryId, cover: String(body.cover).trim(), price, rating, address,
      open_time: String(body.open_time || ''), phone: String(body.phone || ''), tags: String(body.tags || ''),
      intro: String(body.intro || ''), detail: String(body.detail || ''),
      status: Number(body.status) === 0 ? 0 : 1, category_name: cat ? cat.name : target.category_name
    });
    tangzhikeOffline.persist();
    return tangzhikeOk(null, '修改成功');
  }

  /* ---------- 后台分类保存 ---------- */
  function tangzhikeOfflineSaveCategory(body, editId) {
    const db = tangzhikeOffline.db;
    const name = String((body && body.name) || '').trim();
    if (!name) return tangzhikeFail(400, '分类名称不能为空');
    const same = db.categories.find((c) => c.name === name && c.id !== editId);
    if (same) return tangzhikeFail(400, '分类名称已存在');
    if (editId == null) {
      const cat = { id: tangzhikeMaxId(db.categories) + 1, name, icon: String(body.icon || 'icon-cate'), sort: Number(body.sort) || 0 };
      db.categories.push(cat);
      tangzhikeOffline.persist();
      return tangzhikeOk({ id: cat.id }, '新增成功');
    }
    const target = db.categories.find((c) => c.id === editId);
    if (!target) return tangzhikeFail(404, '分类不存在');
    Object.assign(target, { name, icon: String(body.icon || 'icon-cate'), sort: Number(body.sort) || 0 });
    tangzhikeOffline.persist();
    return tangzhikeOk(null, '修改成功');
  }

  /* ---------- 后台用户保存 ---------- */
  function tangzhikeOfflineSaveUser(body, editId) {
    const db = tangzhikeOffline.db;
    const { username = '', password = '', nickname = '', phone = '', role = 'user' } = body || {};
    const current = tangzhikeOfflineCurrentUser();
    if (editId == null) {
      if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) return tangzhikeFail(400, '用户名格式不正确');
      if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(400, '密码需 6-20 位且包含字母和数字');
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(400, '手机号格式不正确');
      if (tangzhikeOffline.accounts.some((a) => a.username === username) || db.users.some((u) => u.username === username)) return tangzhikeFail(400, '用户名已存在');
      const id = Math.max(tangzhikeMaxId(db.users), tangzhikeMaxId(tangzhikeOffline.accounts)) + 1;
      db.users.push({ id, username, nickname: nickname || username, phone, role: role === 'admin' ? 'admin' : 'user', created_at: tangzhikeNowStr(), review_count: 0, _password: password });
      tangzhikeOffline.persist();
      return tangzhikeOk({ id }, '新增成功');
    }
    const target = db.users.find((u) => u.id === editId);
    if (!target) return tangzhikeFail(404, '用户不存在');
    if (phone && !/^1[3-9]\d{9}$/.test(phone)) return tangzhikeFail(400, '手机号格式不正确');
    if (target.role === 'admin' && role !== 'admin') {
      const adminCount = db.users.filter((u) => u.role === 'admin').length + tangzhikeOffline.accounts.filter((a) => a.role === 'admin' && !db.users.some((u) => u.id === a.id)).length;
      if (adminCount <= 1) return tangzhikeFail(400, '至少保留一名管理员');
    }
    Object.assign(target, { nickname: nickname || target.nickname, phone, role: role === 'admin' ? 'admin' : 'user' });
    if (password) {
      if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) return tangzhikeFail(400, '密码需 6-20 位且包含字母和数字');
      if ('_password' in target) target._password = password;
    }
    if (current && current.id === editId) {
      const saved = tangzhikeGetUser();
      if (saved) {
        saved.nickname = target.nickname;
        saved.phone = target.phone;
        saved.role = target.role;
        localStorage.setItem(TANGZHIKE_USER_KEY, JSON.stringify(saved));
      }
    }
    tangzhikeOffline.persist();
    return tangzhikeOk(null, '修改成功');
  }

  /* ---------- 后台评价保存 ---------- */
  function tangzhikeOfflineSaveReview(body, editId) {
    const db = tangzhikeOffline.db;
    const content = String((body && body.content) || '').trim();
    if (content.length < 2) return tangzhikeFail(400, '评价内容至少 2 个字');
    const rating = Math.min(5, Math.max(1, Number(body && body.rating) || 5));
    if (editId == null) {
      const shopId = Number(body && body.shop_id);
      const userId = Number(body && body.user_id);
      const shop = db.shops.find((s) => s.id === shopId);
      if (!shop) return tangzhikeFail(400, '店铺不存在');
      const user = db.users.find((u) => u.id === userId) || tangzhikeOffline.accounts.find((a) => a.id === userId);
      if (!user) return tangzhikeFail(400, '用户不存在');
      db.reviews.push({
        id: tangzhikeMaxId(db.reviews) + 1, shop_id: shopId, user_id: userId, rating, content,
        created_at: tangzhikeNowStr(), shop_name: shop.name, nickname: user.nickname, username: user.username
      });
      tangzhikeOffline.persist();
      return tangzhikeOk({ id: tangzhikeMaxId(db.reviews) }, '新增成功');
    }
    const target = db.reviews.find((r) => r.id === editId);
    if (!target) return tangzhikeFail(404, '评价不存在');
    Object.assign(target, { rating, content });
    tangzhikeOffline.persist();
    return tangzhikeOk(null, '修改成功');
  }

  /* ============================================================
   * 统一响应后处理（在线 / 离线共用）
   * ============================================================ */
  function tangzhikeApplyResponse(payload, options) {
    const { auth = false, quiet = false } = options;
    if (payload.code === 401) {
      tangzhikeClearAuth();
      if (!quiet && window.tangzhikeToast) tangzhikeToast(payload.message || '请先登录', 'err');
      if (!quiet) setTimeout(tangzhikeToLogin, 500);
      const error = new Error(payload.message || '未登录');
      error.code = 401;
      throw error;
    }
    if (payload.code !== 0 && !quiet) {
      if (window.tangzhikeToast) tangzhikeToast(payload.message || '请求失败', 'err');
    }
    if (auth && payload.code !== 0) {
      const error = new Error(payload.message || '请求失败');
      error.code = payload.code;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  /* ============================================================
   * 统一请求入口：先探测，在线走 fetch，离线走本地模拟
   * ============================================================ */
  async function tangzhikeRequest(path, options = {}) {
    const { method = 'GET', body, auth = false, quiet = false } = options;

    // 状态未知（首次访问）：GET 与探测竞速——300ms 内探测到在线则走在线（保证本地全栈取最新数据），
    // 否则先走离线数据渲染（静态托管不阻塞首屏）；写操作必须等探测确定，防止写错端。
    if (tangzhikeOnlineState === null) {
      if (method === 'GET') {
        const result = await Promise.race([
          tangzhikeProbeAPI(),
          new Promise((resolve) => setTimeout(() => resolve('__timeout__'), 300))
        ]);
        if (result !== true) {
          return tangzhikeRunOffline(method, path, body, { auth, quiet });
        }
        // result === true，落到下方在线分支
      } else {
        await tangzhikeProbeAPI();
      }
    }

    if (tangzhikeOnlineState === true) {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const token = tangzhikeGetToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      let response;
      try {
        response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      } catch (error) {
        if (!quiet && window.tangzhikeToast) tangzhikeToast('网络连接失败，请确认服务已启动', 'err');
        throw error;
      }
      let payload;
      try {
        payload = await response.json();
      } catch {
        payload = { code: response.status, message: '服务返回格式异常', data: null };
      }
      return tangzhikeApplyResponse(payload, { auth, quiet });
    }

    return tangzhikeRunOffline(method, path, body, { auth, quiet });
  }

  async function tangzhikeRunOffline(method, path, body, opts) {
    const { auth = false, quiet = false } = opts;
    let payload;
    try {
      payload = await tangzhikeOfflineHandle(method, path, body);
    } catch (error) {
      if (error && typeof error.code === 'number') {
        payload = { code: error.code, message: error.message, data: null };
      } else {
        payload = { code: 500, message: (error && error.message) || '离线数据异常', data: null };
      }
    }
    return tangzhikeApplyResponse(payload, { auth, quiet });
  }

  /* ============================================================
   * 暴露公共 API
   * ============================================================ */
  window.tangzhikeApi = {
    token: tangzhikeGetToken,
    user: tangzhikeGetUser,
    saveAuth: tangzhikeSaveAuth,
    clearAuth: tangzhikeClearAuth,
    toLogin: tangzhikeToLogin,
    request: tangzhikeRequest,
    get: (path, options = {}) => tangzhikeRequest(path, { ...options, method: 'GET' }),
    post: (path, body, options = {}) => tangzhikeRequest(path, { ...options, method: 'POST', body }),
    put: (path, body, options = {}) => tangzhikeRequest(path, { ...options, method: 'PUT', body }),
    del: (path, options = {}) => tangzhikeRequest(path, { ...options, method: 'DELETE' }),
    isLogin: () => Boolean(tangzhikeGetToken()),
    isOnline: () => tangzhikeOnlineState === true,
    ensureProbe: tangzhikeProbeAPI,
    resetOffline: () => tangzhikeOffline.reset()
  };
})();
