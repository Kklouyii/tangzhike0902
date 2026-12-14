/**
 * 味见校园 · 列表页脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：分类筛选、排序、分页、URL 状态同步
 */
(function tangzhikeListModule() {
  'use strict';

  const state = {
    page: Math.max(1, Number(tangzhikeQuery('page')) || 1),
    size: 6,
    category: Number(tangzhikeQuery('category')) || 0,
    sort: tangzhikeQuery('sort') || 'default',
    total: 0,
    categories: []
  };

  document.addEventListener('DOMContentLoaded', () => {
    const sortBox = document.getElementById('tangzhike-sort');
    sortBox.value = state.sort;
    sortBox.addEventListener('change', () => {
      state.sort = sortBox.value;
      state.page = 1;
      tangzhikeSyncUrl();
      tangzhikeLoadShops();
    });
    tangzhikeLoadCategories();
    tangzhikeLoadShops();
  });

  async function tangzhikeLoadCategories() {
    const box = document.getElementById('tangzhike-cate-chips');
    try {
      const res = await tangzhikeApi.get('/api/categories', { quiet: true });
      state.categories = res.data || [];
      if (state.category && !state.categories.some((item) => Number(item.id) === state.category)) {
        state.category = 0;
      }
      const list = [{ id: 0, name: '全部' }, ...state.categories];
      box.innerHTML = list
        .map(
          (item) =>
            `<button type="button" class="tangzhike-chip${Number(item.id) === state.category ? ' tangzhike-chip--active' : ''}" data-cate="${Number(item.id)}">${tangzhikeEsc(item.name)}</button>`
        )
        .join('');
      box.querySelectorAll('.tangzhike-chip').forEach((button) => {
        button.addEventListener('click', () => {
          state.category = Number(button.dataset.cate);
          state.page = 1;
          box.querySelectorAll('.tangzhike-chip').forEach((item) => item.classList.toggle('tangzhike-chip--active', item === button));
          tangzhikeSyncUrl();
          tangzhikeLoadShops();
        });
      });
    } catch {
      box.innerHTML = '<span class="tangzhike-chip tangzhike-chip--active">全部</span>';
    }
  }

  async function tangzhikeLoadShops() {
    const listBox = document.getElementById('tangzhike-list');
    const pager = document.getElementById('tangzhike-pager');
    listBox.innerHTML = tangzhikeSkeletonHtml(3, 124);
    pager.innerHTML = '';

    const query = new URLSearchParams({
      page: String(state.page),
      size: String(state.size),
      sort: state.sort
    });
    if (state.category) query.set('category', String(state.category));

    try {
      const res = await tangzhikeApi.get(`/api/shops?${query.toString()}`, { quiet: true });
      const data = res.data;
      state.total = data.total || 0;
      document.getElementById('tangzhike-total').textContent = String(state.total);

      if (!data.list || !data.list.length) {
        listBox.innerHTML = `${tangzhikeEmptyHtml('暂时没有找到店铺', '换个分类或排序方式试试')}
          <button type="button" class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--block" id="tangzhike-reset-filter">重置筛选</button>`;
        const reset = document.getElementById('tangzhike-reset-filter');
        if (reset) {
          reset.addEventListener('click', () => {
            state.category = 0;
            state.sort = 'default';
            state.page = 1;
            document.getElementById('tangzhike-sort').value = 'default';
            document.querySelectorAll('#tangzhike-cate-chips .tangzhike-chip').forEach((chip, index) => {
              chip.classList.toggle('tangzhike-chip--active', index === 0);
            });
            tangzhikeSyncUrl();
            tangzhikeLoadShops();
          });
        }
        return;
      }

      listBox.innerHTML = data.list.map((shop, index) => tangzhikeRowCardHtml(shop, index)).join('');
      tangzhikeRenderPager();
    } catch {
      listBox.innerHTML = zhEmptyError();
    }
  }

  function zhEmptyError() {
    return `<div class="tangzhike-empty">
      <h3>列表加载失败</h3>
      <p>请确认后端服务已启动（npm start）后刷新页面</p>
      <button type="button" class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--sm" onclick="location.reload()" style="margin-top:12px">重新加载</button>
    </div>`;
  }

  function tangzhikeSyncUrl() {
    const query = new URLSearchParams();
    if (state.category) query.set('category', String(state.category));
    if (state.sort !== 'default') query.set('sort', state.sort);
    if (state.page > 1) query.set('page', String(state.page));
    const suffix = query.toString();
    history.replaceState(null, '', `list.html${suffix ? `?${suffix}` : ''}`);
  }

  function tangzhikeRenderPager() {
    const pager = document.getElementById('tangzhike-pager');
    const pages = Math.ceil(state.total / state.size);
    if (pages <= 1) {
      pager.innerHTML = '';
      return;
    }

    const numbers = [];
    const push = (value) => numbers.push(value);
    if (pages <= 5) {
      for (let i = 1; i <= pages; i += 1) push(i);
    } else if (state.page <= 3) {
      push(1); push(2); push(3); push(4); push('…'); push(pages);
    } else if (state.page >= pages - 2) {
      push(1); push('…');
      for (let i = pages - 3; i <= pages; i += 1) push(i);
    } else {
      push(1); push('…'); push(state.page - 1); push(state.page); push(state.page + 1); push('…'); push(pages);
    }

    pager.innerHTML = `
      <button type="button" class="tangzhike-pager__btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="上一页">
        ${tangzhikeIcon('back', 'tangzhike-icon--sm')}
      </button>
      ${numbers
        .map((item) =>
          item === '…'
            ? '<span class="tangzhike-pager__btn" style="border:0;background:transparent">…</span>'
            : `<button type="button" class="tangzhike-pager__btn${item === state.page ? ' tangzhike-pager__btn--active' : ''}" data-page="${item}">${item}</button>`
        )
        .join('')}
      <button type="button" class="tangzhike-pager__btn" data-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''} aria-label="下一页">
        <span style="transform:rotate(180deg);display:inline-block">${tangzhikeIcon('back', 'tangzhike-icon--sm')}</span>
      </button>`;

    pager.querySelectorAll('button[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        const target = Number(button.dataset.page);
        if (!target || target === state.page || target < 1 || target > pages) return;
        state.page = target;
        tangzhikeSyncUrl();
        tangzhikeLoadShops();
        const top = document.querySelector('.tangzhike-filterbar').getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({ top, behavior: 'smooth' });
      });
    });
  }
})();
