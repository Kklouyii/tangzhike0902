/**
 * 味见校园 · 首页脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：轮播图、分类选项卡、榜单渲染、数据统计、Canvas 粒子动画
 */
(function tangzhikeHomeModule() {
  'use strict';

  const state = { category: 0, total: 0, timer: 0, index: 0 };

  document.addEventListener('DOMContentLoaded', () => {
    tangzhikeRenderCategoriesLoading();
    tangzhikeInitCarousel();
    tangzhikeInitCanvas();
    tangzhikeLoadCategories();
    tangzhikeLoadShops(0);
    tangzhikeLoadRank();
    tangzhikeLoadStats();
  });

  // ---------------- 分类选项卡 ----------------
  function tangzhikeRenderCategoriesLoading() {
    const box = document.getElementById('tangzhike-cates');
    box.innerHTML = '<div class="tangzhike-empty" style="grid-column:1/-1;padding:14px">正在加载品类…</div>';
  }

  async function tangzhikeLoadCategories() {
    const box = document.getElementById('tangzhike-cates');
    try {
      const res = await tangzhikeApi.get('/api/categories', { quiet: true });
      const list = res.data || [];
      const total = list.reduce((sum, item) => sum + Number(item.shop_count || 0), 0);
      const tabs = [{ id: 0, name: '全部', icon: 'icon-cate', shop_count: total }, ...list];
      box.innerHTML = tabs
        .map(
          (item) => `
          <button type="button" class="tangzhike-cate${item.id === 0 ? ' tangzhike-cate--active' : ''}" data-cate="${Number(item.id)}" aria-pressed="${item.id === 0}">
            <span class="tangzhike-cate__icon">${tangzhikeIcon(String(item.icon || 'icon-cate').replace(/^icon-/, ''))}</span>
            <span class="tangzhike-cate__label">${tangzhikeEsc(item.name)}</span>
            <span class="tangzhike-cate__count">${Number(item.shop_count || 0)} 家</span>
          </button>`
        )
        .join('');
      box.querySelectorAll('.tangzhike-cate').forEach((button) => {
        button.addEventListener('click', () => tangzhikeSwitchCategory(Number(button.dataset.cate)));
      });
    } catch {
      box.innerHTML = tangzhikeEmptyHtml('品类加载失败', '请确认服务已启动后刷新');
    }
  }

  function tangzhikeSwitchCategory(id) {
    state.category = id;
    document.querySelectorAll('#tangzhike-cates .tangzhike-cate').forEach((button) => {
      const active = Number(button.dataset.cate) === id;
      button.classList.toggle('tangzhike-cate--active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    document.getElementById('tangzhike-more-link').href = id ? `list.html?category=${id}` : 'list.html';
    tangzhikeLoadShops(id);
  }

  // ---------------- 推荐列表 ----------------
  async function tangzhikeLoadShops(category) {
    const featureWrap = document.getElementById('tangzhike-feature-wrap');
    const grid = document.getElementById('tangzhike-hot-grid');
    featureWrap.innerHTML = '<div class="tangzhike-skeleton" style="height:208px"></div>';
    grid.innerHTML = '<div class="tangzhike-skeleton" style="height:180px"></div><div class="tangzhike-skeleton" style="height:180px"></div>';

    try {
      const res = await tangzhikeApi.get(`/api/shops?page=1&size=6&sort=hot${category ? `&category=${category}` : ''}`, { quiet: true });
      if (state.category !== category) return;
      const list = res.data.list || [];
      if (!list.length) {
        featureWrap.innerHTML = tangzhikeEmptyHtml('这个品类还没有店铺', '换个分类看看吧');
        grid.innerHTML = '';
        return;
      }
      const first = list[0];
      featureWrap.innerHTML = `
        <a class="tangzhike-feature" href="detail.html?id=${Number(first.id)}">
          <img src="${tangzhikeEsc(first.cover)}" alt="${tangzhikeEsc(first.name)}">
          <span class="tangzhike-feature__mask"></span>
          <div class="tangzhike-feature__body">
            <span class="tangzhike-feature__badge">${tangzhikeEsc(first.category_name || '今日推荐')}</span>
            <div class="tangzhike-feature__title">
              <h3>${tangzhikeEsc(first.name)}</h3>
              <span class="tangzhike-feature__price">¥${tangzhikePrice(first.price)} /人</span>
            </div>
            <p class="tangzhike-feature__desc">${tangzhikeEsc(first.intro)}</p>
          </div>
        </a>`;
      grid.innerHTML = list.slice(1, 5).map((shop, index) => tangzhikeShopCardHtml(shop, index)).join('');
    } catch {
      featureWrap.innerHTML = tangzhikeEmptyHtml('加载失败', '请稍后重试');
      grid.innerHTML = '';
    }
  }

  // ---------------- 榜单 ----------------
  async function tangzhikeLoadRank() {
    const list = document.getElementById('tangzhike-rank-list');
    try {
      const res = await tangzhikeApi.get('/api/shops/hot?limit=5', { quiet: true });
      list.innerHTML = (res.data || [])
        .map(
          (shop, index) => `
          <li class="tangzhike-rank__item">
            <a class="tangzhike-rank__link" href="detail.html?id=${Number(shop.id)}">
              <span class="tangzhike-rank__no">${index + 1}</span>
              <img class="tangzhike-rank__thumb" src="${tangzhikeEsc(shop.cover)}" alt="${tangzhikeEsc(shop.name)}" loading="lazy">
              <span class="tangzhike-rank__info">
                <strong class="tangzhike-rank__name">${tangzhikeEsc(shop.name)}</strong>
                <em class="tangzhike-rank__tags">${tangzhikeEsc(shop.tags)}</em>
              </span>
              ${tangzhikeRatingHtml(shop.rating)}
            </a>
          </li>`
        )
        .join('');
    } catch {
      list.innerHTML = '<li style="padding:14px;text-align:center;color:#8c7869;font-size:12px">榜单加载失败</li>';
    }
  }

  // ---------------- 数据条 ----------------
  async function tangzhikeLoadStats() {
    try {
      const res = await tangzhikeApi.get('/api/shops?page=1&size=20', { quiet: true });
      const list = res.data.list || [];
      const avg = list.length ? list.reduce((sum, item) => sum + Number(item.rating || 0), 0) / list.length : 0;
      const views = list.reduce((sum, item) => sum + Number(item.views || 0), 0);
      document.getElementById('tangzhike-stat-shops').textContent = String(res.data.total || list.length);
      document.getElementById('tangzhike-stat-rating').textContent = avg.toFixed(1);
      document.getElementById('tangzhike-stat-views').textContent = tangzhikeFmtViews(views);
    } catch {
      document.getElementById('tangzhike-stat-shops').textContent = '—';
      document.getElementById('tangzhike-stat-rating').textContent = '—';
      document.getElementById('tangzhike-stat-views').textContent = '—';
    }
  }

  // ---------------- 轮播图 ----------------
  function tangzhikeInitCarousel() {
    const slides = Array.from(document.querySelectorAll('#tangzhike-hero-slides .tangzhike-hero__slide'));
    const dotsBox = document.getElementById('tangzhike-hero-dots');
    if (!slides.length) return;

    dotsBox.innerHTML = slides
      .map((_, index) => `<button type="button" class="tangzhike-hero__dot${index === 0 ? ' tangzhike-hero__dot--active' : ''}" data-index="${index}" aria-label="第 ${index + 1} 张"></button>`)
      .join('');
    const dots = Array.from(dotsBox.querySelectorAll('.tangzhike-hero__dot'));

    const go = (index) => {
      state.index = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('tangzhike-hero__slide--active', i === state.index));
      dots.forEach((dot, i) => dot.classList.toggle('tangzhike-hero__dot--active', i === state.index));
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

    const hero = document.querySelector('.tangzhike-hero');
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
  function tangzhikeInitCanvas() {
    const canvas = document.getElementById('tangzhike-hero-canvas');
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
      particles = Array.from({ length: 30 }, () => tangzhikeCreateParticle(true));
    };

    const tangzhikeCreateParticle = (initial = false) => ({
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
          Object.assign(particle, tangzhikeCreateParticle(false));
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
