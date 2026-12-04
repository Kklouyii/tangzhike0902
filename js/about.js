/**
 * 味见校园 · 关于页脚本
 * 姓名：张同学    学号：2026xxxxxx    时间：2026-12-03
 * 功能：FAQ 手风琴（max-height 过渡动画）
 */
(function zhangAboutModule() {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const items = Array.from(document.querySelectorAll('#zhang-accordion .zhang-accordion__item'));

    const closeAll = () => {
      items.forEach((item) => {
        item.classList.remove('zhang-accordion__item--open');
        const body = item.querySelector('.zhang-accordion__body');
        const head = item.querySelector('.zhang-accordion__head');
        if (body) body.style.maxHeight = '0px';
        if (head) head.setAttribute('aria-expanded', 'false');
      });
    };

    items.forEach((item, index) => {
      const head = item.querySelector('.zhang-accordion__head');
      const body = item.querySelector('.zhang-accordion__body');
      head.addEventListener('click', () => {
        const isOpen = item.classList.contains('zhang-accordion__item--open');
        closeAll();
        if (!isOpen) {
          item.classList.add('zhang-accordion__item--open');
          body.style.maxHeight = `${body.scrollHeight}px`;
          head.setAttribute('aria-expanded', 'true');
        }
      });
      if (index === 0) {
        item.classList.add('zhang-accordion__item--open');
        body.style.maxHeight = `${body.scrollHeight}px`;
        head.setAttribute('aria-expanded', 'true');
      } else {
        head.setAttribute('aria-expanded', 'false');
      }
    });

    window.addEventListener('resize', () => {
      const open = items.find((item) => item.classList.contains('zhang-accordion__item--open'));
      if (open) {
        const body = open.querySelector('.zhang-accordion__body');
        body.style.maxHeight = `${body.scrollHeight}px`;
      }
    });
  });
})();
