/**
 * 味见校园 · 搜索页脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：关键词搜索、搜索历史（localStorage）、热门词、结果渲染
 */
(function zhangSearchModule() {
  'use strict';

  const ZHANG_HISTORY_KEY = 'zhang_search_history';
  const input = document.getElementById('zhang-search-input');
  const form = document.getElementById('zhang-search-form');
  const panel = document.getElementById('zhang-search-panel');
  const resultSection = document.getElementById('zhang-search-result');
  const resultList = document.getElementById('zhang-result-list');

  document.addEventListener('DOMContentLoaded', () => {
    zhangRenderHistory();
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      zhangSearch(input.value.trim());
    });
    document.getElementById('zhang-hot-words').querySelectorAll('[data-word]').forEach((button) => {
      button.addEventListener('click', () => {
        input.value = button.dataset.word;
        zhangSearch(button.dataset.word);
      });
    });
    document.getElementById('zhang-history-clear').addEventListener('click', () => {
      localStorage.removeItem(ZHANG_HISTORY_KEY);
      zhangRenderHistory();
      zhangToast('搜索历史已清空', 'ok');
    });

    const kw = zhangQuery('kw');
    if (kw) {
      input.value = kw;
      zhangSearch(kw);
    }
  });

  function zhangReadHistory() {
    try {
      const list = JSON.parse(localStorage.getItem(ZHANG_HISTORY_KEY) || '[]');
      return Array.isArray(list) ? list.slice(0, 8) : [];
    } catch {
      return [];
    }
  }

  function zhangSaveHistory(keyword) {
    const list = zhangReadHistory().filter((item) => item !== keyword);
    list.unshift(keyword);
    localStorage.setItem(ZHANG_HISTORY_KEY, JSON.stringify(list.slice(0, 8)));
  }

  function zhangRenderHistory() {
    const list = zhangReadHistory();
    const head = document.getElementById('zhang-history-head');
    const box = document.getElementById('zhang-history-chips');
    if (!list.length) {
      head.hidden = true;
      box.innerHTML = '';
      return;
    }
    head.hidden = false;
    box.innerHTML = list
      .map((item) => `<button type="button" class="zhang-chip" data-word="${zhangEsc(item)}">${zhangEsc(item)}</button>`)
      .join('');
    box.querySelectorAll('[data-word]').forEach((button) => {
      button.addEventListener('click', () => {
        input.value = button.dataset.word;
        zhangSearch(button.dataset.word);
      });
    });
  }

  async function zhangSearch(keyword) {
    if (!keyword) {
      zhangToast('先输入想吃的关键词', 'err');
      input.focus();
      return;
    }
    input.value = keyword;
    zhangSaveHistory(keyword);
    zhangRenderHistory();

    panel.hidden = true;
    resultSection.hidden = false;
    document.getElementById('zhang-result-count').textContent = '搜索中…';
    resultList.innerHTML = zhangSkeletonHtml(3, 124);
    history.replaceState(null, '', `search.html?kw=${encodeURIComponent(keyword)}`);

    try {
      const res = await zhangApi.get(`/api/shops/search?kw=${encodeURIComponent(keyword)}&page=1&size=20`, { quiet: true });
      const list = res.data.list || [];
      document.getElementById('zhang-result-count').textContent = `「${keyword}」共 ${res.data.total || 0} 家`;
      if (!list.length) {
        resultList.innerHTML = `${zhangEmptyHtml('没有搜到相关店铺', '试试“麻辣烫”“奶茶”这些关键词')}
          <button type="button" class="zhang-btn zhang-btn--ghost zhang-btn--block zhang-btn--sm" id="zhang-back-hot">看看热门搜索</button>`;
        const back = document.getElementById('zhang-back-hot');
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
      resultList.innerHTML = list.map((shop, index) => zhangRowCardHtml(shop, index)).join('');
    } catch {
      document.getElementById('zhang-result-count').textContent = '搜索失败';
      resultList.innerHTML = zhangEmptyHtml('搜索失败', '请确认后端服务已启动后重试');
    }
  }
})();
