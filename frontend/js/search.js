/**
 * 味见校园 · 搜索页脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：关键词搜索、搜索历史（localStorage）、热门词、结果渲染
 */
(function tangzhikeSearchModule() {
  'use strict';

  const TANGZHIKE_HISTORY_KEY = 'tangzhike_search_history';
  const input = document.getElementById('tangzhike-search-input');
  const form = document.getElementById('tangzhike-search-form');
  const panel = document.getElementById('tangzhike-search-panel');
  const resultSection = document.getElementById('tangzhike-search-result');
  const resultList = document.getElementById('tangzhike-result-list');

  document.addEventListener('DOMContentLoaded', () => {
    tangzhikeRenderHistory();
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      tangzhikeSearch(input.value.trim());
    });
    document.getElementById('tangzhike-hot-words').querySelectorAll('[data-word]').forEach((button) => {
      button.addEventListener('click', () => {
        input.value = button.dataset.word;
        tangzhikeSearch(button.dataset.word);
      });
    });
    document.getElementById('tangzhike-history-clear').addEventListener('click', () => {
      localStorage.removeItem(TANGZHIKE_HISTORY_KEY);
      tangzhikeRenderHistory();
      tangzhikeToast('搜索历史已清空', 'ok');
    });

    const kw = tangzhikeQuery('kw');
    if (kw) {
      input.value = kw;
      tangzhikeSearch(kw);
    }
  });

  function tangzhikeReadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(TANGZHIKE_HISTORY_KEY) || '[]');
      return Array.isArray(list) ? list.slice(0, 8) : [];
    } catch {
      return [];
    }
  }

  function tangzhikeSaveHistory(keyword) {
    const list = tangzhikeReadHistory().filter((item) => item !== keyword);
    list.unshift(keyword);
    localStorage.setItem(TANGZHIKE_HISTORY_KEY, JSON.stringify(list.slice(0, 8)));
  }

  function tangzhikeRenderHistory() {
    const list = tangzhikeReadHistory();
    const head = document.getElementById('tangzhike-history-head');
    const box = document.getElementById('tangzhike-history-chips');
    if (!list.length) {
      head.hidden = true;
      box.innerHTML = '';
      return;
    }
    head.hidden = false;
    box.innerHTML = list
      .map((item) => `<button type="button" class="tangzhike-chip" data-word="${tangzhikeEsc(item)}">${tangzhikeEsc(item)}</button>`)
      .join('');
    box.querySelectorAll('[data-word]').forEach((button) => {
      button.addEventListener('click', () => {
        input.value = button.dataset.word;
        tangzhikeSearch(button.dataset.word);
      });
    });
  }

  async function tangzhikeSearch(keyword) {
    if (!keyword) {
      tangzhikeToast('先输入想吃的关键词', 'err');
      input.focus();
      return;
    }
    input.value = keyword;
    tangzhikeSaveHistory(keyword);
    tangzhikeRenderHistory();

    panel.hidden = true;
    resultSection.hidden = false;
    document.getElementById('tangzhike-result-count').textContent = '搜索中…';
    resultList.innerHTML = tangzhikeSkeletonHtml(3, 124);
    history.replaceState(null, '', `search.html?kw=${encodeURIComponent(keyword)}`);

    try {
      const res = await tangzhikeApi.get(`/api/shops/search?kw=${encodeURIComponent(keyword)}&page=1&size=20`, { quiet: true });
      const list = res.data.list || [];
      document.getElementById('tangzhike-result-count').textContent = `「${keyword}」共 ${res.data.total || 0} 家`;
      if (!list.length) {
        resultList.innerHTML = `${tangzhikeEmptyHtml('没有搜到相关店铺', '试试“麻辣烫”“奶茶”这些关键词')}
          <button type="button" class="tangzhike-btn tangzhike-btn--ghost tangzhike-btn--block tangzhike-btn--sm" id="tangzhike-back-hot">看看热门搜索</button>`;
        const back = document.getElementById('tangzhike-back-hot');
        if (back) {
          back.addEventListener('click', () => {
            resultSection.hidden = true;
            panel.hidden = false;
            input.value = '';
            history.replaceState(null, '', 'search.html');
          });
        }
        return;
      }
      resultList.innerHTML = list.map((shop, index) => tangzhikeRowCardHtml(shop, index)).join('');
    } catch {
      document.getElementById('tangzhike-result-count').textContent = '搜索失败';
      resultList.innerHTML = tangzhikeEmptyHtml('搜索失败', '请确认后端服务已启动后重试');
    }
  }
})();
