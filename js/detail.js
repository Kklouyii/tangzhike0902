/**
 * 味见校园 · 详情页脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：URL 传参取 id、详情渲染、收藏、AI 摘要、评价发布、相关推荐
 */
(function zhangDetailModule() {
  'use strict';

  const shopId = Number(zhangQuery('id')) || 0;
  let currentShop = null;
  let reviewRating = 5;

  document.addEventListener('DOMContentLoaded', () => {
    if (!shopId) {
      zhangRenderError('缺少店铺编号', '请从列表页选择一家店铺进入详情');
      return;
    }
    zhangLoadDetail();
  });

  function zhangRenderError(title, desc) {
    const root = document.getElementById('zhang-detail-root');
    root.innerHTML = `<div class="zhang-empty" style="padding-top:110px">
      ${zhangIcon('empty', 'zhang-icon--lg')}
      <h3>${zhangEsc(title)}</h3>
      <p>${zhangEsc(desc)}</p>
      <a class="zhang-btn zhang-btn--ghost zhang-btn--sm" href="list.html" style="margin-top:14px">回到发现页</a>
    </div>`;
  }

  async function zhangLoadDetail() {
    const root = document.getElementById('zhang-detail-root');
    try {
      const res = await zhangApi.get(`/api/shops/${shopId}`, { quiet: true });
      const shop = res.data;
      if (!shop) throw new Error(res.message || '店铺不存在');
      currentShop = shop;
      document.title = `${shop.name} · 味见校园`;
      root.innerHTML = zhangDetailHtml(shop);
      zhangBindDetail(shop);
      zhangLoadReviews();
      zhangLoadRelated();
      zhangLoadAi();
    } catch (error) {
      zhangRenderError('店铺走丢了', error.payload?.message || '这家店可能已下架，去看看其他好味吧');
    }
  }

  function zhangDetailHtml(shop) {
    const tags = String(shop.tags || '')
      .split(',')
      .filter(Boolean)
      .map((tag) => `<span class="zhang-tag">${zhangEsc(tag)}</span>`)
      .join('');
    const paragraphs = String(shop.detail || shop.intro || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((text) => `<p>${zhangEsc(text)}</p>`)
      .join('');

    return `
      <div class="zhang-detail-hero">
        <img src="${zhangEsc(shop.cover)}" alt="${zhangEsc(shop.name)}">
        <span class="zhang-detail-hero__mask"></span>
        <div class="zhang-detail-nav">
          <button type="button" class="zhang-roundbtn" id="zhang-detail-back" aria-label="返回">
            ${zhangIcon('back')}
          </button>
          <button type="button" class="zhang-roundbtn zhang-roundbtn--fav" id="zhang-detail-fav" aria-label="收藏"></button>
        </div>
      </div>

      <div class="zhang-detail-sheet">
        <div class="zhang-detail-head">
          <h1>${zhangEsc(shop.name)}</h1>
          <div class="zhang-detail-head__meta">
            <span>${zhangIcon('shop')}${zhangEsc(shop.category_name || '校园好味')}</span>
            <span>${zhangIcon('eye')}${zhangFmtViews(shop.views)} 次浏览</span>
            <span>${zhangIcon('comment')}${Number(shop.review_count || 0)} 条评价</span>
          </div>
          <div class="zhang-detail-price">¥${zhangPrice(shop.price)}<em>/ 人均</em> ${zhangRatingHtml(shop.rating)}</div>
          <div class="zhang-detail-tags">${tags}</div>
        </div>

        <section class="zhang-panel">
          <div class="zhang-panel__title">${zhangIcon('location')}到店信息</div>
          <div class="zhang-info-row">
            ${zhangIcon('location')}
            <div><strong>地址</strong>${zhangEsc(shop.address)}</div>
          </div>
          <div class="zhang-info-row">
            ${zhangIcon('clock')}
            <div><strong>营业时间</strong>${zhangEsc(shop.open_time || '以店内公示为准')}</div>
          </div>
          <div class="zhang-info-row">
            ${zhangIcon('phone')}
            <div><strong>联系电话</strong>${zhangEsc(shop.phone || '暂未提供')}</div>
          </div>
        </section>

        <section class="zhang-ai">
          <div class="zhang-ai__head">
            <span class="zhang-ai__title">${zhangIcon('sparkle')}AI 食评摘要</span>
            <span class="zhang-ai__badge" id="zhang-ai-badge">AI</span>
          </div>
          <p class="zhang-ai__text" id="zhang-ai-text">AI 正在回味这家店…</p>
          <p class="zhang-ai__note" id="zhang-ai-note"></p>
          <button type="button" class="zhang-ai__btn" id="zhang-ai-refresh">
            ${zhangIcon('refresh', 'zhang-icon--sm')}换一种说法
          </button>
        </section>

        <section class="zhang-panel">
          <div class="zhang-panel__title">${zhangIcon('shop')}店铺故事</div>
          ${paragraphs || '<p>店主还没有写下故事，先去尝一尝吧。</p>'}
        </section>

        <section class="zhang-panel">
          <div class="zhang-panel__title">${zhangIcon('comment')}同学评价
            <span style="margin-left:auto;font-family:var(--zhang-font);font-size:10px;color:var(--zhang-muted);font-weight:400">
              ${Number(shop.review_count || 0)} 条
            </span>
          </div>
          <div id="zhang-reviews">
            <div class="zhang-skeleton" style="height:56px;margin-bottom:8px"></div>
            <div class="zhang-skeleton" style="height:56px"></div>
          </div>
          <div id="zhang-review-form-wrap"></div>
        </section>

        <section class="zhang-section" style="padding:0">
          <div class="zhang-section__head">
            <h2><em>YOU MAY LIKE</em>相关推荐</h2>
            <a class="zhang-section__more" href="list.html?category=${Number(shop.category_id)}">同类 <svg class="zhang-icon zhang-icon--sm" aria-hidden="true"><use href="images/icons.svg#icon-arrow-right"></use></svg></a>
          </div>
          <div class="zhang-grid" id="zhang-related"></div>
        </section>
      </div>`;
  }

  function zhangBindDetail(shop) {
    document.getElementById('zhang-detail-back').addEventListener('click', () => {
      if (document.referrer && new URL(document.referrer).origin === location.origin) history.back();
      else location.href = 'list.html';
    });

    const fav = document.getElementById('zhang-detail-fav');
    const paint = () => {
      const on = zhangFavorites.has(shop.id);
      fav.classList.toggle('zhang-roundbtn--on', on);
      fav.innerHTML = zhangIcon(on ? 'heart-fill' : 'heart', on ? 'zhang-icon--fill' : '');
      fav.setAttribute('aria-label', on ? '取消收藏' : '收藏');
    };
    paint();
    fav.addEventListener('click', () => {
      const added = zhangFavorites.toggle(shop.id);
      paint();
      zhangToast(added ? '已收藏，可在个人中心查看' : '已取消收藏', 'ok');
    });

    document.getElementById('zhang-ai-refresh').addEventListener('click', () => zhangLoadAi(true));
    zhangRenderReviewForm();
  }

  // ---------------- AI 摘要 ----------------
  async function zhangLoadAi(force = false) {
    const text = document.getElementById('zhang-ai-text');
    const note = document.getElementById('zhang-ai-note');
    if (!text) return;
    if (!force && text.dataset.loaded === '1') return;

    text.textContent = 'AI 正在回味这家店…';
    note.textContent = '';
    try {
      const res = await zhangApi.post('/api/ai/summary', { shopId }, { quiet: true });
      text.textContent = res.data.summary || '暂时没有想到合适的推荐语。';
      text.dataset.loaded = '1';
      const isLlm = res.data.source === 'llm';
      if (document.getElementById('zhang-ai-badge')) {
        document.getElementById('zhang-ai-badge').textContent = isLlm ? 'LLM' : '本地';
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
  async function zhangLoadReviews() {
    const box = document.getElementById('zhang-reviews');
    try {
      const res = await zhangApi.get(`/api/shops/${shopId}/reviews`, { quiet: true });
      const list = res.data || [];
      if (!list.length) {
        box.innerHTML = '<p style="font-size:12px;color:var(--zhang-muted);padding:6px 0">还没有评价，来做第一个分享的人吧。</p>';
        return;
      }
      box.innerHTML = list
        .map(
          (item) => `
          <article class="zhang-review">
            <div class="zhang-review__head">
              <span class="zhang-avatar">${zhangEsc(String(item.nickname || '同').slice(0, 1))}</span>
              <span class="zhang-review__who">
                <strong>${zhangEsc(item.nickname || item.username)}</strong>
                <span>${zhangEsc(String(item.created_at || '').slice(0, 10))}</span>
              </span>
              ${zhangRatingHtml(item.rating)}
            </div>
            <p class="zhang-review__content">${zhangEsc(item.content)}</p>
          </article>`
        )
        .join('');
    } catch {
      box.innerHTML = '<p style="font-size:12px;color:var(--zhang-muted)">评价加载失败，请稍后再试。</p>';
    }
  }

  function zhangRenderReviewForm() {
    const wrap = document.getElementById('zhang-review-form-wrap');
    if (!wrap) return;
    const user = zhangApi.user();
    if (!zhangApi.isLogin() || !user) {
      wrap.innerHTML = `<a class="zhang-btn zhang-btn--ghost zhang-btn--block zhang-btn--sm" href="login.html?redirect=${encodeURIComponent(`detail.html?id=${shopId}`)}">
        ${zhangIcon('lock', 'zhang-icon--sm')} 登录后写下评价
      </a>`;
      return;
    }

    wrap.innerHTML = `
      <form class="zhang-review-form" id="zhang-review-form" novalidate>
        <div class="zhang-review-form__row">
          <span>我的评分</span>
          <span class="zhang-stars-input" id="zhang-star-input">
            ${[1, 2, 3, 4, 5]
              .map(
                (value) =>
                  `<button type="button" data-value="${value}" class="zhang-star--on" aria-label="${value} 星">${zhangIcon('star', 'zhang-icon--fill')}</button>`
              )
              .join('')}
          </span>
          <span id="zhang-star-label" style="color:var(--zhang-primary-deep);font-weight:600">5 星</span>
        </div>
        <textarea class="zhang-textarea" id="zhang-review-content" maxlength="200" placeholder="说说你吃到的味道、分量和适合的场景…"></textarea>
        <div class="zhang-error" id="zhang-review-error"></div>
        <button type="submit" class="zhang-btn zhang-btn--primary zhang-btn--block zhang-btn--sm">发布评价</button>
      </form>`;

    const starBox = document.getElementById('zhang-star-input');
    const label = document.getElementById('zhang-star-label');
    starBox.querySelectorAll('button').forEach((button) => {
      button.addEventListener('click', () => {
        reviewRating = Number(button.dataset.value);
        label.textContent = `${reviewRating} 星`;
        starBox.querySelectorAll('button').forEach((item) => {
          item.classList.toggle('zhang-star--on', Number(item.dataset.value) <= reviewRating);
        });
      });
    });

    const form = document.getElementById('zhang-review-form');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const content = document.getElementById('zhang-review-content').value.trim();
      const error = document.getElementById('zhang-review-error');
      const button = form.querySelector('button[type="submit"]');
      if (content.length < 2) {
        error.textContent = '评价至少写 2 个字，让同学们参考一下';
        return;
      }
      error.textContent = '';
      zhangButtonLoading(button, true);
      try {
        await zhangApi.post(`/api/shops/${shopId}/reviews`, { rating: reviewRating, content });
        zhangToast('评价发布成功，谢谢分享', 'ok');
        form.reset();
        reviewRating = 5;
        zhangLoadReviews();
      } catch (requestError) {
        if (requestError.code !== 401) error.textContent = requestError.message || '发布失败';
      } finally {
        zhangButtonLoading(button, false);
      }
    });
  }

  // ---------------- 相关推荐 ----------------
  async function zhangLoadRelated() {
    const box = document.getElementById('zhang-related');
    try {
      const res = await zhangApi.get(`/api/shops/${shopId}/related`, { quiet: true });
      const list = res.data || [];
      box.innerHTML = list.length
        ? list.map((shop, index) => zhangShopCardHtml(shop, index)).join('')
        : '<p style="font-size:12px;color:var(--zhang-muted);grid-column:1/-1">同类店铺还在收录中。</p>';
    } catch {
      box.innerHTML = '<p style="font-size:12px;color:var(--zhang-muted);grid-column:1/-1">推荐加载失败。</p>';
    }
  }
})();
