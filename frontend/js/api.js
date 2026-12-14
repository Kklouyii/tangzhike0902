/**
 * 味见校园 · 接口请求封装
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 */
(function tangzhikeApiModule() {
  'use strict';

  const TANGZHIKE_TOKEN_KEY = 'tangzhike_token';
  const TANGZHIKE_USER_KEY = 'tangzhike_user';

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

  async function tangzhikeRequest(path, options = {}) {
    const { method = 'GET', body, auth = false, quiet = false } = options;
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = tangzhikeGetToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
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
    isLogin: () => Boolean(tangzhikeGetToken())
  };
})();
