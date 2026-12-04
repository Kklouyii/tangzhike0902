/**
 * 味见校园 · 首页脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：轮播图、分类选项卡、榜单渲染、数据统计、Canvas 粒子动画
 */
(function zhangHomeModule() {
  'use strict';

  const state = { category: 0, total: 0, timer: 0, index: 0 };

  document.addEventListener('DOMContentLoaded', () => {
    zhangRenderCategoriesLoading();
    zhangInitCarousel();
    zhangInitCanvas();
    zhangLoadCategories();
    zhangLoadShops(0);
    zhangLoadRank();
    zhangLoadStats();
  });

  // ---------------- 分类选项卡 ----------------
  function zhangRenderCategoriesLoading() {
    const box = document.getElementById('zhang-cates');
    box.innerHTML = '<div class="zhang-empty" style="grid-column:1/-1;padding:14px">正在加载品类…</div>';
  }

  async function zhangLoadCategories() {
    const box = document.getElementById('zhang-cates');
    try {
      const res = await zhangApi.get('/api/categories', { quiet: true });
      const list = res.data || [];
      const total = list.reduce((sum, item) => sum + Number(item.shop_count || 0), 0);
      const tabs = [{ id: 0, name: '全部', icon: 'icon-cate', shop_count: total }, ...list];
      box.innerHTML = tabs
        .map(
          (item) => `
          <button type="button" class="zhang-cate${item.id === 0 ? ' zhang-cate--active' : ''}" data-cate="${Number(item.id)}" aria-pressed="${item.id === 0}">
            <span class="zhang-cate__icon">${zhangIcon(String(item.icon || 'icon-cate').replace(/^icon-/, ''))}</span>
            <span class="zhang-cate__label">${zhangEsc(item.name)}</span>
            <span class="zhang-cate__count">${Number(item.shop_count || 0)} 家</span>
          </button>`
        )
        .join('');
      box.querySelectorAll('.zhang-cate').forEach((button) => {
        button.addEventListener('click', () => zhangSwitchCategory(Number(button.dataset.cate)));
      });
    } catch {
      box.innerHTML = zhangEmptyHtml('品类加载失败', '请确认服务已启动后刷新');
    }
  }

  function zhangSwitchCategory(id) {
    state.category = id;
    document.querySelectorAll('#zhang-cates .zhang-cate').forEach((button) => {
      const active = Number(button.dataset.cate) === id;
      button.classList.toggle('zhang-cate--active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.getElementById('zhang-more-link').href = id ? `list.html?category=${id}` : 'list.html';
    zhangLoadShops(id);
  }

  // ---------------- 推荐列表 ----------------
  async function zhangLoadShops(category) {
    const featureWrap = document.getElementById('zhang-feature-wrap');
    const grid = document.getElementById('zhang-hot-grid');
    featureWrap.innerHTML = '<div class="zhang-skeleton" style="height:208px"></div>';
    grid.innerHTML = '<div class="zhang-skeleton" style="height:180px"></div><div class="zhang-skeleton" style="height:180px"></div>';

    try {
      const res = await zhangApi.get(`/api/shops?page=1&size=6&sort=hot${category ? `&category=${category}` : ''}`, { quiet: true });
      if (state.category !== category) return;
      const list = res.data.list || [];
      if (!list.length) {
        featureWrap.innerHTML = zhangEmptyHtml('这个品类还没有店铺', '换个分类看看吧');
        grid.innerHTML = '';
        return;
      }
      const first = list[0];
      featureWrap.innerHTML = `
        <a class="zhang-feature" href="detail.html?id=${Number(first.id)}">
          <img src="${zhangEsc(first.cover)}" alt="${zhangEsc(first.name)}">
          <span class="zhang-feature__mask"></span>
          <div class="zhang-feature__body">
            <span class="zhang-feature__badge">${zhangEsc(first.category_name || '今日推荐')}</span>
            <div class="zhang-feature__title">
              <h3>${zhangEsc(first.name)}</h3>
              <span class="zhang-feature__price">¥${zhangPrice(first.price)} /人</span>
            </div>
            <p class="zhang-feature__desc">${zhangEsc(first.intro)}</p>
          </div>
        </a>`;
      grid.innerHTML = list.slice(1, 5).map((shop, index) => zhangShopCardHtml(shop, index)).join('');
    } catch {
      featureWrap.innerHTML = zhangEmptyHtml('加载失败', '请稍后重试');
      grid.innerHTML = '';
    }
  }

  // ---------------- 榜单 ----------------
  async function zhangLoadRank() {
    const list = document.getElementById('zhang-rank-list');
    try {
      const res = await zhangApi.get('/api/shops/hot?limit=5', { quiet: true });
      list.innerHTML = (res.data || [])
        .map(
          (shop, index) => `
          <li class="zhang-rank__item">
            <a class="zhang-rank__link" href="detail.html?id=${Number(shop.id)}">
              <span class="zhang-rank__no">${index + 1}</span>
              <img class="zhang-rank__thumb" src="${zhangEsc(shop.cover)}" alt="${zhangEsc(shop.name)}" loading="lazy">
              <span class="zhang-rank__info">
                <strong class="zhang-rank__name">${zhangEsc(shop.name)}</strong>
                <em class="zhang-rank__tags">${zhangEsc(shop.tags)}</em>
              </span>
              ${zhangRatingHtml(shop.rating)}
            </a>
          </li>`
        )
        .join('');
    } catch {
      list.innerHTML = '<li style="padding:14px;text-align:center;color:#8c7869;font-size:12px">榜单加载失败</li>';
    }
  }

  // ---------------- 数据条 ----------------
  async function zhangLoadStats() {
    try {
      const res = await zhangApi.get('/api/shops?page=1&size=20', { quiet: true });
      const list = res.data.list || [];
      const avg = list.length ? list.reduce((sum, item) => sum + Number(item.rating || 0), 0) / list.length : 0;
      const views = list.reduce((sum, item) => sum + Number(item.views || 0), 0);
      document.getElementById('zhang-stat-shops').textContent = String(res.data.total || list.length);
      document.getElementById('zhang-stat-rating').textContent = avg.toFixed(1);
      document.getElementById('zhang-stat-views').textContent = zhangFmtViews(views);
    } catch {
      document.getElementById('zhang-stat-shops').textContent = '—';
      document.getElementById('zhang-stat-rating').textContent = '—';
      document.getElementById('zhang-stat-views').textContent = '—';
    }
  }

  // ---------------- 轮播图 ----------------
  function zhangInitCarousel() {
    const slides = Array.from(document.querySelectorAll('#zhang-hero-slides .zhang-hero__slide'));
    const dotsBox = document.getElementById('zhang-hero-dots');
    if (!slides.length) return;

    dotsBox.innerHTML = slides
      .map((_, index) => `<button type="button" class="zhang-hero__dot${index === 0 ? ' zhang-hero__dot--active' : ''}" data-index="${index}" aria-label="第 ${index + 1} 张"></button>`)
      .join('');
    const dots = Array.from(dotsBox.querySelectorAll('.zhang-hero__dot'));

    const go = (index) => {
      state.index = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('zhang-hero__slide--active', i === state.index));
      dots.forEach((dot, i) => dot.classList.toggle('zhang-hero__dot--active', i === state.index));
    };

    dots.forEach((dot) =>
      dot.addEventListener('click', () => {
        go(Number(dot.dataset.index));
        restart();
      })
    );

    const start = () => {
      window.clearInterval(state.timer);
      state.timer = window.setInterval(() => go(state.index + 1), 4500);
    };
    const restart = () => {
      start();
    };

    const hero = document.querySelector('.zhang-hero');
    let startX = 0;
    hero.addEventListener('touchstart', (event) => {
      startX = event.touches[0].clientX;
    }, { passive: true });
    hero.addEventListener('touchend', (event) => {
      const delta = event.changedTouches[0].clientX - startX;
      if (Math.abs(delta) > 38) {
        go(state.index + (delta < 0 ? 1 : -1));
        restart();
      }
    }, { passive: true });

    start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) window.clearInterval(state.timer);
      else start();
    });
  }

  // ---------------- Canvas 粒子背景 ----------------
  function zhangInitCanvas() {
    const canvas = document.getElementById('zhang-hero-canvas');
    if (!canvas) return;
    const context = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let rafId = 0;

    const resize = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = Array.from({ length: 30 }, () => zhangCreateParticle(true));
    };

    const zhangCreateParticle = (initial = false) => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : height + 8,
      radius: Math.random() * 1.8 + 0.7,
      speed: Math.random() * 0.32 + 0.12,
      drift: Math.random() * 0.4 - 0.2,
      alpha: Math.random() * 0.5 + 0.18,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.45
    });

    const draw = (time) => {
      context.clearRect(0, 0, width, height);
      particles.forEach((particle) => {
        particle.y -= particle.speed;
        particle.x += particle.drift + Math.sin(time / 1600 + particle.phase) * 0.14;
        if (particle.y < -8 || particle.x < -8 || particle.x > width + 8) {
          Object.assign(particle, zhangCreateParticle(false));
        }
        const twinkle = 0.6 + Math.sin(time / 700 + particle.phase) * 0.4;
        context.beginPath();
        context.globalAlpha = particle.alpha * twinkle;
        context.fillStyle = particle.warm ? '#ffd9a8' : '#ffffff';
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      rafId = window.requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    if (reduceMotion) {
      draw(0);
      window.cancelAnimationFrame(rafId);
      return;
    }
    rafId = window.requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        window.cancelAnimationFrame(rafId);
      } else {
        rafId = window.requestAnimationFrame(draw);
      }
    });
  }
})();
