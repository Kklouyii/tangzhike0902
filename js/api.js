/**
 * 味见校园 · 接口请求封装
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 */
(function zhangApiModule() {
  'use strict';

  const ZHANG_TOKEN_KEY = 'zhang_token';
  const ZHANG_USER_KEY = 'zhang_user';

  function zhangGetToken() {
    return localStorage.getItem(ZHANG_TOKEN_KEY) || '';
  }

  function zhangGetUser() {
    try {
      return JSON.parse(localStorage.getItem(ZHANG_USER_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function zhangSaveAuth(token, user) {
    localStorage.setItem(ZHANG_TOKEN_KEY, token);
    localStorage.setItem(ZHANG_USER_KEY, JSON.stringify(user));
  }

  function zhangClearAuth() {
    localStorage.removeItem(ZHANG_TOKEN_KEY);
    localStorage.removeItem(ZHANG_USER_KEY);
  }

  function zhangToLogin() {
    if (location.pathname.endsWith('login.html') || location.pathname.endsWith('register.html')) return;
    const redirect = encodeURIComponent(location.pathname.split('/').pop() + location.search);
    location.href = `login.html?redirect=${redirect}`;
  }

  async function zhangRequest(path, options = {}) {
    const { method = 'GET', body, auth = false, quiet = false } = options;
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = zhangGetToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch (error) {
      if (!quiet && window.zhangToast) zhangToast('网络连接失败，请确认服务已启动', 'err');
      throw error;
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      payload = { code: response.status, message: '服务返回格式异常', data: null };
    }

    if (payload.code === 401) {
      zhangClearAuth();
      if (!quiet && window.zhangToast) zhangToast(payload.message || '请先登录', 'err');
      if (!quiet) setTimeout(zhangToLogin, 500);
      const error = new Error(payload.message || '未登录');
      error.code = 401;
      throw error;
    }

    if (payload.code !== 0 && !quiet) {
      if (window.zhangToast) zhangToast(payload.message || '请求失败', 'err');
    }

    if (auth && payload.code !== 0) {
      const error = new Error(payload.message || '请求失败');
      error.code = payload.code;
      error.payload = payload;
      throw error;
    }

    return payload;
  }

  window.zhangApi = {
    token: zhangGetToken,
    user: zhangGetUser,
    saveAuth: zhangSaveAuth,
    clearAuth: zhangClearAuth,
    toLogin: zhangToLogin,
    request: zhangRequest,
    get: (path, options = {}) => zhangRequest(path, { ...options, method: 'GET' }),
    post: (path, body, options = {}) => zhangRequest(path, { ...options, method: 'POST', body }),
    put: (path, body, options = {}) => zhangRequest(path, { ...options, method: 'PUT', body }),
    del: (path, options = {}) => zhangRequest(path, { ...options, method: 'DELETE' }),
    isLogin: () => Boolean(zhangGetToken())
  };
})();
