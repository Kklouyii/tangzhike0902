/**
 * 味见校园 · 公共组件与工具
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 */
(function tangzhikeCommonModule() {
  'use strict';

  const TANGZHIKE_FAV_KEY = 'tangzhike_favorites';

  function tangzhikeEsc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function tangzhikeIcon(name, className = '') {
    return `<svg class="tangzhike-icon ${className}" aria-hidden="true"><use href="images/icons.svg#icon-${name}"></use></svg>`;
  }

  function tangzhikeQuery(name) {
    return new URLSearchParams(location.search).get(name) || '';
  }

  function tangzhikePrice(value) {
    const number = Number(value) || 0;
    return Number.isInteger(number) ? String(number) : number.toFixed(1);
  }

  function tangzhikeFmtViews(value) {
    const number = Number(value) || 0;
    if (number >= 10000) return `${(number / 10000).toFixed(1)}w`;
    if (number >= 1000) return `${(number / 1000).toFixed(1)}k`;
    return String(number);
  }

  function tangzhikeRatingHtml(rating) {
    const score = Number(rating || 0).toFixed(1);
    return `<span class="tangzhike-rating">${tangzhikeIcon('star', 'tangzhike-icon--fill')}${score}<em>分</em></span>`;
  }

  function tangzhikeToast(message, type = 'ok') {
    let wrap = document.querySelector('.tangzhike-toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'tangzhike-toast-wrap';
      document.body.appendChild(wrap);
    }
    const icon = type === 'err' ? 'close' : 'check';
    const toast = document.createElement('div');
    toast.className = `tangzhike-toast tangzhike-toast--${type === 'err' ? 'err' : 'ok'}`;
    toast.innerHTML = `${tangzhikeIcon(icon, 'tangzhike-icon--sm')}<span>${tangzhikeEsc(message)}</span>`;
    wrap.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('tangzhike-toast--out');
      setTimeout(() => toast.remove(), 300);
    }, 2200);
  }

  function tangzhikeShopCardHtml(shop, index = 0) {
    return `
      <a class="tangzhike-shopcard" href="detail.html?id=${Number(shop.id)}" style="animation-delay:${index * 60}ms">
        <div class="tangzhike-shopcard__media">
          <img src="${tangzhikeEsc(shop.cover)}" alt="${tangzhikeEsc(shop.name)}" loading="lazy">
          <span class="tangzhike-shopcard__cate">${tangzhikeEsc(shop.category_name || '')}</span>
        </div>
        <div class="tangzhike-shopcard__body">
          <div class="tangzhike-shopcard__name">${tangzhikeEsc(shop.name)}</div>
          <div class="tangzhike-shopcard__meta">
            ${tangzhikeRatingHtml(shop.rating)}
            <span class="tangzhike-shopcard__price">¥${tangzhikePrice(shop.price)}<em>/人</em></span>
          </div>
        </div>
      </a>`;
  }

  function tangzhikeRowCardHtml(shop, index = 0) {
    const tags = String(shop.tags || '')
      .split(',')
      .filter(Boolean)
      .slice(0, 2)
      .map((tag) => `<span class="tangzhike-tag">${tangzhikeEsc(tag)}</span>`)
      .join('');
    return `
      <a class="tangzhike-rowcard" href="detail.html?id=${Number(shop.id)}" style="animation-delay:${index * 45}ms">
        <div class="tangzhike-rowcard__media">
          <img src="${tangzhikeEsc(shop.cover)}" alt="${tangzhikeEsc(shop.name)}" loading="lazy">
        </div>
        <div class="tangzhike-rowcard__body">
          <div class="tangzhike-rowcard__top">
            <span class="tangzhike-rowcard__name">${tangzhikeEsc(shop.name)}</span>
            ${tangzhikeRatingHtml(shop.rating)}
          </div>
          <p class="tangzhike-rowcard__intro">${tangzhikeEsc(shop.intro || '')}</p>
          <div class="tangzhike-rowcard__foot">
            <div class="tangzhike-rowcard__tags">${tags}</div>
            <span class="tangzhike-rowcard__price">¥${tangzhikePrice(shop.price)}<em> /人</em></span>
          </div>
        </div>
      </a>`;
  }

  function tangzhikeEmptyHtml(title, desc = '') {
    return `<div class="tangzhike-empty">${tangzhikeIcon('empty', 'tangzhike-icon--lg')}<h3>${tangzhikeEsc(title)}</h3>${
      desc ? `<p>${tangzhikeEsc(desc)}</p>` : ''
    }</div>`;
  }

  function tangzhikeSkeletonHtml(count = 3, height = 96) {
    return Array.from({ length: count })
      .map(() => `<div class="tangzhike-skeleton" style="height:${height}px"></div>`)
      .join('');
  }

  function tangzhikeButtonLoading(button, loading) {
    if (!button) return;
    if (loading) {
      if (button.dataset.tangzhikeText === undefined) button.dataset.tangzhikeText = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="tangzhike-btn__loading"></span><span>处理中</span>`;
    } else {
      button.disabled = false;
      if (button.dataset.tangzhikeText !== undefined) button.innerHTML = button.dataset.tangzhikeText;
    }
  }

  function tangzhikeDebounce(fn, delay = 300) {
    let timer = 0;
    return function tangzhikeDebounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // 本地收藏（localStorage）
  const tangzhikeFavorites = {
    ids() {
      try {
        const list = JSON.parse(localStorage.getItem(TANGZHIKE_FAV_KEY) || '[]');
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
      localStorage.setItem(TANGZHIKE_FAV_KEY, JSON.stringify(list));
      return index < 0;
    },
    count() {
      return this.ids().length;
    }
  };

  function tangzhikeInitChrome() {
    if (document.body.classList.contains('tangzhike-admin')) return;
    const page = document.body.dataset.page || '';
    document.querySelectorAll('.tangzhike-tabbar__item').forEach((item) => {
      if (item.dataset.nav === page) item.classList.add('tangzhike-tabbar__item--active');
    });

    const header = document.querySelector('.tangzhike-topbar, .tangzhike-pagehead');
    const topButton = document.createElement('button');
    topButton.className = 'tangzhike-top';
    topButton.type = 'button';
    topButton.setAttribute('aria-label', '返回顶部');
    topButton.innerHTML = tangzhikeIcon('arrow-up');
    document.body.appendChild(topButton);

    const onScroll = () => {
      if (header) {
        header.classList.toggle('tangzhike-topbar--scrolled', window.scrollY > 12);
        header.classList.toggle('tangzhike-pagehead--scrolled', window.scrollY > 12);
      }
      topButton.classList.toggle('tangzhike-top--show', window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    topButton.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  window.tangzhikeEsc = tangzhikeEsc;
  window.tangzhikeIcon = tangzhikeIcon;
  window.tangzhikeQuery = tangzhikeQuery;
  window.tangzhikePrice = tangzhikePrice;
  window.tangzhikeFmtViews = tangzhikeFmtViews;
  window.tangzhikeRatingHtml = tangzhikeRatingHtml;
  window.tangzhikeToast = tangzhikeToast;
  window.tangzhikeShopCardHtml = tangzhikeShopCardHtml;
  window.tangzhikeRowCardHtml = tangzhikeRowCardHtml;
  window.tangzhikeEmptyHtml = tangzhikeEmptyHtml;
  window.tangzhikeSkeletonHtml = tangzhikeSkeletonHtml;
  window.tangzhikeButtonLoading = tangzhikeButtonLoading;
  window.tangzhikeDebounce = tangzhikeDebounce;
  window.tangzhikeFavorites = tangzhikeFavorites;
  window.tangzhikeInitChrome = tangzhikeInitChrome;

  document.addEventListener('DOMContentLoaded', tangzhikeInitChrome);
})();
