/**
 * 味见校园 · 后台管理脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：登录校验、仪表盘图表、四个实体的增删改查、搜索与分页
 */
(function tangzhikeAdminModule() {
  'use strict';

  const staticHost = location.protocol === 'file:' || /(?:github\.io|netlify\.app)$/.test(location.hostname);
  const offlineToken = (tangzhikeApi.token() || '').startsWith('offline-');
  if (staticHost || offlineToken) {
    location.replace('index.html');
    return;
  }

  const loginUser = tangzhikeApi.user();
  if (!tangzhikeApi.token() || !loginUser || loginUser.role !== 'admin') {
    location.replace('login.html?redirect=admin.html');
    return;
  }

  const TANGZHIKE_PAGE_SIZE = 8;
  const TANGZHIKE_COVERS = [
    'images/shop-malatang.jpg',
    'images/shop-noodle.jpg',
    'images/shop-bibimbap.jpg',
    'images/shop-chicken.jpg',
    'images/shop-milktea.jpg',
    'images/shop-dessert.jpg',
    'images/shop-jianbing.jpg',
    'images/shop-sushi.jpg',
    'images/shop-stirfry.jpg',
    'images/shop-bbq.jpg',
    'images/hero-1.jpg',
    'images/hero-2.jpg',
    'images/hero-3.jpg'
  ];
  const TANGZHIKE_TITLES = {
    dashboard: ['仪表盘', '数据来自统计接口，图表实时渲染'],
    shops: ['店铺管理', '维护前台列表与详情的主要内容，支持搜索与分页'],
    categories: ['分类管理', '分类会展示在前台首页导航与筛选栏'],
    users: ['用户管理', '密码只保存 scrypt 加盐哈希，不会明文返回'],
    reviews: ['评价管理', '评价会展示在详情页，并驱动仪表盘趋势图']
  };
  const TANGZHIKE_ICONS = ['icon-rice', 'icon-noodle', 'icon-bbq', 'icon-drink', 'icon-light', 'icon-cate'];

  const state = {
    section: 'dashboard',
    shops: { page: 1, kw: '', rows: new Map() },
    categories: { page: 1, kw: '', rows: new Map() },
    users: { page: 1, kw: '', rows: new Map() },
    reviews: { page: 1, kw: '', rows: new Map() }
  };
  let categoriesCache = [];
  let modalType = '';
  let modalRow = null;
  let shopCover = '';
  let shopUploading = false;
  const charts = {};

  document.addEventListener('DOMContentLoaded', () => {
    tangzhikeRenderIdentity();
    tangzhikeBindNav();
    tangzhikeBindToolbars();
    tangzhikeBindModal();
    tangzhikeLoadDashboard();
    tangzhikeLoadCategoriesCache();
  });

  function tangzhikeRenderIdentity() {
    const name = loginUser.nickname || loginUser.username;
    document.getElementById('tangzhike-admin-nickname').textContent = name;
    document.getElementById('tangzhike-admin-username').textContent = name;
    document.getElementById('tangzhike-admin-avatar').textContent = String(name).slice(0, 1);
    document.getElementById('tangzhike-admin-logout').addEventListener('click', () => {
      tangzhikeApi.clearAuth();
      location.href = 'login.html';
    });
  }

  function tangzhikeBindNav() {
    document.querySelectorAll('#tangzhike-admin-nav button').forEach((button) => {
      button.addEventListener('click', () => tangzhikeSwitchSection(button.dataset.section));
    });
  }

  function tangzhikeSwitchSection(section) {
    state.section = section;
    document.querySelectorAll('#tangzhike-admin-nav button').forEach((button) => {
      button.classList.toggle('tangzhike-admin-nav--active', button.dataset.section === section);
    });
    document.querySelectorAll('.tangzhike-admin-section').forEach((item) => {
      item.classList.toggle('tangzhike-admin-section--active', item.dataset.section === section);
    });
    const [title, subtitle] = TANGZHIKE_TITLES[section] || ['', ''];
    document.getElementById('tangzhike-admin-title').textContent = title;
    document.getElementById('tangzhike-admin-subtitle').textContent = subtitle;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (section === 'dashboard') tangzhikeLoadDashboard();
    if (section === 'shops') tangzhikeLoadShops();
    if (section === 'categories') tangzhikeLoadCategories();
    if (section === 'users') tangzhikeLoadUsers();
    if (section === 'reviews') tangzhikeLoadReviews();
  }

  function tangzhikeBindToolbars() {
    const map = [
      ['shops', 'tangzhike-shops-kw', 'tangzhike-shops-add'],
      ['categories', 'tangzhike-categories-kw', 'tangzhike-categories-add'],
      ['users', 'tangzhike-users-kw', 'tangzhike-users-add'],
      ['reviews', 'tangzhike-reviews-kw', 'tangzhike-reviews-add']
    ];
    map.forEach(([type, kwId, addId]) => {
      const kw = document.getElementById(kwId);
      kw.addEventListener(
        'input',
        tangzhikeDebounce(() => {
          state[type].kw = kw.value.trim();
          state[type].page = 1;
          tangzhikeLoadSection(type);
        }, 350)
      );
      document.getElementById(addId).addEventListener('click', () => tangzhikeOpenModal(type, null));
      document.getElementById(`tangzhike-${type}-body`).addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const row = state[type].rows.get(Number(button.dataset.id));
        if (!row) return;
        if (button.dataset.action === 'edit') tangzhikeOpenModal(type, row);
        if (button.dataset.action === 'delete') tangzhikeDeleteRow(type, row);
      });
    });
  }

  function tangzhikeLoadSection(type) {
    if (type === 'shops') tangzhikeLoadShops();
    if (type === 'categories') tangzhikeLoadCategories();
    if (type === 'users') tangzhikeLoadUsers();
    if (type === 'reviews') tangzhikeLoadReviews();
  }

  // ---------------- 仪表盘 ----------------
  async function tangzhikeLoadDashboard() {
    try {
      const res = await tangzhikeApi.get('/api/admin/overview');
      const data = res.data;
      document.getElementById('tangzhike-ov-shops').textContent = String(data.shopCount);
      document.getElementById('tangzhike-ov-users').textContent = String(data.userCount);
      document.getElementById('tangzhike-ov-reviews').textContent = String(data.reviewCount);
      document.getElementById('tangzhike-ov-views').textContent = tangzhikeFmtViews(data.viewsTotal);
      document.getElementById('tangzhike-ov-rating').textContent = `平均评分 ${Number(data.avgRating || 0).toFixed(1)}`;
      tangzhikeRenderCharts(data);
      tangzhikeRenderTopShops(data.topShops || []);
    } catch {
      tangzhikeToast('统计数据加载失败', 'err');
    }
  }

  function tangzhikeRenderCharts(data) {
    const categoryEl = document.getElementById('tangzhike-chart-category');
    const trendEl = document.getElementById('tangzhike-chart-trend');
    if (!window.echarts) return;

    if (!charts.category) charts.category = window.echarts.init(categoryEl);
    if (!charts.trend) charts.trend = window.echarts.init(trendEl);

    charts.category.setOption({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: 10, right: 14, top: 24, bottom: 6, containLabel: true },
      xAxis: {
        type: 'category',
        data: data.categoryStats.map((item) => item.name),
        axisLine: { lineStyle: { color: '#e0cdbb' } },
        axisLabel: { color: '#8c7869', fontSize: 10, interval: 0 },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#f2e6d9' } },
        axisLabel: { color: '#8c7869', fontSize: 10 }
      },
      series: [
        {
          type: 'bar',
          barWidth: '46%',
          data: data.categoryStats.map((item) => item.count),
          itemStyle: {
            borderRadius: [6, 6, 0, 0],
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#ff8a4c' },
              { offset: 1, color: '#f05a28' }
            ])
          },
          label: { show: true, position: 'top', color: '#8c7869', fontSize: 10 }
        }
      ]
    });

    charts.trend.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: 10, right: 16, top: 24, bottom: 6, containLabel: true },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: data.trend.map((item) => item.date),
        axisLine: { lineStyle: { color: '#e0cdbb' } },
        axisLabel: { color: '#8c7869', fontSize: 10 },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#f2e6d9' } },
        axisLabel: { color: '#8c7869', fontSize: 10 }
      },
      series: [
        {
          type: 'line',
          smooth: true,
          symbolSize: 6,
          data: data.trend.map((item) => item.count),
          lineStyle: { width: 2.5, color: '#2f6b4f' },
          itemStyle: { color: '#2f6b4f' },
          areaStyle: {
            color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(47,107,79,0.28)' },
              { offset: 1, color: 'rgba(47,107,79,0.02)' }
            ])
          }
        }
      ]
    });

    window.addEventListener('resize', () => {
      charts.category.resize();
      charts.trend.resize();
    });
  }

  function tangzhikeRenderTopShops(list) {
    document.getElementById('tangzhike-admin-topshops').innerHTML = list
      .map(
        (shop, index) => `
        <div class="tangzhike-admin-toprow">
          <span class="tangzhike-admin-toprow__no">${index + 1}</span>
          <strong>${tangzhikeEsc(shop.name)}</strong>
          <span>${tangzhikeFmtViews(shop.views)} 浏览</span>
        </div>`
      )
      .join('');
  }

  // ---------------- 店铺 ----------------
  async function tangzhikeLoadShops() {
    const body = document.getElementById('tangzhike-shops-body');
    body.innerHTML = '<tr><td colspan="8">加载中…</td></tr>';
    const { page, kw } = state.shops;
    try {
      const res = await tangzhikeApi.get(`/api/admin/shops?page=${page}&size=${TANGZHIKE_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.shops.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.shops.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><img class="tangzhike-table__thumb" src="${tangzhikeEsc(row.cover)}" alt="${tangzhikeEsc(row.name)}"></td>
            <td><span class="tangzhike-table__name">${tangzhikeEsc(row.name)}</span></td>
            <td>${tangzhikeEsc(row.category_name || '—')}</td>
            <td>¥${tangzhikePrice(row.price)}</td>
            <td>${Number(row.rating).toFixed(1)}</td>
            <td><span class="tangzhike-badge ${row.status ? 'tangzhike-badge--on' : 'tangzhike-badge--off'}">${row.status ? '上架' : '下架'}</span></td>
            <td>
              <div class="tangzhike-table__actions">
                <button type="button" class="tangzhike-table__btn" data-action="edit" data-id="${row.id}">${tangzhikeIcon('edit', 'tangzhike-icon--sm')}编辑</button>
                <button type="button" class="tangzhike-table__btn tangzhike-table__btn--danger" data-action="delete" data-id="${row.id}">${tangzhikeIcon('trash', 'tangzhike-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="8" style="text-align:center;padding:26px;color:#8c7869">没有找到店铺</td></tr>';
      tangzhikeRenderPager('tangzhike-shops-pager', data, (pageNo) => {
        state.shops.page = pageNo;
        tangzhikeLoadShops();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="8">加载失败</td></tr>';
    }
  }

  // ---------------- 分类 ----------------
  async function tangzhikeLoadCategories() {
    const body = document.getElementById('tangzhike-categories-body');
    body.innerHTML = '<tr><td colspan="6">加载中…</td></tr>';
    const { page, kw } = state.categories;
    try {
      const res = await tangzhikeApi.get(`/api/admin/categories?page=${page}&size=${TANGZHIKE_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.categories.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.categories.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><span class="tangzhike-table__name">${tangzhikeEsc(row.name)}</span></td>
            <td>${tangzhikeEsc(row.icon || '')}</td>
            <td>${row.sort}</td>
            <td>${row.shop_count}</td>
            <td>
              <div class="tangzhike-table__actions">
                <button type="button" class="tangzhike-table__btn" data-action="edit" data-id="${row.id}">${tangzhikeIcon('edit', 'tangzhike-icon--sm')}编辑</button>
                <button type="button" class="tangzhike-table__btn tangzhike-table__btn--danger" data-action="delete" data-id="${row.id}">${tangzhikeIcon('trash', 'tangzhike-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="6" style="text-align:center;padding:26px;color:#8c7869">没有找到分类</td></tr>';
      tangzhikeRenderPager('tangzhike-categories-pager', data, (pageNo) => {
        state.categories.page = pageNo;
        tangzhikeLoadCategories();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="6">加载失败</td></tr>';
    }
  }

  async function tangzhikeLoadCategoriesCache() {
    try {
      const res = await tangzhikeApi.get('/api/admin/categories?page=1&size=50');
      categoriesCache = res.data.list || [];
    } catch {
      categoriesCache = [];
    }
  }

  // ---------------- 用户 ----------------
  async function tangzhikeLoadUsers() {
    const body = document.getElementById('tangzhike-users-body');
    body.innerHTML = '<tr><td colspan="8">加载中…</td></tr>';
    const { page, kw } = state.users;
    try {
      const res = await tangzhikeApi.get(`/api/admin/users?page=${page}&size=${TANGZHIKE_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.users.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.users.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><span class="tangzhike-table__name">${tangzhikeEsc(row.username)}</span></td>
            <td>${tangzhikeEsc(row.nickname || '—')}</td>
            <td>${tangzhikeEsc(row.phone || '—')}</td>
            <td><span class="tangzhike-badge ${row.role === 'admin' ? 'tangzhike-badge--admin' : 'tangzhike-badge--user'}">${row.role === 'admin' ? '管理员' : '用户'}</span></td>
            <td>${row.review_count}</td>
            <td>${tangzhikeEsc(String(row.created_at || '').slice(0, 10))}</td>
            <td>
              <div class="tangzhike-table__actions">
                <button type="button" class="tangzhike-table__btn" data-action="edit" data-id="${row.id}">${tangzhikeIcon('edit', 'tangzhike-icon--sm')}编辑</button>
                <button type="button" class="tangzhike-table__btn tangzhike-table__btn--danger" data-action="delete" data-id="${row.id}">${tangzhikeIcon('trash', 'tangzhike-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="8" style="text-align:center;padding:26px;color:#8c7869">没有找到用户</td></tr>';
      tangzhikeRenderPager('tangzhike-users-pager', data, (pageNo) => {
        state.users.page = pageNo;
        tangzhikeLoadUsers();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="8">加载失败</td></tr>';
    }
  }

  // ---------------- 评价 ----------------
  async function tangzhikeLoadReviews() {
    const body = document.getElementById('tangzhike-reviews-body');
    body.innerHTML = '<tr><td colspan="7">加载中…</td></tr>';
    const { page, kw } = state.reviews;
    try {
      const res = await tangzhikeApi.get(`/api/admin/reviews?page=${page}&size=${TANGZHIKE_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.reviews.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.reviews.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td>${tangzhikeEsc(row.shop_name)}</td>
            <td>${tangzhikeEsc(row.nickname || row.username)}</td>
            <td>${Number(row.rating)} 星</td>
            <td title="${tangzhikeEsc(row.content)}"><span class="tangzhike-table__content">${tangzhikeEsc(row.content)}</span></td>
            <td>${tangzhikeEsc(String(row.created_at || '').slice(0, 10))}</td>
            <td>
              <div class="tangzhike-table__actions">
                <button type="button" class="tangzhike-table__btn" data-action="edit" data-id="${row.id}">${tangzhikeIcon('edit', 'tangzhike-icon--sm')}编辑</button>
                <button type="button" class="tangzhike-table__btn tangzhike-table__btn--danger" data-action="delete" data-id="${row.id}">${tangzhikeIcon('trash', 'tangzhike-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="7" style="text-align:center;padding:26px;color:#8c7869">没有找到评价</td></tr>';
      tangzhikeRenderPager('tangzhike-reviews-pager', data, (pageNo) => {
        state.reviews.page = pageNo;
        tangzhikeLoadReviews();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="7">加载失败</td></tr>';
    }
  }

  // ---------------- 分页组件 ----------------
  function tangzhikeRenderPager(id, data, onChange) {
    const box = document.getElementById(id);
    const pages = Math.max(1, Math.ceil((data.total || 0) / (data.size || TANGZHIKE_PAGE_SIZE)));
    const current = data.page || 1;
    if (pages <= 1) {
      box.innerHTML = `<span class="tangzhike-pagination__info">共 ${data.total || 0} 条</span>`;
      return;
    }
    const numbers = [];
    for (let i = 1; i <= pages; i += 1) {
      if (pages <= 7 || i === 1 || i === pages || Math.abs(i - current) <= 1) numbers.push(i);
      else if (numbers[numbers.length - 1] !== '…') numbers.push('…');
    }
    box.innerHTML = `<span class="tangzhike-pagination__info">共 ${data.total} 条 · 第 ${current}/${pages} 页</span>
      <button type="button" data-page="${current - 1}" ${current === 1 ? 'disabled' : ''}>上一页</button>
      ${numbers
        .map((item) =>
          item === '…'
            ? '<span style="padding:0 4px;color:#8c7869">…</span>'
            : `<button type="button" data-page="${item}" class="${item === current ? 'tangzhike-pagination--active' : ''}">${item}</button>`
        )
        .join('')}
      <button type="button" data-page="${current + 1}" ${current === pages ? 'disabled' : ''}>下一页</button>`;
    box.querySelectorAll('button[data-page]').forEach((button) => {
      button.addEventListener('click', () => {
        const target = Number(button.dataset.page);
        if (target >= 1 && target <= pages && target !== current) onChange(target);
      });
    });
  }

  // ---------------- 弹窗表单 ----------------
  function tangzhikeBindModal() {
    const modal = document.getElementById('tangzhike-admin-modal');
    const close = () => modal.classList.remove('tangzhike-modal--open');
    document.getElementById('tangzhike-modal-close').addEventListener('click', close);
    document.getElementById('tangzhike-modal-cancel').addEventListener('click', close);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
    document.getElementById('tangzhike-admin-form').addEventListener('submit', tangzhikeSubmitForm);
  }

  async function tangzhikeOpenModal(type, row) {
    modalType = type;
    modalRow = row;
    const isEdit = Boolean(row);
    const modal = document.getElementById('tangzhike-admin-modal');
    const body = document.getElementById('tangzhike-admin-form-body');
    document.getElementById('tangzhike-modal-title').textContent = `${isEdit ? '编辑' : '新增'}${TANGZHIKE_TITLES[type][0].replace('管理', '')}`;
    document.getElementById('tangzhike-modal-save').disabled = false;

    if (type === 'shops') {
      if (!categoriesCache.length) await tangzhikeLoadCategoriesCache();
      body.innerHTML = tangzhikeShopForm(row);
      tangzhikeBindShopUpload();
    } else if (type === 'categories') {
      body.innerHTML = tangzhikeCategoryForm(row);
    } else if (type === 'users') {
      body.innerHTML = tangzhikeUserForm(row);
    } else {
      body.innerHTML = '<div class="tangzhike-field tangzhike-field--full">正在加载可选项…</div>';
      body.innerHTML = await tangzhikeReviewForm(row);
    }
    modal.classList.add('tangzhike-modal--open');
  }

  function tangzhikeField(label, id, value, options = {}) {
    const { type = 'text', full = false, required = false, hint = '', attrs = '' } = options;
    return `<div class="tangzhike-field${full ? ' tangzhike-field--full' : ''}">
      <label class="tangzhike-field__label" for="${id}">${label}${required ? ' <span style="color:#d64545">*</span>' : ''}</label>
      <input class="tangzhike-input" id="${id}" type="${type}" value="${tangzhikeEsc(value ?? '')}" ${attrs}>
      ${hint ? `<div class="tangzhike-hint">${hint}</div>` : ''}
    </div>`;
  }

  function tangzhikeTextarea(label, id, value, options = {}) {
    const { full = true, rows = 4, placeholder = '' } = options;
    return `<div class="tangzhike-field${full ? ' tangzhike-field--full' : ''}">
      <label class="tangzhike-field__label" for="${id}">${label}</label>
      <textarea class="tangzhike-textarea" id="${id}" rows="${rows}" placeholder="${tangzhikeEsc(placeholder)}">${tangzhikeEsc(value ?? '')}</textarea>
    </div>`;
  }

  function tangzhikeShopForm(row) {
    shopCover = row?.cover || TANGZHIKE_COVERS[0];
    const coverOptions = TANGZHIKE_COVERS.map(
      (cover) => `<option value="${cover}" ${shopCover === cover ? 'selected' : ''}>${cover.replace('images/', '')}</option>`
    ).join('');
    const cateOptions = categoriesCache
      .map((item) => `<option value="${item.id}" ${row && Number(row.category_id) === Number(item.id) ? 'selected' : ''}>${tangzhikeEsc(item.name)}</option>`)
      .join('');
    return `
      ${tangzhikeField('店铺名称', 'tangzhike-form-name', row?.name, { required: true, attrs: 'maxlength="30"' })}
      ${tangzhikeField('人均价格（元）', 'tangzhike-form-price', row?.price ?? 20, { type: 'number', required: true, attrs: 'step="0.1" min="0" max="999"' })}
      <div class="tangzhike-field">
        <label class="tangzhike-field__label" for="tangzhike-form-category">所属分类 <span style="color:#d64545">*</span></label>
        <select class="tangzhike-input" id="tangzhike-form-category">${cateOptions}</select>
      </div>
      ${tangzhikeField('评分（0-5）', 'tangzhike-form-rating', row?.rating ?? 4.5, { type: 'number', required: true, attrs: 'step="0.1" min="0" max="5"' })}
      <div class="tangzhike-field tangzhike-field--full">
        <label class="tangzhike-field__label" for="tangzhike-form-cover">封面图 <span style="color:#d64545">*</span></label>
        <div class="tangzhike-upload-preview"><img id="tangzhike-cover-preview" src="${tangzhikeEsc(shopCover)}" alt="封面预览"></div>
        <select class="tangzhike-input" id="tangzhike-form-cover" aria-label="选择预置封面">${coverOptions}</select>
        <label class="tangzhike-field__label" for="tangzhike-form-upload">或从电脑上传图片</label>
        <input class="tangzhike-input tangzhike-upload-input" id="tangzhike-form-upload" type="file" accept=".jpg,.jpeg,.png,.webp,.gif,image/jpeg,image/png,image/webp,image/gif">
        <div class="tangzhike-hint" id="tangzhike-upload-status">支持 JPG、PNG、WebP、GIF，图片不超过 2MB</div>
      </div>
      <div class="tangzhike-field">
        <label class="tangzhike-field__label" for="tangzhike-form-status">上架状态</label>
        <select class="tangzhike-input" id="tangzhike-form-status">
          <option value="1" ${!row || Number(row.status) === 1 ? 'selected' : ''}>上架</option>
          <option value="0" ${row && Number(row.status) === 0 ? 'selected' : ''}>下架</option>
        </select>
      </div>
      ${tangzhikeField('地址', 'tangzhike-form-address', row?.address, { full: true, required: true })}
      ${tangzhikeField('营业时间', 'tangzhike-form-open', row?.open_time, { attrs: 'placeholder="10:00 - 21:30"' })}
      ${tangzhikeField('联系电话', 'tangzhike-form-phone', row?.phone, { attrs: 'maxlength="20"' })}
      ${tangzhikeField('标签（英文逗号分隔）', 'tangzhike-form-tags', row?.tags, { full: true, attrs: 'placeholder="麻辣鲜香,学生党最爱"' })}
      ${tangzhikeTextarea('一句话简介', 'tangzhike-form-intro', row?.intro, { rows: 2 })}
      ${tangzhikeTextarea('详情内容（空行分段）', 'tangzhike-form-detail', row?.detail, { rows: 6 })}`;
  }

  function tangzhikeBindShopUpload() {
    const select = document.getElementById('tangzhike-form-cover');
    const input = document.getElementById('tangzhike-form-upload');
    const preview = document.getElementById('tangzhike-cover-preview');
    const status = document.getElementById('tangzhike-upload-status');
    if (!TANGZHIKE_COVERS.includes(shopCover)) select.selectedIndex = -1;

    select.addEventListener('change', () => {
      shopCover = select.value;
      preview.src = shopCover;
      status.textContent = '已选择预置图片';
    });

    input.addEventListener('change', async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
        input.value = '';
        status.textContent = '仅支持 JPG、PNG、WebP、GIF 图片';
        return tangzhikeToast('请选择正确格式的图片', 'err');
      }
      if (file.size > 2 * 1024 * 1024) {
        input.value = '';
        status.textContent = '图片大小不能超过 2MB';
        return tangzhikeToast('图片大小不能超过 2MB', 'err');
      }

      const save = document.getElementById('tangzhike-modal-save');
      shopUploading = true;
      save.disabled = true;
      input.disabled = true;
      status.textContent = '正在读取并上传图片…';
      try {
        const data = await tangzhikeReadImage(file);
        const res = await tangzhikeApi.post('/api/admin/upload', { name: file.name, data }, { auth: true });
        shopCover = res.data.path;
        preview.src = shopCover;
        select.selectedIndex = -1;
        status.textContent = `上传成功：${file.name}`;
        tangzhikeToast(res.message || '上传成功', 'ok');
      } catch (error) {
        status.textContent = `上传失败：${error.message || '请重试'}`;
      } finally {
        shopUploading = false;
        save.disabled = false;
        input.disabled = false;
        input.value = '';
      }
    });
  }

  function tangzhikeReadImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('图片读取失败'));
      reader.readAsDataURL(file);
    });
  }

  function tangzhikeCategoryForm(row) {
    const iconOptions = TANGZHIKE_ICONS.map(
      (icon) => `<option value="${icon}" ${row && row.icon === icon ? 'selected' : ''}>${icon}</option>`
    ).join('');
    return `
      ${tangzhikeField('分类名称', 'tangzhike-form-cat-name', row?.name, { required: true, attrs: 'maxlength="10"' })}
      ${tangzhikeField('排序值', 'tangzhike-form-cat-sort', row?.sort ?? 0, { type: 'number', attrs: 'step="1"' })}
      <div class="tangzhike-field tangzhike-field--full">
        <label class="tangzhike-field__label" for="tangzhike-form-cat-icon">图标</label>
        <select class="tangzhike-input" id="tangzhike-form-cat-icon">${iconOptions}</select>
      </div>`;
  }

  function tangzhikeUserForm(row) {
    return `
      ${tangzhikeField('用户名', 'tangzhike-form-username', row?.username, { required: !row, attrs: `maxlength="16" ${row ? 'disabled' : ''}` })}
      ${tangzhikeField(row ? '重置密码（选填）' : '登录密码', 'tangzhike-form-password', '', { type: 'password', required: !row, hint: '6-20 位，含字母和数字' })}
      ${tangzhikeField('昵称', 'tangzhike-form-nickname', row?.nickname, { attrs: 'maxlength="12"' })}
      ${tangzhikeField('手机号', 'tangzhike-form-user-phone', row?.phone, { attrs: 'maxlength="11"' })}
      <div class="tangzhike-field tangzhike-field--full">
        <label class="tangzhike-field__label" for="tangzhike-form-role">角色</label>
        <select class="tangzhike-input" id="tangzhike-form-role">
          <option value="user" ${!row || row.role === 'user' ? 'selected' : ''}>普通用户</option>
          <option value="admin" ${row && row.role === 'admin' ? 'selected' : ''}>管理员</option>
        </select>
      </div>`;
  }

  async function tangzhikeReviewForm(row) {
    let shops = [];
    let users = [];
    try {
      const [shopRes, userRes] = await Promise.all([
        tangzhikeApi.get('/api/admin/shops?page=1&size=50'),
        tangzhikeApi.get('/api/admin/users?page=1&size=50')
      ]);
      shops = shopRes.data.list || [];
      users = userRes.data.list || [];
    } catch {
      /* 保底处理 */
    }
    const shopOptions = shops
      .map((item) => `<option value="${item.id}" ${row && Number(row.shop_id) === Number(item.id) ? 'selected' : ''}>${tangzhikeEsc(item.name)}</option>`)
      .join('');
    const userOptions = users
      .map((item) => `<option value="${item.id}" ${row && Number(row.user_id) === Number(item.id) ? 'selected' : ''}>${tangzhikeEsc(item.nickname || item.username)}</option>`)
      .join('');
    return `
      <div class="tangzhike-field">
        <label class="tangzhike-field__label" for="tangzhike-form-shop">店铺</label>
        <select class="tangzhike-input" id="tangzhike-form-shop" ${row ? 'disabled' : ''}>${shopOptions}</select>
      </div>
      <div class="tangzhike-field">
        <label class="tangzhike-field__label" for="tangzhike-form-user">用户</label>
        <select class="tangzhike-input" id="tangzhike-form-user" ${row ? 'disabled' : ''}>${userOptions}</select>
      </div>
      ${tangzhikeField('评分（1-5）', 'tangzhike-form-review-rating', row?.rating ?? 5, { type: 'number', attrs: 'min="1" max="5"' })}
      ${tangzhikeTextarea('评价内容', 'tangzhike-form-review-content', row?.content, { rows: 4, placeholder: '2-200 字' })}`;
  }

  async function tangzhikeSubmitForm(event) {
    event.preventDefault();
    const save = document.getElementById('tangzhike-modal-save');
    const isEdit = Boolean(modalRow);
    let payload = {};
    let url = '';
    let method = 'post';

    if (modalType === 'shops') {
      if (shopUploading) return tangzhikeToast('图片正在上传，请稍候', 'err');
      payload = {
        name: document.getElementById('tangzhike-form-name').value.trim(),
        category_id: document.getElementById('tangzhike-form-category').value,
        cover: shopCover,
        price: document.getElementById('tangzhike-form-price').value,
        rating: document.getElementById('tangzhike-form-rating').value,
        address: document.getElementById('tangzhike-form-address').value.trim(),
        open_time: document.getElementById('tangzhike-form-open').value.trim(),
        phone: document.getElementById('tangzhike-form-phone').value.trim(),
        tags: document.getElementById('tangzhike-form-tags').value.trim(),
        intro: document.getElementById('tangzhike-form-intro').value.trim(),
        detail: document.getElementById('tangzhike-form-detail').value.trim(),
        status: document.getElementById('tangzhike-form-status').value
      };
      if (!payload.name || !payload.address) return tangzhikeToast('请填写店铺名称与地址', 'err');
      if (!Number.isFinite(Number(payload.price)) || Number(payload.price) < 0) return tangzhikeToast('人均价格不正确', 'err');
      url = isEdit ? `/api/admin/shops/${modalRow.id}` : '/api/admin/shops';
      method = isEdit ? 'put' : 'post';
    } else if (modalType === 'categories') {
      payload = {
        name: document.getElementById('tangzhike-form-cat-name').value.trim(),
        icon: document.getElementById('tangzhike-form-cat-icon').value,
        sort: document.getElementById('tangzhike-form-cat-sort').value
      };
      if (!payload.name) return tangzhikeToast('请填写分类名称', 'err');
      url = isEdit ? `/api/admin/categories/${modalRow.id}` : '/api/admin/categories';
      method = isEdit ? 'put' : 'post';
    } else if (modalType === 'users') {
      payload = {
        username: document.getElementById('tangzhike-form-username').value.trim(),
        password: document.getElementById('tangzhike-form-password').value,
        nickname: document.getElementById('tangzhike-form-nickname').value.trim(),
        phone: document.getElementById('tangzhike-form-user-phone').value.trim(),
        role: document.getElementById('tangzhike-form-role').value
      };
      if (!isEdit && !payload.username) return tangzhikeToast('请填写用户名', 'err');
      if (!isEdit && !payload.password) return tangzhikeToast('请填写登录密码', 'err');
      url = isEdit ? `/api/admin/users/${modalRow.id}` : '/api/admin/users';
      method = isEdit ? 'put' : 'post';
    } else {
      payload = {
        shop_id: document.getElementById('tangzhike-form-shop').value,
        user_id: document.getElementById('tangzhike-form-user').value,
        rating: document.getElementById('tangzhike-form-review-rating').value,
        content: document.getElementById('tangzhike-form-review-content').value.trim()
      };
      if (!payload.content) return tangzhikeToast('请填写评价内容', 'err');
      url = isEdit ? `/api/admin/reviews/${modalRow.id}` : '/api/admin/reviews';
      method = isEdit ? 'put' : 'post';
    }

    tangzhikeButtonLoading(save, true);
    try {
      const res = method === 'put' ? await tangzhikeApi.put(url, payload) : await tangzhikeApi.post(url, payload);
      if (res.code !== 0) return;
      tangzhikeToast(isEdit ? '修改成功' : '新增成功', 'ok');
      document.getElementById('tangzhike-admin-modal').classList.remove('tangzhike-modal--open');
      if (modalType === 'categories') await tangzhikeLoadCategoriesCache();
      tangzhikeLoadSection(modalType);
      if (modalType === 'reviews') tangzhikeLoadDashboard();
    } catch {
      /* 请求层已提示 */
    } finally {
      tangzhikeButtonLoading(save, false);
    }
  }

  async function tangzhikeDeleteRow(type, row) {
    const names = {
      shops: row.name,
      categories: row.name,
      users: row.username,
      reviews: `#${row.id} 的评价`
    };
    if (!window.confirm(`确定删除「${names[type] || '该记录'}」吗？删除后不可恢复。`)) return;
    let url = '';
    if (type === 'shops') url = `/api/admin/shops/${row.id}`;
    if (type === 'categories') url = `/api/admin/categories/${row.id}`;
    if (type === 'users') url = `/api/admin/users/${row.id}`;
    if (type === 'reviews') url = `/api/admin/reviews/${row.id}`;
    try {
      const res = await tangzhikeApi.del(url);
      if (res.code !== 0) return;
      tangzhikeToast('删除成功', 'ok');
      if (type === 'categories') await tangzhikeLoadCategoriesCache();
      tangzhikeLoadSection(type);
      if (type === 'reviews' || type === 'shops') tangzhikeLoadDashboard();
    } catch {
      /* 请求层已提示 */
    }
  }
})();
