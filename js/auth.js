/**
 * 味见校园 · 登录 / 注册脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：图形验证码、表单校验、密码强度、登录态保存与跳转
 */
(function zhangAuthModule() {
  'use strict';

  const page = document.body.dataset.page;
  let captchaId = '';

  document.addEventListener('DOMContentLoaded', () => {
    zhangRefreshCaptcha();
    const captchaBtn = document.getElementById('zhang-captcha-btn');
    if (captchaBtn) captchaBtn.addEventListener('click', zhangRefreshCaptcha);

    if (page === 'login') zhangBindLogin();
    if (page === 'register') zhangBindRegister();
  });

  async function zhangRefreshCaptcha() {
    const image = document.querySelector('#zhang-captcha-btn img');
    if (!image) return;
    try {
      const res = await zhangApi.get('/api/captcha', { quiet: true });
      captchaId = res.data.id;
      image.src = res.data.image;
    } catch {
      image.alt = '验证码加载失败，点击重试';
    }
  }

  function zhangSetError(field, message) {
    const input = document.getElementById(field);
    const error = document.getElementById(`${field}-error`);
    if (input) input.classList.toggle('zhang-input--error', Boolean(message));
    if (error) error.textContent = message || '';
  }

  function zhangClearFormErrors(ids) {
    ids.forEach((id) => zhangSetError(id, ''));
    const global = document.getElementById('zhang-login-error') || document.getElementById('zhang-register-error');
    if (global) global.textContent = '';
  }

  function zhangSafeRedirect() {
    const target = zhangQuery('redirect');
    if (target && /^[a-z0-9-]+\.html(\?[a-z0-9=&%_.-]*)?$/i.test(target)) return target;
    return 'index.html';
  }

  function zhangAfterAuth(res) {
    zhangApi.saveAuth(res.data.token, res.data.user);
    zhangToast('登录成功，正在返回…', 'ok');
    setTimeout(() => {
      location.href = zhangSafeRedirect();
    }, 520);
  }

  // ---------------- 登录 ----------------
  function zhangBindLogin() {
    const registerLink = document.getElementById('zhang-register-link');
    if (registerLink) {
      const redirect = zhangQuery('redirect');
      registerLink.href = `register.html${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;
    }

    const form = document.getElementById('zhang-login-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const username = document.getElementById('zhang-username').value.trim();
      const password = document.getElementById('zhang-password').value;
      const captcha = document.getElementById('zhang-captcha').value.trim();
      zhangClearFormErrors(['zhang-username', 'zhang-password', 'zhang-captcha']);

      let valid = true;
      if (!username) {
        zhangSetError('zhang-username', '请输入用户名');
        valid = false;
      }
      if (password.length < 6) {
        zhangSetError('zhang-password', '密码至少 6 位');
        valid = false;
      }
      if (captcha.length !== 4) {
        zhangSetError('zhang-captcha', '请输入 4 位验证码');
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('zhang-login-submit');
      zhangButtonLoading(button, true);
      try {
        const res = await zhangApi.post('/api/user/login', { username, password, captchaId, captcha }, { quiet: true });
        if (res.code !== 0) {
          document.getElementById('zhang-login-error').textContent = res.message;
          zhangRefreshCaptcha();
          document.getElementById('zhang-captcha').value = '';
          return;
        }
        zhangAfterAuth(res);
      } catch {
        document.getElementById('zhang-login-error').textContent = '登录失败，请稍后重试';
        zhangRefreshCaptcha();
      } finally {
        zhangButtonLoading(button, false);
      }
    });

    ['zhang-username', 'zhang-password', 'zhang-captcha'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => zhangSetError(id, ''));
    });
  }

  // ---------------- 注册 ----------------
  function zhangBindRegister() {
    const password = document.getElementById('zhang-password');
    const strength = document.getElementById('zhang-strength-text');
    password.addEventListener('input', () => {
      const value = password.value;
      if (!value) {
        strength.textContent = '密码强度：未输入';
        strength.style.color = 'var(--zhang-muted)';
        return;
      }
      let score = 0;
      if (value.length >= 8) score += 1;
      if (/[A-Za-z]/.test(value) && /\d/.test(value)) score += 1;
      if (/[^A-Za-z0-9]/.test(value) && value.length >= 10) score += 1;
      const labels = ['较弱', '一般', '较强', '很强'];
      const colors = ['#d64545', '#c98a12', '#2f6b4f', '#2f6b4f'];
      strength.textContent = `密码强度：${labels[score]}`;
      strength.style.color = colors[score];
    });

    const form = document.getElementById('zhang-register-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const username = document.getElementById('zhang-username').value.trim();
      const nickname = document.getElementById('zhang-nickname').value.trim();
      const phone = document.getElementById('zhang-phone').value.trim();
      const passwordValue = password.value;
      const password2 = document.getElementById('zhang-password2').value;
      const captcha = document.getElementById('zhang-captcha').value.trim();
      zhangClearFormErrors(['zhang-username', 'zhang-nickname', 'zhang-phone', 'zhang-password', 'zhang-password2', 'zhang-captcha']);

      let valid = true;
      if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) {
        zhangSetError('zhang-username', '用户名需字母开头，4-16 位字母、数字或下划线');
        valid = false;
      }
      if (nickname && nickname.length > 12) {
        zhangSetError('zhang-nickname', '昵称最多 12 个字');
        valid = false;
      }
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
        zhangSetError('zhang-phone', '请输入正确的 11 位手机号');
        valid = false;
      }
      if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(passwordValue)) {
        zhangSetError('zhang-password', '密码需 6-20 位，且同时包含字母和数字');
        valid = false;
      }
      if (password2 !== passwordValue) {
        zhangSetError('zhang-password2', '两次输入的密码不一致');
        valid = false;
      }
      if (captcha.length !== 4) {
        zhangSetError('zhang-captcha', '请输入 4 位验证码');
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('zhang-register-submit');
      zhangButtonLoading(button, true);
      try {
        const res = await zhangApi.post(
          '/api/user/register',
          { username, password: passwordValue, nickname, phone, captchaId, captcha },
          { quiet: true }
        );
        if (res.code !== 0) {
          document.getElementById('zhang-register-error').textContent = res.message;
          zhangRefreshCaptcha();
          document.getElementById('zhang-captcha').value = '';
          return;
        }
        zhangToast('注册成功，正在进入…', 'ok');
        setTimeout(() => {
          zhangApi.saveAuth(res.data.token, res.data.user);
          location.href = zhangSafeRedirect();
        }, 520);
      } catch {
        document.getElementById('zhang-register-error').textContent = '注册失败，请稍后重试';
        zhangRefreshCaptcha();
      } finally {
        zhangButtonLoading(button, false);
      }
    });

    ['zhang-username', 'zhang-nickname', 'zhang-phone', 'zhang-password', 'zhang-password2', 'zhang-captcha'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => zhangSetError(id, ''));
    });
  }
})();
