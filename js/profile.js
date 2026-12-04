/**
 * 味见校园 · 个人中心脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：登录态展示、资料编辑、本地收藏、退出登录
 */
(function zhangProfileModule() {
  'use strict';

  let currentUser = null;

  document.addEventListener('DOMContentLoaded', () => {
    zhangRenderMenu();
    if (zhangApi.isLogin()) {
      zhangRenderLocalUser();
      zhangLoadProfile();
    } else {
      zhangRenderGuest();
    }
    zhangLoadFavorites();
    zhangBindModal();
  });

  function zhangRenderLocalUser() {
    const user = zhangApi.user();
    if (!user) return;
    const avatar = document.getElementById('zhang-profile-avatar');
    avatar.textContent = String(user.nickname || user.username || '味').slice(0, 1);
    document.getElementById('zhang-profile-name').textContent = user.nickname || user.username;
    document.getElementById('zhang-profile-sub').textContent = `@${user.username}${user.phone ? ` · ${user.phone}` : ''}`;
    document.getElementById('zhang-profile-role').textContent = user.role === 'admin' ? '管理员' : '美食探索者';
  }

  function zhangRenderGuest() {
    document.getElementById('zhang-profile-avatar').textContent = '客';
    document.getElementById('zhang-profile-name').textContent = '还没登录';
    document.getElementById('zhang-profile-sub').textContent = '登录后收藏好味，记录你的校园食光';
    document.getElementById('zhang-profile-role').textContent = '访客';
    document.getElementById('zhang-stat-fav').textContent = String(zhangFavorites.count());
    document.getElementById('zhang-stat-review').textContent = '0';
    document.getElementById('zhang-stat-days').textContent = '—';
  }

  async function zhangLoadProfile() {
    try {
      const res = await zhangApi.get('/api/user/profile', { quiet: true });
      currentUser = res.data;
      const user = { ...res.data };
      zhangApi.saveAuth(zhangApi.token(), user);
      zhangRenderLocalUser();
      document.getElementById('zhang-stat-review').textContent = String(res.data.reviewCount || 0);
      if (res.data.createdAt) {
        const start = new Date(String(res.data.createdAt).replace(' ', 'T'));
        const days = Math.max(1, Math.floor((Date.now() - start.getTime()) / 86400000) + 1);
        document.getElementById('zhang-stat-days').textContent = Number.isFinite(days) ? String(days) : '—';
      }
      zhangRenderMenu();
    } catch {
      zhangRenderGuest();
    }
  }

  function zhangRenderMenu() {
    const box = document.getElementById('zhang-profile-menu');
    if (!zhangApi.isLogin()) {
      box.innerHTML = `
        <div class="zhang-menu__group">
          <a class="zhang-menu__item" href="login.html?redirect=profile.html">
            <span class="zhang-menu__icon">${zhangIcon('user', 'zhang-icon--sm')}</span>
            <span class="zhang-menu__label">登录账号<small>收藏与评价需要登录后同步</small></span>
            ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
          </a>
          <a class="zhang-menu__item" href="register.html?redirect=profile.html">
            <span class="zhang-menu__icon">${zhangIcon('plus', 'zhang-icon--sm')}</span>
            <span class="zhang-menu__label">注册新账号<small>加入味见校园，一起记录好味</small></span>
            ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
          </a>
        </div>
        <div class="zhang-menu__group">
          <a class="zhang-menu__item" href="about.html">
            <span class="zhang-menu__icon">${zhangIcon('sparkle', 'zhang-icon--sm')}</span>
            <span class="zhang-menu__label">关于味见<small>项目介绍与技术说明</small></span>
            ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
          </a>
        </div>`;
      return;
    }

    const isAdmin = (zhangApi.user() || {}).role === 'admin';
    box.innerHTML = `
      <div class="zhang-menu__group">
        <button type="button" class="zhang-menu__item" data-action="edit">
          <span class="zhang-menu__icon">${zhangIcon('edit', 'zhang-icon--sm')}</span>
          <span class="zhang-menu__label">编辑资料<small>昵称、手机号与密码</small></span>
          ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
        </button>
        <a class="zhang-menu__item" href="#zhang-fav-section">
          <span class="zhang-menu__icon">${zhangIcon('heart', 'zhang-icon--sm')}</span>
          <span class="zhang-menu__label">我的收藏<small>本地保存，换设备不同步</small></span>
          ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
        </a>
        <button type="button" class="zhang-menu__item" data-action="clear">
          <span class="zhang-menu__icon">${zhangIcon('refresh', 'zhang-icon--sm')}</span>
          <span class="zhang-menu__label">清除搜索历史<small>只清理本地搜索记录</small></span>
          ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
        </button>
      </div>
      <div class="zhang-menu__group">
        <a class="zhang-menu__item" href="about.html">
          <span class="zhang-menu__icon">${zhangIcon('sparkle', 'zhang-icon--sm')}</span>
          <span class="zhang-menu__label">关于味见<small>项目介绍与技术说明</small></span>
          ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
        </a>
        ${
          isAdmin
            ? `<a class="zhang-menu__item" href="admin.html">
                <span class="zhang-menu__icon">${zhangIcon('chart', 'zhang-icon--sm')}</span>
                <span class="zhang-menu__label">后台管理<small>店铺、分类、用户与评价</small></span>
                ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
              </a>`
            : ''
        }
        <button type="button" class="zhang-menu__item zhang-menu__item--danger" data-action="logout">
          <span class="zhang-menu__icon">${zhangIcon('logout', 'zhang-icon--sm')}</span>
          <span class="zhang-menu__label">退出登录<small>清除本地登录状态</small></span>
          ${zhangIcon('arrow-right', 'zhang-menu__arrow')}
        </button>
      </div>`;

    box.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'edit') zhangOpenModal();
        if (action === 'clear') {
          localStorage.removeItem('zhang_search_history');
          zhangToast('搜索历史已清除', 'ok');
        }
        if (action === 'logout') {
          zhangApi.clearAuth();
          zhangToast('已退出登录', 'ok');
          setTimeout(() => location.reload(), 500);
        }
      });
    });
  }

  async function zhangLoadFavorites() {
    const box = document.getElementById('zhang-fav-list');
    const ids = zhangFavorites.ids();
    document.getElementById('zhang-stat-fav').textContent = String(ids.length);
    if (!ids.length) {
      box.innerHTML = `<div class="zhang-empty">
        ${zhangIcon('heart', 'zhang-icon--lg')}
        <h3>还没有收藏</h3>
        <p>在店铺详情页点一下爱心，就会出现在这里</p>
        <a class="zhang-btn zhang-btn--ghost zhang-btn--sm" href="list.html" style="margin-top:12px">去发现好味</a>
      </div>`;
      return;
    }
    try {
      const res = await zhangApi.get(`/api/favorites?ids=${ids.join(',')}`, { quiet: true });
      const list = res.data || [];
      if (!list.length) {
        box.innerHTML = zhangEmptyHtml('收藏的店铺已下架', '去发现页看看新开的好店');
        return;
      }
      box.innerHTML = list.map((shop, index) => zhangRowCardHtml(shop, index)).join('');
    } catch {
      box.innerHTML = zhangEmptyHtml('收藏加载失败', '请稍后重试');
    }
  }

  // ---------------- 编辑资料 ----------------
  function zhangBindModal() {
    const modal = document.getElementById('zhang-profile-modal');
    const close = () => modal.classList.remove('zhang-modal--open');
    document.getElementById('zhang-profile-modal-close').addEventListener('click', close);
    document.getElementById('zhang-profile-modal-cancel').addEventListener('click', close);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });

    const form = document.getElementById('zhang-profile-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!zhangApi.isLogin()) return;
      const nickname = document.getElementById('zhang-edit-nickname').value.trim();
      const phone = document.getElementById('zhang-edit-phone').value.trim();
      const password = document.getElementById('zhang-edit-password').value;
      const globalError = document.getElementById('zhang-edit-global-error');
      globalError.textContent = '';
      let valid = true;

      if (nickname && nickname.length > 12) {
        document.getElementById('zhang-edit-nickname-error').textContent = '昵称最多 12 个字';
        valid = false;
      }
      if (phone && !/^1[3-9]\d{9}$/.test(phone)) {
        document.getElementById('zhang-edit-phone-error').textContent = '手机号格式不正确';
        valid = false;
      }
      if (password && !/^(?=.*[A-Za-z])(?=.*\d).{6,20}$/.test(password)) {
        document.getElementById('zhang-edit-password-error').textContent = '新密码需 6-20 位且包含字母和数字';
        valid = false;
      }
      if (!valid) return;

      const button = document.getElementById('zhang-profile-save');
      zhangButtonLoading(button, true);
      try {
        const res = await zhangApi.put('/api/user/profile', { nickname, phone, password }, { quiet: true });
        if (res.code !== 0) {
          globalError.textContent = res.message;
          return;
        }
        const user = { ...res.data, reviewCount: currentUser?.reviewCount || 0 };
        zhangApi.saveAuth(zhangApi.token(), user);
        currentUser = user;
        zhangRenderLocalUser();
        zhangToast('资料已更新', 'ok');
        document.getElementById('zhang-edit-password').value = '';
        close();
      } catch {
        globalError.textContent = '保存失败，请稍后重试';
      } finally {
        zhangButtonLoading(button, false);
      }
    });

    ['zhang-edit-nickname', 'zhang-edit-phone', 'zhang-edit-password'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        document.getElementById(`${id}-error`).textContent = '';
        input.classList.remove('zhang-input--error');
      });
    });
  }

  function zhangOpenModal() {
    if (!zhangApi.isLogin()) return;
    const user = currentUser || zhangApi.user() || {};
    document.getElementById('zhang-edit-nickname').value = user.nickname || '';
    document.getElementById('zhang-edit-phone').value = user.phone || '';
    document.getElementById('zhang-edit-password').value = '';
    document.getElementById('zhang-edit-global-error').textContent = '';
    document.getElementById('zhang-profile-modal').classList.add('zhang-modal--open');
  }
})();
