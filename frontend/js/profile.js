/**
 * 味见校园 · 个人中心脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：登录态展示、资料编辑、本地收藏、退出登录
 */
(function tangzhikeProfileModule() {
  'use strict';

  let currentUser = null;

  document.addEventListener('DOMContentLoaded', () => {
    tangzhikeRenderMenu();
    if (tangzhikeApi.isLogin()) {
      tangzhikeRenderLocalUser();
      tangzhikeLoadProfile();
    } else {
      tangzhikeRenderGuest();
    }
    tangzhikeLoadFavorites();
    tangzhikeBindModal();
  });

  function tangzhikeRenderLocalUser() {
    const user = tangzhikeApi.user();
    if (!user) return;
    const avatar = document.getElementById('tangzhike-profile-avatar');
    avatar.textContent = String(user.nickname || user.username || '味').slice(0, 1);
    document.getElementById('tangzhike-profile-name').textContent = user.nickname || user.username;
    document.getElementById('tangzhike-profile-sub').textContent = `@${user.username}${user.phone ? ` · ${user.phone}` : ''}`;
    document.getElementById('tangzhike-profile-role').textContent = user.role === 'admin' ? '管理员' : '美食探索者';
  }

  function tangzhikeRenderGuest() {
    document.getElementById('tangzhike-profile-avatar').textContent = '客';
    document.getElementById('tangzhike-profile-name').textContent = '还没登录';
    document.getElementById('tangzhike-profile-sub').textContent = '登录后收藏好味，记录你的校园食光';
    document.getElementById('tangzhike-profile-role').textContent = '访客';
    document.getElementById('tangzhike-stat-fav').textContent = String(tangzhikeFavorites.count());
    document.getElementById('tangzhike-stat-review').textContent = '0';
    document.getElementById('tangzhike-stat-days').textContent = '—';
  }

  async function tangzhikeLoadProfile() {
    try {
      const res = await tangzhikeApi.get('/api/user/profile', { quiet: true });
      currentUser = res.data;
      const user = { ...res.data };
      tangzhikeApi.saveAuth(tangzhikeApi.token(), user);
      tangzhikeRenderLocalUser();
      document.getElementById('tangzhike-stat-review').textContent = String(res.data.reviewCount || 0);
      if (res.data.createdAt) {
        const start = new Date(String(res.data.createdAt).replace(' ', 'T'));
        const days = Math.max(1, Math.floor((Date.now() - start.getTime()) / 86400000) + 1);
        document.getElementById('tangzhike-stat-days').textContent = Number.isFinite(days) ? String(days) : '—';
      }
      tangzhikeRenderMenu();
    } catch {
      tangzhikeRenderGuest();
    }
  }

  function tangzhikeRenderMenu() {
    const box = document.getElementById('tangzhike-profile-menu');
    if (!tangzhikeApi.isLogin()) {
      box.innerHTML = `
        <div class="tangzhike-menu__group">
          <a class="tangzhike-menu__item" href="login.html?redirect=profile.html">
            <span class="tangzhike-menu__icon">${tangzhikeIcon('user', 'tangzhike-icon--sm')}</span>
            <span class="tangzhike-menu__label">登录账号<small>收藏与评价需要登录后同步</small></span>
            ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
          </a>
          <a class="tangzhike-menu__item" href="register.html?redirect=profile.html">
            <span class="tangzhike-menu__icon">${tangzhikeIcon('plus', 'tangzhike-icon--sm')}</span>
            <span class="tangzhike-menu__label">注册新账号<small>加入味见校园，一起记录好味</small></span>
            ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
          </a>
        </div>
        <div class="tangzhike-menu__group">
          <a class="tangzhike-menu__item" href="about.html">
            <span class="tangzhike-menu__icon">${tangzhikeIcon('sparkle', 'tangzhike-icon--sm')}</span>
            <span class="tangzhike-menu__label">关于味见<small>项目介绍与技术说明</small></span>
            ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
          </a>
        </div>`;
      return;
    }

    const isAdmin = (tangzhikeApi.user() || {}).role === 'admin' && tangzhikeApi.isOnline();
    box.innerHTML = `
      <div class="tangzhike-menu__group">
        <button type="button" class="tangzhike-menu__item" data-action="edit">
          <span class="tangzhike-menu__icon">${tangzhikeIcon('edit', 'tangzhike-icon--sm')}</span>
          <span class="tangzhike-menu__label">编辑资料<small>昵称、手机号与密码</small></span>
          ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
        </button>
        <a class="tangzhike-menu__item" href="#tangzhike-fav-section">
          <span class="tangzhike-menu__icon">${tangzhikeIcon('heart', 'tangzhike-icon--sm')}</span>
          <span class="tangzhike-menu__label">我的收藏<small>本地保存，换设备不同步</small></span>
          ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
        </a>
        <button type="button" class="tangzhike-menu__item" data-action="clear">
          <span class="tangzhike-menu__icon">${tangzhikeIcon('refresh', 'tangzhike-icon--sm')}</span>
          <span class="tangzhike-menu__label">清除搜索历史<small>只清理本地搜索记录</small></span>
          ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
        </button>
      </div>
      <div class="tangzhike-menu__group">
        <a class="tangzhike-menu__item" href="about.html">
          <span class="tangzhike-menu__icon">${tangzhikeIcon('sparkle', 'tangzhike-icon--sm')}</span>
          <span class="tangzhike-menu__label">关于味见<small>项目介绍与技术说明</small></span>
          ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
        </a>
        ${
          isAdmin
            ? `<a class="tangzhike-menu__item" href="admin.html">
                <span class="tangzhike-menu__icon">${tangzhikeIcon('chart', 'tangzhike-icon--sm')}</span>
                <span class="tangzhike-menu__label">后台管理<small>店铺、分类、用户与评价</small></span>
                ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
              </a>`
            : ''
        }
        <button type="button" class="tangzhike-menu__item tangzhike-menu__item--danger" data-action="logout">
          <span class="tangzhike-menu__icon">${tangzhikeIcon('logout', 'tangzhike-icon--sm')}</span>
          <span class="tangzhike-menu__label">退出登录<small>清除本地登录状态</small></span>
          ${tangzhikeIcon('arrow-right', 'tangzhike-menu__arrow')}
        </button>
      </div>`;

    box.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'edit') tangzhikeOpenModal();
        if (action === 'clear') {
          localStorage.removeItem('tangzhike_search_history');
          tangzhikeToast('搜索历史已清除', 'ok');
        }
        if (action === 'logout') {
          tangzhikeApi.clearAuth();
          tangzhikeToast('已退出登录', 'ok');
          setTimeout(() => location.reload(), 500);
        }
      });
    });
  }

  async function tangzhikeLoadFavorites() {
    const box = document.getElementById('tangzhike-fav-list');
    const ids = tangzhikeFavorites.ids();
    document.getElementById('tangzhike-stat-fav').textContent = String(ids.length);
    if (!ids.length) {
      box.innerHTML = `<div class="tangzhike-empty">
        ${tangzhikeIcon('heart', 'tangzhike-icon--lg')}
        <h3>还没有收藏</h3>
        <p>在店铺详情页点一下爱心，就会出现在这里</p>
        <a class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--sm" href="list.html" style="margin-top:12px">去发现好味</a>
      </div>`;
      return;
    }
    try {
      const res = await tangzhikeApi.get(`/api/favorites?ids=${ids.join(',')}`, { quiet: true });
      const list = res.data || [];
      if (!list.length) {
        box.innerHTML = tangzhikeEmptyHtml('收藏的店铺已下架', '去发现页看看新开的好店');
        return;
      }
      box.innerHTML = list.map((shop, index) => tangzhikeRowCardHtml(shop, index)).join('');
    } catch {
      box.innerHTML = tangzhikeEmptyHtml('收藏加载失败', '请稍后重试');
    }
  }

  // ---------------- 编辑资料 ----------------
  function tangzhikeBindModal() {
    const modal = document.getElementById('tangzhike-profile-modal');
    const close = () => modal.classList.remove('tangzhike-modal--open');
    document.getElementById('tangzhike-profile-modal-close').addEventListener('click', close);
    document.getElementById('tangzhike-profile-modal-cancel').addEventListener('click', close);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });

    const form = document.getElementById('tangzhike-profile-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!tangzhikeApi.isLogin()) return;
      const nickname = document.getElementById('tangzhike-edit-nickname').value.trim();
      const phone = document.getElementById('tangzhike-edit-phone').value.trim();
      const password = document.getElementById('tangzhike-edit-password').value;
      const globalError = document.getElementById('tangzhike-edit-global-error');
      globalError.textContent = '';
      let valid = true;

      if (nickname && nickname.length > 12) {
        document.getElementById('tangzhike-edit-nickname-error').textContent = '昵称最多 12 个字';
        valid = false;
      }
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
        document.getElementById('tangzhike-edit-phone-error').textContent = '手机号格式不正确';
        valid = false;
      }
      if (password && !/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) {
        document.getElementById('tangzhike-edit-password-error').textContent = '新密码需 6-20 位且包含字母和数字';
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('tangzhike-profile-save');
      tangzhikeButtonLoading(button, true);
      try {
        const res = await tangzhikeApi.put('/api/user/profile', { nickname, phone, password }, { quiet: true });
        if (res.code !== 0) {
          globalError.textContent = res.message;
          return;
        }
        const user = { ...res.data, reviewCount: currentUser?.reviewCount || 0 };
        tangzhikeApi.saveAuth(tangzhikeApi.token(), user);
        currentUser = user;
        tangzhikeRenderLocalUser();
        tangzhikeToast('资料已更新', 'ok');
        document.getElementById('tangzhike-edit-password').value = '';
        close();
      } catch {
        globalError.textContent = '保存失败，请稍后重试';
      } finally {
        tangzhikeButtonLoading(button, false);
      }
    });

    ['tangzhike-edit-nickname', 'tangzhike-edit-phone', 'tangzhike-edit-password'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        document.getElementById(`${id}-error`).textContent = '';
        input.classList.remove('tangzhike-input--error');
      });
    });
  }

  function tangzhikeOpenModal() {
    if (!tangzhikeApi.isLogin()) return;
    const user = currentUser || tangzhikeApi.user() || {};
    document.getElementById('tangzhike-edit-nickname').value = user.nickname || '';
    document.getElementById('tangzhike-edit-phone').value = user.phone || '';
    document.getElementById('tangzhike-edit-password').value = '';
    document.getElementById('tangzhike-edit-global-error').textContent = '';
    document.getElementById('tangzhike-profile-modal').classList.add('tangzhike-modal--open');
  }
})();
