/**
 * 味见校园 · 公共组件与工具
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 */
(function zhangCommonModule() {
  'use strict';

  const ZHANG_FAV_KEY = 'zhang_favorites';

  function zhangEsc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function zhangIcon(name, className = '') {
    return `<svg class="zhang-icon ${className}" aria-hidden="true"><use href="images/icons.svg#icon-${name}"></use></svg>`;
  }

  function zhangQuery(name) {
    return new URLSearchParams(location.search).get(name) || '';
  }

  function zhangPrice(value) {
    const number = Number(value) || 0;
    return Number.isInteger(number) ? String(number) : number.toFixed(1);
  }

  function zhangFmtViews(value) {
    const number = Number(value) || 0;
    if (number >= 10000) return `${(number / 10000).toFixed(1)}w`;
    if (number >= 1000) return `${(number / 1000).toFixed(1)}k`;
    return String(number);
  }

  function zhangRatingHtml(rating) {
    const score = Number(rating || 0).toFixed(1);
    return `<span class="zhang-rating">${zhangIcon('star', 'zhang-icon--fill')}${score}<em>分</em></span>`;
  }

  function zhangToast(message, type = 'ok') {
    let wrap = document.querySelector('.zhang-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'zhang-toast-wrap';
      document.body.appendChild(wrap);
    }
    const icon = type === 'err' ? 'close' : 'check';
    const toast = document.createElement('div');
    toast.className = `zhang-toast zhang-toast--${type === 'err' ? 'err' : 'ok'}`;
    toast.innerHTML = `${zhangIcon(icon, 'zhang-icon--sm')}<span>${zhangEsc(message)}</span>`;
    wrap.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('zhang-toast--out');
      setTimeout(() => toast.remove(), 300);
    }, 2200);
  }

  function zhangShopCardHtml(shop, index = 0) {
    return `
      <a class="zhang-shopcard" href="detail.html?id=${Number(shop.id)}" style="animation-delay:${index * 60}ms">
        <div class="zhang-shopcard__media">
          <img src="${zhangEsc(shop.cover)}" alt="${zhangEsc(shop.name)}" loading="lazy">
          <span class="zhang-shopcard__cate">${zhangEsc(shop.category_name || '')}</span>
        </div>
        <div class="zhang-shopcard__body">
          <div class="zhang-shopcard__name">${zhangEsc(shop.name)}</div>
          <div class="zhang-shopcard__meta">
            ${zhangRatingHtml(shop.rating)}
            <span class="zhang-shopcard__price">¥${zhangPrice(shop.price)}<em>/人</em></span>
          </div>
        </div>
      </a>`;
  }

  function zhangRowCardHtml(shop, index = 0) {
    const tags = String(shop.tags || '')
      .split(',')
      .filter(Boolean)
      .slice(0, 2)
      .map((tag) => `<span class="zhang-tag">${zhangEsc(tag)}</span>`)
      .join('');
    return `
      <a class="zhang-rowcard" href="detail.html?id=${Number(shop.id)}" style="animation-delay:${index * 45}ms">
        <div class="zhang-rowcard__media">
          <img src="${zhangEsc(shop.cover)}" alt="${zhangEsc(shop.name)}" loading="lazy">
        </div>
        <div class="zhang-rowcard__body">
          <div class="zhang-rowcard__top">
            <span class="zhang-rowcard__name">${zhangEsc(shop.name)}</span>
            ${zhangRatingHtml(shop.rating)}
          </div>
          <p class="zhang-rowcard__intro">${zhangEsc(shop.intro || '')}</p>
          <div class="zhang-rowcard__foot">
            <div class="zhang-rowcard__tags">${tags}</div>
            <span class="zhang-rowcard__price">¥${zhangPrice(shop.price)}<em> /人</em></span>
          </div>
        </div>
      </a>`;
  }

  function zhangEmptyHtml(title, desc = '') {
    return `<div class="zhang-empty">${zhangIcon('empty', 'zhang-icon--lg')}<h3>${zhangEsc(title)}</h3>${
      desc ? `<p>${zhangEsc(desc)}</p>` : ''
    }</div>`;
  }

  function zhangSkeletonHtml(count = 3, height = 96) {
    return Array.from({ length: count })
      .map(() => `<div class="zhang-skeleton" style="height:${height}px"></div>`)
      .join('');
  }

  function zhangButtonLoading(button, loading) {
    if (!button) return;
    if (loading) {
      if (button.dataset.zhangText === undefined) button.dataset.zhangText = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="zhang-btn__loading"></span><span>处理中</span>`;
    } else {
      button.disabled = false;
      if (button.dataset.zhangText !== undefined) button.innerHTML = button.dataset.zhangText;
    }
  }

  function zhangDebounce(fn, delay = 300) {
    let timer = 0;
    return function zhangDebounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // 本地收藏（localStorage）
  const zhangFavorites = {
    ids() {
      try {
        const list = JSON.parse(localStorage.getItem(ZHANG_FAV_KEY) || '[]');
        return Array.isArray(list) ? list.map(Number).filter((id) => Number.isInteger(id) && id > 0) : [];
      } catch {
        return [];
      }
    },
    has(id) {
      return this.ids().includes(Number(id));
    },
    toggle(id) {
      const value = Number(id);
      const list = this.ids();
      const index = list.indexOf(value);
      if (index >= 0) list.splice(index, 1);
      else list.unshift(value);
      localStorage.setItem(ZHANG_FAV_KEY, JSON.stringify(list));
      return index < 0;
    },
    count() {
      return this.ids().length;
    }
  };

  function zhangInitChrome() {
    if (document.body.classList.contains('zhang-admin')) return;
    const page = document.body.dataset.page || '';
    document.querySelectorAll('.zhang-tabbar__item').forEach((item) => {
      if (item.dataset.nav === page) item.classList.add('zhang-tabbar__item--active');
    });

    const header = document.querySelector('.zhang-topbar, .zhang-pagehead');
    const topButton = document.createElement('button');
    topButton.className = 'zhang-top';
    topButton.type = 'button';
    topButton.setAttribute('aria-label', '返回顶部');
    topButton.innerHTML = zhangIcon('arrow-up');
    document.body.appendChild(topButton);

    const onScroll = () => {
      if (header) {
        header.classList.toggle('zhang-topbar--scrolled', window.scrollY > 12);
        header.classList.toggle('zhang-pagehead--scrolled', window.scrollY > 12);
      }
      topButton.classList.toggle('zhang-top--show', window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    topButton.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  window.zhangEsc = zhangEsc;
  window.zhangIcon = zhangIcon;
  window.zhangQuery = zhangQuery;
  window.zhangPrice = zhangPrice;
  window.zhangFmtViews = zhangFmtViews;
  window.zhangRatingHtml = zhangRatingHtml;
  window.zhangToast = zhangToast;
  window.zhangShopCardHtml = zhangShopCardHtml;
  window.zhangRowCardHtml = zhangRowCardHtml;
  window.zhangEmptyHtml = zhangEmptyHtml;
  window.zhangSkeletonHtml = zhangSkeletonHtml;
  window.zhangButtonLoading = zhangButtonLoading;
  window.zhangDebounce = zhangDebounce;
  window.zhangFavorites = zhangFavorites;
  window.zhangInitChrome = zhangInitChrome;

  document.addEventListener('DOMContentLoaded', zhangInitChrome);
})();
