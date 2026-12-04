/**
 * 味见校园 · 后台管理脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：登录校验、仪表盘图表、四个实体的增删改查、搜索与分页
 */
(function zhangAdminModule() {
  'use strict';

  const loginUser = zhangApi.user();
  if (!zhangApi.token() || !loginUser || loginUser.role !== 'admin') {
    location.replace('login.html?redirect=admin.html');
    return;
  }

  const ZHANG_PAGE_SIZE = 8;
  const ZHANG_COVERS = [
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
  const ZHANG_TITLES = {
    dashboard: ['仪表盘', '数据来自统计接口，图表实时渲染'],
    shops: ['店铺管理', '维护前台列表与详情的主要内容，支持搜索与分页'],
    categories: ['分类管理', '分类会展示在前台首页导航与筛选栏'],
    users: ['用户管理', '密码只保存 scrypt 加盐哈希，不会明文返回'],
    reviews: ['评价管理', '评价会展示在详情页，并驱动仪表盘趋势图']
  };
  const ZHANG_ICONS = ['icon-rice', 'icon-noodle', 'icon-bbq', 'icon-drink', 'icon-light', 'icon-cate'];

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
  const charts = {};

  document.addEventListener('DOMContentLoaded', () => {
    zhangRenderIdentity();
    zhangBindNav();
    zhangBindToolbars();
    zhangBindModal();
    zhangLoadDashboard();
    zhangLoadCategoriesCache();
  });

  function zhangRenderIdentity() {
    const name = loginUser.nickname || loginUser.username;
    document.getElementById('zhang-admin-nickname').textContent = name;
    document.getElementById('zhang-admin-username').textContent = name;
    document.getElementById('zhang-admin-avatar').textContent = String(name).slice(0, 1);
    document.getElementById('zhang-admin-logout').addEventListener('click', () => {
      zhangApi.clearAuth();
      location.href = 'login.html';
    });
  }

  function zhangBindNav() {
    document.querySelectorAll('#zhang-admin-nav button').forEach((button) => {
      button.addEventListener('click', () => zhangSwitchSection(button.dataset.section));
    });
  }

  function zhangSwitchSection(section) {
    state.section = section;
    document.querySelectorAll('#zhang-admin-nav button').forEach((button) => {
      button.classList.toggle('zhang-admin-nav--active', button.dataset.section === section);
    });
    document.querySelectorAll('.zhang-admin-section').forEach((item) => {
      item.classList.toggle('zhang-admin-section--active', item.dataset.section === section);
    });
    const [title, subtitle] = ZHANG_TITLES[section] || ['', ''];
    document.getElementById('zhang-admin-title').textContent = title;
    document.getElementById('zhang-admin-subtitle').textContent = subtitle;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (section === 'dashboard') zhangLoadDashboard();
    if (section === 'shops') zhangLoadShops();
    if (section === 'categories') zhangLoadCategories();
    if (section === 'users') zhangLoadUsers();
    if (section === 'reviews') zhangLoadReviews();
  }

  function zhangBindToolbars() {
    const map = [
      ['shops', 'zhang-shops-kw', 'zhang-shops-add'],
      ['categories', 'zhang-categories-kw', 'zhang-categories-add'],
      ['users', 'zhang-users-kw', 'zhang-users-add'],
      ['reviews', 'zhang-reviews-kw', 'zhang-reviews-add']
    ];
    map.forEach(([type, kwId, addId]) => {
      const kw = document.getElementById(kwId);
      kw.addEventListener(
        'input',
        zhangDebounce(() => {
          state[type].kw = kw.value.trim();
          state[type].page = 1;
          zhangLoadSection(type);
        }, 350)
      );
      document.getElementById(addId).addEventListener('click', () => zhangOpenModal(type, null));
      document.getElementById(`zhang-${type}-body`).addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const row = state[type].rows.get(Number(button.dataset.id));
        if (!row) return;
        if (button.dataset.action === 'edit') zhangOpenModal(type, row);
        if (button.dataset.action === 'delete') zhangDeleteRow(type, row);
      });
    });
  }

  function zhangLoadSection(type) {
    if (type === 'shops') zhangLoadShops();
    if (type === 'categories') zhangLoadCategories();
    if (type === 'users') zhangLoadUsers();
    if (type === 'reviews') zhangLoadReviews();
  }

  // ---------------- 仪表盘 ----------------
  async function zhangLoadDashboard() {
    try {
      const res = await zhangApi.get('/api/admin/overview');
      const data = res.data;
      document.getElementById('zhang-ov-shops').textContent = String(data.shopCount);
      document.getElementById('zhang-ov-users').textContent = String(data.userCount);
      document.getElementById('zhang-ov-reviews').textContent = String(data.reviewCount);
      document.getElementById('zhang-ov-views').textContent = zhangFmtViews(data.viewsTotal);
      document.getElementById('zhang-ov-rating').textContent = `平均评分 ${Number(data.avgRating || 0).toFixed(1)}`;
      zhangRenderCharts(data);
      zhangRenderTopShops(data.topShops || []);
    } catch {
      zhangToast('统计数据加载失败', 'err');
    }
  }

  function zhangRenderCharts(data) {
    const categoryEl = document.getElementById('zhang-chart-category');
    const trendEl = document.getElementById('zhang-chart-trend');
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

  function zhangRenderTopShops(list) {
    document.getElementById('zhang-admin-topshops').innerHTML = list
      .map(
        (shop, index) => `
        <div class="zhang-admin-toprow">
          <span class="zhang-admin-toprow__no">${index + 1}</span>
          <strong>${zhangEsc(shop.name)}</strong>
          <span>${zhangFmtViews(shop.views)} 浏览</span>
        </div>`
      )
      .join('');
  }

  // ---------------- 店铺 ----------------
  async function zhangLoadShops() {
    const body = document.getElementById('zhang-shops-body');
    body.innerHTML = '<tr><td colspan="8">加载中…</td></tr>';
    const { page, kw } = state.shops;
    try {
      const res = await zhangApi.get(`/api/admin/shops?page=${page}&size=${ZHANG_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.shops.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.shops.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><img class="zhang-table__thumb" src="${zhangEsc(row.cover)}" alt="${zhangEsc(row.name)}"></td>
            <td><span class="zhang-table__name">${zhangEsc(row.name)}</span></td>
            <td>${zhangEsc(row.category_name || '—')}</td>
            <td>¥${zhangPrice(row.price)}</td>
            <td>${Number(row.rating).toFixed(1)}</td>
            <td><span class="zhang-badge ${row.status ? 'zhang-badge--on' : 'zhang-badge--off'}">${row.status ? '上架' : '下架'}</span></td>
            <td>
              <div class="zhang-table__actions">
                <button type="button" class="zhang-table__btn" data-action="edit" data-id="${row.id}">${zhangIcon('edit', 'zhang-icon--sm')}编辑</button>
                <button type="button" class="zhang-table__btn zhang-table__btn--danger" data-action="delete" data-id="${row.id}">${zhangIcon('trash', 'zhang-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="8" style="text-align:center;padding:26px;color:#8c7869">没有找到店铺</td></tr>';
      zhangRenderPager('zhang-shops-pager', data, (pageNo) => {
        state.shops.page = pageNo;
        zhangLoadShops();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="8">加载失败</td></tr>';
    }
  }

  // ---------------- 分类 ----------------
  async function zhangLoadCategories() {
    const body = document.getElementById('zhang-categories-body');
    body.innerHTML = '<tr><td colspan="6">加载中…</td></tr>';
    const { page, kw } = state.categories;
    try {
      const res = await zhangApi.get(`/api/admin/categories?page=${page}&size=${ZHANG_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.categories.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.categories.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><span class="zhang-table__name">${zhangEsc(row.name)}</span></td>
            <td>${zhangEsc(row.icon || '')}</td>
            <td>${row.sort}</td>
            <td>${row.shop_count}</td>
            <td>
              <div class="zhang-table__actions">
                <button type="button" class="zhang-table__btn" data-action="edit" data-id="${row.id}">${zhangIcon('edit', 'zhang-icon--sm')}编辑</button>
                <button type="button" class="zhang-table__btn zhang-table__btn--danger" data-action="delete" data-id="${row.id}">${zhangIcon('trash', 'zhang-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="6" style="text-align:center;padding:26px;color:#8c7869">没有找到分类</td></tr>';
      zhangRenderPager('zhang-categories-pager', data, (pageNo) => {
        state.categories.page = pageNo;
        zhangLoadCategories();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="6">加载失败</td></tr>';
    }
  }

  async function zhangLoadCategoriesCache() {
    try {
      const res = await zhangApi.get('/api/admin/categories?page=1&size=50');
      categoriesCache = res.data.list || [];
    } catch {
      categoriesCache = [];
    }
  }

  // ---------------- 用户 ----------------
  async function zhangLoadUsers() {
    const body = document.getElementById('zhang-users-body');
    body.innerHTML = '<tr><td colspan="8">加载中…</td></tr>';
    const { page, kw } = state.users;
    try {
      const res = await zhangApi.get(`/api/admin/users?page=${page}&size=${ZHANG_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.users.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.users.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td><span class="zhang-table__name">${zhangEsc(row.username)}</span></td>
            <td>${zhangEsc(row.nickname || '—')}</td>
            <td>${zhangEsc(row.phone || '—')}</td>
            <td><span class="zhang-badge ${row.role === 'admin' ? 'zhang-badge--admin' : 'zhang-badge--user'}">${row.role === 'admin' ? '管理员' : '用户'}</span></td>
            <td>${row.review_count}</td>
            <td>${zhangEsc(String(row.created_at || '').slice(0, 10))}</td>
            <td>
              <div class="zhang-table__actions">
                <button type="button" class="zhang-table__btn" data-action="edit" data-id="${row.id}">${zhangIcon('edit', 'zhang-icon--sm')}编辑</button>
                <button type="button" class="zhang-table__btn zhang-table__btn--danger" data-action="delete" data-id="${row.id}">${zhangIcon('trash', 'zhang-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="8" style="text-align:center;padding:26px;color:#8c7869">没有找到用户</td></tr>';
      zhangRenderPager('zhang-users-pager', data, (pageNo) => {
        state.users.page = pageNo;
        zhangLoadUsers();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="8">加载失败</td></tr>';
    }
  }

  // ---------------- 评价 ----------------
  async function zhangLoadReviews() {
    const body = document.getElementById('zhang-reviews-body');
    body.innerHTML = '<tr><td colspan="7">加载中…</td></tr>';
    const { page, kw } = state.reviews;
    try {
      const res = await zhangApi.get(`/api/admin/reviews?page=${page}&size=${ZHANG_PAGE_SIZE}&kw=${encodeURIComponent(kw)}`);
      const data = res.data;
      state.reviews.rows.clear();
      body.innerHTML = (data.list || [])
        .map((row) => {
          state.reviews.rows.set(Number(row.id), row);
          return `<tr>
            <td>${row.id}</td>
            <td>${zhangEsc(row.shop_name)}</td>
            <td>${zhangEsc(row.nickname || row.username)}</td>
            <td>${Number(row.rating)} 星</td>
            <td title="${zhangEsc(row.content)}"><span class="zhang-table__content">${zhangEsc(row.content)}</span></td>
            <td>${zhangEsc(String(row.created_at || '').slice(0, 10))}</td>
            <td>
              <div class="zhang-table__actions">
                <button type="button" class="zhang-table__btn" data-action="edit" data-id="${row.id}">${zhangIcon('edit', 'zhang-icon--sm')}编辑</button>
                <button type="button" class="zhang-table__btn zhang-table__btn--danger" data-action="delete" data-id="${row.id}">${zhangIcon('trash', 'zhang-icon--sm')}删除</button>
              </div>
            </td>
          </tr>`;
        })
        .join('') || '<tr><td colspan="7" style="text-align:center;padding:26px;color:#8c7869">没有找到评价</td></tr>';
      zhangRenderPager('zhang-reviews-pager', data, (pageNo) => {
        state.reviews.page = pageNo;
        zhangLoadReviews();
      });
    } catch {
      body.innerHTML = '<tr><td colspan="7">加载失败</td></tr>';
    }
  }

  // ---------------- 分页组件 ----------------
  function zhangRenderPager(id, data, onChange) {
    const box = document.getElementById(id);
    const pages = Math.max(1, Math.ceil((data.total || 0) / (data.size || ZHANG_PAGE_SIZE)));
    const current = data.page || 1;
    if (pages <= 1) {
      box.innerHTML = `<span class="zhang-pagination__info">共 ${data.total || 0} 条</span>`;
      return;
    }
    const numbers = [];
    for (let i = 1; i <= pages; i += 1) {
      if (pages <= 7 || i === 1 || i === pages || Math.abs(i - current) <= 1) numbers.push(i);
      else if (numbers[numbers.length - 1] !== '…') numbers.push('…');
    }
    box.innerHTML = `<span class="zhang-pagination__info">共 ${data.total} 条 · 第 ${current}/${pages} 页</span>
      <button type="button" data-page="${current - 1}" ${current === 1 ? 'disabled' : ''}>上一页</button>
      ${numbers
        .map((item) =>
          item === '…'
            ? '<span style="padding:0 4px;color:#8c7869">…</span>'
            : `<button type="button" data-page="${item}" class="${item === current ? 'zhang-pagination--active' : ''}">${item}</button>`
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
  function zhangBindModal() {
    const modal = document.getElementById('zhang-admin-modal');
    const close = () => modal.classList.remove('zhang-modal--open');
    document.getElementById('zhang-modal-close').addEventListener('click', close);
    document.getElementById('zhang-modal-cancel').addEventListener('click', close);
    modal.addEventListener('click', (event) => {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
    document.getElementById('zhang-admin-form').addEventListener('submit', zhangSubmitForm);
  }

  async function zhangOpenModal(type, row) {
    modalType = type;
    modalRow = row;
    const isEdit = Boolean(row);
    const modal = document.getElementById('zhang-admin-modal');
    const body = document.getElementById('zhang-admin-form-body');
    document.getElementById('zhang-modal-title').textContent = `${isEdit ? '编辑' : '新增'}${ZHANG_TITLES[type][0].replace('管理', '')}`;
    document.getElementById('zhang-modal-save').disabled = false;

    if (type === 'shops') {
      if (!categoriesCache.length) await zhangLoadCategoriesCache();
      body.innerHTML = zhangShopForm(row);
    } else if (type === 'categories') {
      body.innerHTML = zhangCategoryForm(row);
    } else if (type === 'users') {
      body.innerHTML = zhangUserForm(row);
    } else {
      body.innerHTML = '<div class="zhang-field zhang-field--full">正在加载可选项…</div>';
      body.innerHTML = await zhangReviewForm(row);
    }
    modal.classList.add('zhang-modal--open');
  }

  function zhangField(label, id, value, options = {}) {
    const { type = 'text', full = false, required = false, hint = '', attrs = '' } = options;
    return `<div class="zhang-field${full ? ' zhang-field--full' : ''}">
      <label class="zhang-field__label" for="${id}">${label}${required ? ' <span style="color:#d64545">*</span>' : ''}</label>
      <input class="zhang-input" id="${id}" type="${type}" value="${zhangEsc(value ?? '')}" ${attrs}>
      ${hint ? `<div class="zhang-hint">${hint}</div>` : ''}
    </div>`;
  }

  function zhangTextarea(label, id, value, options = {}) {
    const { full = true, rows = 4, placeholder = '' } = options;
    return `<div class="zhang-field${full ? ' zhang-field--full' : ''}">
      <label class="zhang-field__label" for="${id}">${label}</label>
      <textarea class="zhang-textarea" id="${id}" rows="${rows}" placeholder="${zhangEsc(placeholder)}">${zhangEsc(value ?? '')}</textarea>
    </div>`;
  }

  function zhangShopForm(row) {
    const coverOptions = ZHANG_COVERS.map(
      (cover) => `<option value="${cover}" ${row && row.cover === cover ? 'selected' : ''}>${cover.replace('images/', '')}</option>`
    ).join('');
    const cateOptions = categoriesCache
      .map((item) => `<option value="${item.id}" ${row && Number(row.category_id) === Number(item.id) ? 'selected' : ''}>${zhangEsc(item.name)}</option>`)
      .join('');
    return `
      ${zhangField('店铺名称', 'zhang-form-name', row?.name, { required: true, attrs: 'maxlength="30"' })}
      ${zhangField('人均价格（元）', 'zhang-form-price', row?.price ?? 20, { type: 'number', required: true, attrs: 'step="0.1" min="0" max="999"' })}
      <div class="zhang-field">
        <label class="zhang-field__label" for="zhang-form-category">所属分类 <span style="color:#d64545">*</span></label>
        <select class="zhang-input" id="zhang-form-category">${cateOptions}</select>
      </div>
      ${zhangField('评分（0-5）', 'zhang-form-rating', row?.rating ?? 4.5, { type: 'number', required: true, attrs: 'step="0.1" min="0" max="5"' })}
      <div class="zhang-field">
        <label class="zhang-field__label" for="zhang-form-cover">封面图</label>
        <select class="zhang-input" id="zhang-form-cover">${coverOptions}</select>
      </div>
      <div class="zhang-field">
        <label class="zhang-field__label" for="zhang-form-status">上架状态</label>
        <select class="zhang-input" id="zhang-form-status">
          <option value="1" ${!row || Number(row.status) === 1 ? 'selected' : ''}>上架</option>
          <option value="0" ${row && Number(row.status) === 0 ? 'selected' : ''}>下架</option>
        </select>
      </div>
      ${zhangField('地址', 'zhang-form-address', row?.address, { full: true, required: true })}
      ${zhangField('营业时间', 'zhang-form-open', row?.open_time, { attrs: 'placeholder="10:00 - 21:30"' })}
      ${zhangField('联系电话', 'zhang-form-phone', row?.phone, { attrs: 'maxlength="20"' })}
      ${zhangField('标签（英文逗号分隔）', 'zhang-form-tags', row?.tags, { full: true, attrs: 'placeholder="麻辣鲜香,学生党最爱"' })}
      ${zhangTextarea('一句话简介', 'zhang-form-intro', row?.intro, { rows: 2 })}
      ${zhangTextarea('详情内容（空行分段）', 'zhang-form-detail', row?.detail, { rows: 6 })}`;
  }

  function zhangCategoryForm(row) {
    const iconOptions = ZHANG_ICONS.map(
      (icon) => `<option value="${icon}" ${row && row.icon === icon ? 'selected' : ''}>${icon}</option>`
    ).join('');
    return `
      ${zhangField('分类名称', 'zhang-form-cat-name', row?.name, { required: true, attrs: 'maxlength="10"' })}
      ${zhangField('排序值', 'zhang-form-cat-sort', row?.sort ?? 0, { type: 'number', attrs: 'step="1"' })}
      <div class="zhang-field zhang-field--full">
        <label class="zhang-field__label" for="zhang-form-cat-icon">图标</label>
        <select class="zhang-input" id="zhang-form-cat-icon">${iconOptions}</select>
      </div>`;
  }

  function zhangUserForm(row) {
    return `
      ${zhangField('用户名', 'zhang-form-username', row?.username, { required: !row, attrs: `maxlength="16" ${row ? 'disabled' : ''}` })}
      ${zhangField(row ? '重置密码（选填）' : '登录密码', 'zhang-form-password', '', { type: 'password', required: !row, hint: '6-20 位，含字母和数字' })}
      ${zhangField('昵称', 'zhang-form-nickname', row?.nickname, { attrs: 'maxlength="12"' })}
      ${zhangField('手机号', 'zhang-form-user-phone', row?.phone, { attrs: 'maxlength="11"' })}
      <div class="zhang-field zhang-field--full">
        <label class="zhang-field__label" for="zhang-form-role">角色</label>
        <select class="zhang-input" id="zhang-form-role">
          <option value="user" ${!row || row.role === 'user' ? 'selected' : ''}>普通用户</option>
          <option value="admin" ${row && row.role === 'admin' ? 'selected' : ''}>管理员</option>
        </select>
      </div>`;
  }

  async function zhangReviewForm(row) {
    let shops = [];
    let users = [];
    try {
      const [shopRes, userRes] = await Promise.all([
        zhangApi.get('/api/admin/shops?page=1&size=50'),
        zhangApi.get('/api/admin/users?page=1&size=50')
      ]);
      shops = shopRes.data.list || [];
      users = userRes.data.list || [];
    } catch {
      /* 保底处理 */
    }
    const shopOptions = shops
      .map((item) => `<option value="${item.id}" ${row && Number(row.shop_id) === Number(item.id) ? 'selected' : ''}>${zhangEsc(item.name)}</option>`)
      .join('');
    const userOptions = users
      .map((item) => `<option value="${item.id}" ${row && Number(row.user_id) === Number(item.id) ? 'selected' : ''}>${zhangEsc(item.nickname || item.username)}</option>`)
      .join('');
    return `
      <div class="zhang-field">
        <label class="zhang-field__label" for="zhang-form-shop">店铺</label>
        <select class="zhang-input" id="zhang-form-shop" ${row ? 'disabled' : ''}>${shopOptions}</select>
      </div>
      <div class="zhang-field">
        <label class="zhang-field__label" for="zhang-form-user">用户</label>
        <select class="zhang-input" id="zhang-form-user" ${row ? 'disabled' : ''}>${userOptions}</select>
      </div>
      ${zhangField('评分（1-5）', 'zhang-form-review-rating', row?.rating ?? 5, { type: 'number', attrs: 'min="1" max="5"' })}
      ${zhangTextarea('评价内容', 'zhang-form-review-content', row?.content, { rows: 4, placeholder: '2-200 字' })}`;
  }

  async function zhangSubmitForm(event) {
    event.preventDefault();
    const save = document.getElementById('zhang-modal-save');
    const isEdit = Boolean(modalRow);
    let payload = {};
    let url = '';
    let method = 'post';

    if (modalType === 'shops') {
      payload = {
        name: document.getElementById('zhang-form-name').value.trim(),
        category_id: document.getElementById('zhang-form-category').value,
        cover: document.getElementById('zhang-form-cover').value,
        price: document.getElementById('zhang-form-price').value,
        rating: document.getElementById('zhang-form-rating').value,
        address: document.getElementById('zhang-form-address').value.trim(),
        open_time: document.getElementById('zhang-form-open').value.trim(),
        phone: document.getElementById('zhang-form-phone').value.trim(),
        tags: document.getElementById('zhang-form-tags').value.trim(),
        intro: document.getElementById('zhang-form-intro').value.trim(),
        detail: document.getElementById('zhang-form-detail').value.trim(),
        status: document.getElementById('zhang-form-status').value
      };
      if (!payload.name || !payload.address) return zhangToast('请填写店铺名称与地址', 'err');
      if (!Number.isFinite(Number(payload.price)) || Number(payload.price) < 0) return zhangToast('人均价格不正确', 'err');
      url = isEdit ? `/api/admin/shops/${modalRow.id}` : '/api/admin/shops';
      method = isEdit ? 'put' : 'post';
    } else if (modalType === 'categories') {
      payload = {
        name: document.getElementById('zhang-form-cat-name').value.trim(),
        icon: document.getElementById('zhang-form-cat-icon').value,
        sort: document.getElementById('zhang-form-cat-sort').value
      };
      if (!payload.name) return zhangToast('请填写分类名称', 'err');
      url = isEdit ? `/api/admin/categories/${modalRow.id}` : '/api/admin/categories';
      method = isEdit ? 'put' : 'post';
    } else if (modalType === 'users') {
      payload = {
        username: document.getElementById('zhang-form-username').value.trim(),
        password: document.getElementById('zhang-form-password').value,
        nickname: document.getElementById('zhang-form-nickname').value.trim(),
        phone: document.getElementById('zhang-form-user-phone').value.trim(),
        role: document.getElementById('zhang-form-role').value
      };
      if (!isEdit && !payload.username) return zhangToast('请填写用户名', 'err');
      if (!isEdit && !payload.password) return zhangToast('请填写登录密码', 'err');
      url = isEdit ? `/api/admin/users/${modalRow.id}` : '/api/admin/users';
      method = isEdit ? 'put' : 'post';
    } else {
      payload = {
        shop_id: document.getElementById('zhang-form-shop').value,
        user_id: document.getElementById('zhang-form-user').value,
        rating: document.getElementById('zhang-form-review-rating').value,
        content: document.getElementById('zhang-form-review-content').value.trim()
      };
      if (!payload.content) return zhangToast('请填写评价内容', 'err');
      url = isEdit ? `/api/admin/reviews/${modalRow.id}` : '/api/admin/reviews';
      method = isEdit ? 'put' : 'post';
    }

    zhangButtonLoading(save, true);
    try {
      const res = method === 'put' ? await zhangApi.put(url, payload) : await zhangApi.post(url, payload);
      if (res.code !== 0) return;
      zhangToast(isEdit ? '修改成功' : '新增成功', 'ok');
      document.getElementById('zhang-admin-modal').classList.remove('zhang-modal--open');
      if (modalType === 'categories') await zhangLoadCategoriesCache();
      zhangLoadSection(modalType);
      if (modalType === 'reviews') zhangLoadDashboard();
    } catch {
      /* 请求层已提示 */
    } finally {
      zhangButtonLoading(save, false);
    }
  }

  async function zhangDeleteRow(type, row) {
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
      const res = await zhangApi.del(url);
      if (res.code !== 0) return;
      zhangToast('删除成功', 'ok');
      if (type === 'categories') await zhangLoadCategoriesCache();
      zhangLoadSection(type);
      if (type === 'reviews' || type === 'shops') zhangLoadDashboard();
    } catch {
      /* 请求层已提示 */
    }
  }
})();
