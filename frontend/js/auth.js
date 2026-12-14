/**
 * 味见校园 · 登录 / 注册脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：图形验证码、表单校验、密码强度、登录态保存与跳转
 */
(function tangzhikeAuthModule() {
  'use strict';

  const page = document.body.dataset.page;
  let captchaId = '';

  document.addEventListener('DOMContentLoaded', () => {
    tangzhikeRefreshCaptcha();
    const captchaBtn = document.getElementById('tangzhike-captcha-btn');
    if (captchaBtn) captchaBtn.addEventListener('click', tangzhikeRefreshCaptcha);

    if (page === 'login') tangzhikeBindLogin();
    if (page === 'register') tangzhikeBindRegister();
  });

  async function tangzhikeRefreshCaptcha() {
    const image = document.querySelector('#tangzhike-captcha-btn img');
    if (!image) return;
    try {
      const res = await tangzhikeApi.get('/api/captcha', { quiet: true });
      captchaId = res.data.id;
      image.src = res.data.image;
      if (res.data.offline) {
        const input = document.getElementById('tangzhike-captcha');
        if (input) {
          input.value = res.data.demoCode || '8888';
          input.setAttribute('readonly', 'readonly');
        }
        if (window.tangzhikeToast) tangzhikeToast('离线演示模式，验证码已自动填充', 'ok');
      }
    } catch {
      image.alt = '验证码加载失败，点击重试';
    }
  }

  function tangzhikeSetError(field, message) {
    const input = document.getElementById(field);
    const error = document.getElementById(`${field}-error`);
    if (input) input.classList.toggle('tangzhike-input--error', Boolean(message));
    if (error) error.textContent = message || '';
  }

  function tangzhikeClearFormErrors(ids) {
    ids.forEach((id) => tangzhikeSetError(id, ''));
    const global = document.getElementById('tangzhike-login-error') || document.getElementById('tangzhike-register-error');
    if (global) global.textContent = '';
  }

  function tangzhikeSafeRedirect() {
    const target = tangzhikeQuery('redirect');
    if (target && /^[a-z0-9-]+\.html(\?[a-z0-9=&%_.-]*)?$/i.test(target)) return target;
    return 'index.html';
  }

  function tangzhikeAfterAuth(res) {
    tangzhikeApi.saveAuth(res.data.token, res.data.user);
    tangzhikeToast('登录成功，正在返回…', 'ok');
    setTimeout(() => {
      location.href = tangzhikeSafeRedirect();
    }, 520);
  }

  // ---------------- 登录 ----------------
  function tangzhikeBindLogin() {
    const registerLink = document.getElementById('tangzhike-register-link');
    if (registerLink) {
      const redirect = tangzhikeQuery('redirect');
      registerLink.href = `register.html${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;
    }

    const form = document.getElementById('tangzhike-login-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const username = document.getElementById('tangzhike-username').value.trim();
      const password = document.getElementById('tangzhike-password').value;
      const captcha = document.getElementById('tangzhike-captcha').value.trim();
      tangzhikeClearFormErrors(['tangzhike-username', 'tangzhike-password', 'tangzhike-captcha']);

      let valid = true;
      if (!username) {
        tangzhikeSetError('tangzhike-username', '请输入用户名');
        valid = false;
      }
      if (password.length < 6) {
        tangzhikeSetError('tangzhike-password', '密码至少 6 位');
        valid = false;
      }
      if (captcha.length !== 4) {
        tangzhikeSetError('tangzhike-captcha', '请输入 4 位验证码');
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('tangzhike-login-submit');
      tangzhikeButtonLoading(button, true);
      try {
        const res = await tangzhikeApi.post('/api/user/login', { username, password, captchaId, captcha }, { quiet: true });
        if (res.code !== 0) {
          document.getElementById('tangzhike-login-error').textContent = res.message;
          tangzhikeRefreshCaptcha();
          document.getElementById('tangzhike-captcha').value = '';
          return;
        }
        tangzhikeAfterAuth(res);
      } catch {
        document.getElementById('tangzhike-login-error').textContent = '登录失败，请稍后重试';
        tangzhikeRefreshCaptcha();
      } finally {
        tangzhikeButtonLoading(button, false);
      }
    });

    ['tangzhike-username', 'tangzhike-password', 'tangzhike-captcha'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => tangzhikeSetError(id, ''));
    });
  }

  // ---------------- 注册 ----------------
  function tangzhikeBindRegister() {
    const password = document.getElementById('tangzhike-password');
    const strength = document.getElementById('tangzhike-strength-text');
    password.addEventListener('input', () => {
      const value = password.value;
      if (!value) {
        strength.textContent = '密码强度：未输入';
        strength.style.color = 'var(--tangzhike-muted)';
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

    const form = document.getElementById('tangzhike-register-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const username = document.getElementById('tangzhike-username').value.trim();
      const nickname = document.getElementById('tangzhike-nickname').value.trim();
      const phone = document.getElementById('tangzhike-phone').value.trim();
      const passwordValue = password.value;
      const password2 = document.getElementById('tangzhike-password2').value;
      const captcha = document.getElementById('tangzhike-captcha').value.trim();
      tangzhikeClearFormErrors(['tangzhike-username', 'tangzhike-nickname', 'tangzhike-phone', 'tangzhike-password', 'tangzhike-password2', 'tangzhike-captcha']);

      let valid = true;
      if (!/^[a-zA-Z][a-zA-Z0-9_]{3,15}$/.test(username)) {
        tangzhikeSetError('tangzhike-username', '用户名需字母开头，4-16 位字母、数字或下划线');
        valid = false;
      }
      if (nickname && nickname.length > 12) {
        tangzhikeSetError('tangzhike-nickname', '昵称最多 12 个字');
        valid = false;
      }
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
        tangzhikeSetError('tangzhike-phone', '请输入正确的 11 位手机号');
        valid = false;
      }
      if (!/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(passwordValue)) {
        tangzhikeSetError('tangzhike-password', '密码需 6-20 位，且同时包含字母和数字');
        valid = false;
      }
      if (password2 !== passwordValue) {
        tangzhikeSetError('tangzhike-password2', '两次输入的密码不一致');
        valid = false;
      }
      if (captcha.length !== 4) {
        tangzhikeSetError('tangzhike-captcha', '请输入 4 位验证码');
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('tangzhike-register-submit');
      tangzhikeButtonLoading(button, true);
      try {
        const res = await tangzhikeApi.post(
          '/api/user/register',
          { username, password: passwordValue, nickname, phone, captchaId, captcha },
          { quiet: true }
        );
        if (res.code !== 0) {
          document.getElementById('tangzhike-register-error').textContent = res.message;
          tangzhikeRefreshCaptcha();
          document.getElementById('tangzhike-captcha').value = '';
          return;
        }
        tangzhikeToast('注册成功，正在进入…', 'ok');
        setTimeout(() => {
          tangzhikeApi.saveAuth(res.data.token, res.data.user);
          location.href = tangzhikeSafeRedirect();
        }, 520);
      } catch {
        document.getElementById('tangzhike-register-error').textContent = '注册失败，请稍后重试';
        tangzhikeRefreshCaptcha();
      } finally {
        tangzhikeButtonLoading(button, false);
      }
    });

    ['tangzhike-username', 'tangzhike-nickname', 'tangzhike-phone', 'tangzhike-password', 'tangzhike-password2', 'tangzhike-captcha'].forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener('input', () => tangzhikeSetError(id, ''));
    });
  }
})();
