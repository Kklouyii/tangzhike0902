/**
 * 味见校园 · 关于页脚本
 * 姓名：汤智科    学号：24001010902    时间：2026-12-03
 * 功能：FAQ 手风琴（max-height 过渡动画）
 */
(function tangzhikeAboutModule() {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const items = Array.from(document.querySelectorAll('#tangzhike-accordion .tangzhike-accordion__item'));

    const closeAll = () => {
      items.forEach((item) => {
        item.classList.remove('tangzhike-accordion__item--open');
        const body = item.querySelector('.tangzhike-accordion__body');
        const head = item.querySelector('.tangzhike-accordion__head');
        if (body) body.style.maxHeight = '0px';
        if (head) head.setAttribute('aria-expanded', 'false');
      });
    };

    items.forEach((item, index) => {
      const head = item.querySelector('.tangzhike-accordion__head');
      const body = item.querySelector('.tangzhike-accordion__body');
      head.addEventListener('click', () => {
        const isOpen = item.classList.contains('tangzhike-accordion__item--open');
        closeAll();
        if (!isOpen) {
          item.classList.add('tangzhike-accordion__item--open');
          body.style.maxHeight = `${body.scrollHeight}px`;
          head.setAttribute('aria-expanded', 'true');
        }
      });
      if (index === 0) {
        item.classList.add('tangzhike-accordion__item--open');
        body.style.maxHeight = `${body.scrollHeight}px`;
        head.setAttribute('aria-expanded', 'true');
      } else {
        head.setAttribute('aria-expanded', 'false');
      }
    });

    window.addEventListener('resize', () => {
      const open = items.find((item) => item.classList.contains('tangzhike-accordion__item--open'));
      if (open) {
        const body = open.querySelector('.tangzhike-accordion__body');
        body.style.maxHeight = `${body.scrollHeight}px`;
      }
    });
  });
})();
