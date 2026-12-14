/**
 * 味见校园 · 详情页脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：URL 传参取 id、详情渲染、收藏、AI 摘要、评价发布、相关推荐
 */
(function tangzhikeDetailModule() {
  'use strict';

  const shopId = Number(tangzhikeQuery('id')) || 0;
  let currentShop = null;
  let reviewRating = 5;

  document.addEventListener('DOMContentLoaded', () => {
    if (!shopId) {
      tangzhikeRenderError('缺少店铺编号', '请从列表页选择一家店铺进入详情');
      return;
    }
    tangzhikeLoadDetail();
  });

  function tangzhikeRenderError(title, desc) {
    const root = document.getElementById('tangzhike-detail-root');
    root.innerHTML = `<div class="tangzhike-empty" style="padding-top:110px">
      ${tangzhikeIcon('empty', 'tangzhike-icon--lg')}
      <h3>${tangzhikeEsc(title)}</h3>
      <p>${tangzhikeEsc(desc)}</p>
      <a class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--sm" href="list.html" style="margin-top:14px">回到发现页</a>
    </div>`;
  }

  async function tangzhikeLoadDetail() {
    const root = document.getElementById('tangzhike-detail-root');
    try {
      const res = await tangzhikeApi.get(`/api/shops/${shopId}`, { quiet: true });
      const shop = res.data;
      if (!shop) throw new Error(res.message || '店铺不存在');
      currentShop = shop;
      document.title = `${shop.name} · 味见校园`;
      root.innerHTML = tangzhikeDetailHtml(shop);
      tangzhikeBindDetail(shop);
      tangzhikeLoadReviews();
      tangzhikeLoadRelated();
      tangzhikeLoadAi();
    } catch (error) {
      tangzhikeRenderError('店铺走丢了', error.payload?.message || '这家店可能已下架，去看看其他好味吧');
    }
  }

  function tangzhikeDetailHtml(shop) {
    const tags = String(shop.tags || '')
      .split(',')
      .filter(Boolean)
      .map((tag) => `<span class="tangzhike-tag">${tangzhikeEsc(tag)}</span>`)
      .join('');
    const paragraphs = String(shop.detail || shop.intro || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((text) => `<p>${tangzhikeEsc(text)}</p>`)
      .join('');

    return `
      <div class="tangzhike-detail-hero">
        <img src="${tangzhikeEsc(shop.cover)}" alt="${tangzhikeEsc(shop.name)}">
        <span class="tangzhike-detail-hero__mask"></span>
        <div class="tangzhike-detail-nav">
          <button type="button" class="tangzhike-roundbtn" id="tangzhike-detail-back" aria-label="返回">
            ${tangzhikeIcon('back')}
          </button>
          <button type="button" class="tangzhike-roundbtn tangzhike-roundbtn--fav" id="tangzhike-detail-fav" aria-label="收藏"></button>
        </div>
      </div>

      <div class="tangzhike-detail-sheet">
        <div class="tangzhike-detail-head">
          <h1>${tangzhikeEsc(shop.name)}</h1>
          <div class="tangzhike-detail-head__meta">
            <span>${tangzhikeIcon('shop')}${tangzhikeEsc(shop.category_name || '校园好味')}</span>
            <span>${tangzhikeIcon('eye')}${tangzhikeFmtViews(shop.views)} 次浏览</span>
            <span>${tangzhikeIcon('comment')}${Number(shop.review_count || 0)} 条评价</span>
          </div>
          <div class="tangzhike-detail-price">¥${tangzhikePrice(shop.price)}<em>/ 人均</em> ${tangzhikeRatingHtml(shop.rating)}</div>
          <div class="tangzhike-detail-tags">${tags}</div>
        </div>

        <section class="tangzhike-panel">
          <div class="tangzhike-panel__title">${tangzhikeIcon('location')}到店信息</div>
          <div class="tangzhike-info-row">
            ${tangzhikeIcon('location')}
            <div><strong>地址</strong>${tangzhikeEsc(shop.address)}</div>
          </div>
          <div class="tangzhike-info-row">
            ${tangzhikeIcon('clock')}
            <div><strong>营业时间</strong>${tangzhikeEsc(shop.open_time || '以店内公示为准')}</div>
          </div>
          <div class="tangzhike-info-row">
            ${tangzhikeIcon('phone')}
            <div><strong>联系电话</strong>${tangzhikeEsc(shop.phone || '暂未提供')}</div>
          </div>
        </section>

        <section class="tangzhike-ai">
          <div class="tangzhike-ai__head">
            <span class="tangzhike-ai__title">${tangzhikeIcon('sparkle')}AI 食评摘要</span>
            <span class="tangzhike-ai__badge" id="tangzhike-ai-badge">AI</span>
          </div>
          <p class="tangzhike-ai__text" id="tangzhike-ai-text">AI 正在回味这家店…</p>
          <p class="tangzhike-ai__note" id="tangzhike-ai-note"></p>
          <button type="button" class="tangzhike-ai__btn" id="tangzhike-ai-refresh">
            ${tangzhikeIcon('refresh', 'tangzhike-icon--sm')}换一种说法
          </button>
        </section>

        <section class="tangzhike-panel">
          <div class="tangzhike-panel__title">${tangzhikeIcon('shop')}店铺故事</div>
          ${paragraphs || '<p>店主还没有写下故事，先去尝一尝吧。</p>'}
        </section>

        <section class="tangzhike-panel">
          <div class="tangzhike-panel__title">${tangzhikeIcon('comment')}同学评价
            <span style="margin-left:auto;font-family:var(--tangzhike-font);font-size:10px;color:var(--tangzhike-muted);font-weight:400">
              ${Number(shop.review_count || 0)} 条
            </span>
          </div>
          <div id="tangzhike-reviews">
            <div class="tangzhike-skeleton" style="height:56px;margin-bottom:8px"></div>
            <div class="tangzhike-skeleton" style="height:56px"></div>
          </div>
          <div id="tangzhike-review-form-wrap"></div>
        </section>

        <section class="tangzhike-section" style="padding:0">
          <div class="tangzhike-section__head">
            <h2><em>YOU MAY LIKE</em>相关推荐</h2>
            <a class="tangzhike-section__more" href="list.html?category=${Number(shop.category_id)}">同类 <svg class="tangzhike-icon tangzhike-icon--sm" aria-hidden="true"><use href="images/icons.svg#icon-arrow-right"></use></svg></a>
          </div>
          <div class="tangzhike-grid" id="tangzhike-related"></div>
        </section>
      </div>`;
  }

  function tangzhikeBindDetail(shop) {
    document.getElementById('tangzhike-detail-back').addEventListener('click', () => {
      if (document.referrer && new URL(document.referrer).origin === location.origin) history.back();
      else location.href = 'list.html';
    });

    const fav = document.getElementById('tangzhike-detail-fav');
    const paint = () => {
      const on = tangzhikeFavorites.has(shop.id);
      fav.classList.toggle('tangzhike-roundbtn--on', on);
      fav.innerHTML = tangzhikeIcon(on ? 'heart-fill' : 'heart', on ? 'tangzhike-icon--fill' : '');
      fav.setAttribute('aria-label', on ? '取消收藏' : '收藏');
    };
    paint();
    fav.addEventListener('click', () => {
      if (!tangzhikeApi.isLogin()) {
        tangzhikeToast('请先登录后收藏', 'err');
        return;
      }
      const added = tangzhikeFavorites.toggle(shop.id);
      paint();
      tangzhikeToast(added ? '已收藏，可在个人中心查看' : '已取消收藏', 'ok');
    });

    document.getElementById('tangzhike-ai-refresh').addEventListener('click', () => tangzhikeLoadAi(true));
    tangzhikeRenderReviewForm();
  }

  // ---------------- AI 摘要 ----------------
  async function tangzhikeLoadAi(force = false) {
    const text = document.getElementById('tangzhike-ai-text');
    const note = document.getElementById('tangzhike-ai-note');
    if (!text) return;
    if (!force && text.dataset.loaded === '1') return;

    text.textContent = 'AI 正在回味这家店…';
    note.textContent = '';
    try {
      const res = await tangzhikeApi.post('/api/ai/summary', { shopId }, { quiet: true });
      text.textContent = res.data.summary || '暂时没有想到合适的推荐语。';
      text.dataset.loaded = '1';
      const isLlm = res.data.source === 'llm';
      if (document.getElementById('tangzhike-ai-badge')) {
        document.getElementById('tangzhike-ai-badge').textContent = isLlm ? 'LLM' : '本地';
      }
      note.textContent = isLlm
        ? `由大模型 ${res.data.model} 生成 · 仅供参考`
        : res.data.note || '当前为本地规则摘要';
    } catch {
      text.textContent = 'AI 摘要暂时不可用，可以先看看同学们的真实评价。';
      note.textContent = '';
    }
  }

  // ---------------- 评价 ----------------
  async function tangzhikeLoadReviews() {
    const box = document.getElementById('tangzhike-reviews');
    try {
      const res = await tangzhikeApi.get(`/api/shops/${shopId}/reviews`, { quiet: true });
      const list = res.data || [];
      if (!list.length) {
        box.innerHTML = '<p style="font-size:12px;color:var(--tangzhike-muted);padding:6px 0">还没有评价，来做第一个分享的人吧。</p>';
        return;
      }
      box.innerHTML = list
        .map(
          (item) => `
          <article class="tangzhike-review">
            <div class="tangzhike-review__head">
              <span class="tangzhike-avatar">${tangzhikeEsc(String(item.nickname || '同').slice(0, 1))}</span>
              <span class="tangzhike-review__who">
                <strong>${tangzhikeEsc(item.nickname || item.username)}</strong>
                <span>${tangzhikeEsc(String(item.created_at || '').slice(0, 10))}</span>
              </span>
              ${tangzhikeRatingHtml(item.rating)}
            </div>
            <p class="tangzhike-review__content">${tangzhikeEsc(item.content)}</p>
          </article>`
        )
        .join('');
    } catch {
      box.innerHTML = '<p style="font-size:12px;color:var(--tangzhike-muted)">评价加载失败，请稍后再试。</p>';
    }
  }

  function tangzhikeRenderReviewForm() {
    const wrap = document.getElementById('tangzhike-review-form-wrap');
    if (!wrap) return;
    const user = tangzhikeApi.user();
    if (!tangzhikeApi.isLogin() || !user) {
      wrap.innerHTML = `<a class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--block tangzhike-btn--sm" href="login.html?redirect=${encodeURIComponent(`detail.html?id=${shopId}`)}">
        ${tangzhikeIcon('lock', 'tangzhike-icon--sm')} 登录后写下评价
      </a>`;
      return;
    }

    wrap.innerHTML = `
      <form class="tangzhike-review-form" id="tangzhike-review-form" novalidate>
        <div class="tangzhike-review-form__row">
          <span>我的评分</span>
          <span class="tangzhike-stars-input" id="tangzhike-star-input">
            ${[1, 2, 3, 4, 5]
              .map(
                (value) =>
                  `<button type="button" data-value="${value}" class="tangzhike-star--on" aria-label="${value} 星">${tangzhikeIcon('star', 'tangzhike-icon--fill')}</button>`
              )
              .join('')}
          </span>
          <span id="tangzhike-star-label" style="color:var(--tangzhike-primary-deep);font-weight:600">5 星</span>
        </div>
        <textarea class="tangzhike-textarea" id="tangzhike-review-content" maxlength="200" placeholder="说说你吃到的味道、分量和适合的场景…"></textarea>
        <div class="tangzhike-error" id="tangzhike-review-error"></div>
        <button type="submit" class="tangzhike-btn tangzhike-btn--primary tangzhike-btn--block tangzhike-btn--sm">发布评价</button>
      </form>`;

    const starBox = document.getElementById('tangzhike-star-input');
    const label = document.getElementById('tangzhike-star-label');
    starBox.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => {
        reviewRating = Number(button.dataset.value);
        label.textContent = `${reviewRating} 星`;
        starBox.querySelectorAll('button').forEach((item) => {
          item.classList.toggle('tangzhike-star--on', Number(item.dataset.value) <= reviewRating);
        });
      });
    });

    const form = document.getElementById('tangzhike-review-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const content = document.getElementById('tangzhike-review-content').value.trim();
      const error = document.getElementById('tangzhike-review-error');
      const button = form.querySelector('button[type="submit"]');
      if (content.length < 2) {
        error.textContent = '评价至少写 2 个字，让同学们参考一下';
        return;
      }
      error.textContent = '';
      tangzhikeButtonLoading(button, true);
      try {
        await tangzhikeApi.post(`/api/shops/${shopId}/reviews`, { rating: reviewRating, content });
        tangzhikeToast('评价发布成功，谢谢分享', 'ok');
        form.reset();
        reviewRating = 5;
        tangzhikeLoadReviews();
      } catch (requestError) {
        if (requestError.code !== 401) error.textContent = requestError.message || '发布失败';
      } finally {
        tangzhikeButtonLoading(button, false);
      }
    });
  }

  // ---------------- 相关推荐 ----------------
  async function tangzhikeLoadRelated() {
    const box = document.getElementById('tangzhike-related');
    try {
      const res = await tangzhikeApi.get(`/api/shops/${shopId}/related`, { quiet: true });
      const list = res.data || [];
      box.innerHTML = list.length
        ? list.map((shop, index) => tangzhikeShopCardHtml(shop, index)).join('')
        : '<p style="font-size:12px;color:var(--tangzhike-muted);grid-column:1/-1">同类店铺还在收录中。</p>';
    } catch {
      box.innerHTML = '<p style="font-size:12px;color:var(--tangzhike-muted);grid-column:1/-1">推荐加载失败。</p>';
    }
  }
})();
