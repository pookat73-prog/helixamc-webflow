(function () {
  'use strict';

  var styleId = 'hx-header-enhancements';
  if (document.getElementById(styleId)) return;

  var style = document.createElement('style');
  style.id = styleId;
  style.textContent = `
    @media (min-width: 992px) {
      header.header img.header_logo {
        filter: brightness(0) invert(1);
      }

      header.header img.menu-bar_mobile {
        object-position: 1000px 0;
        background-image: linear-gradient(#fff, #fff),
          linear-gradient(#fff, #fff), linear-gradient(#fff, #fff);
        background-position: center calc(50% - 6px), center, center calc(50% + 6px);
        background-size: min(22px, 80%) 1.5px;
        background-repeat: no-repeat;
      }

      /* The existing global and Discover styles lock the fixed header at top: 0. */
      header.header[data-hx-smart-header],
      section.subheader[data-hx-smart-subheader] {
        transition: top 180ms ease !important;
      }

      header.header[data-hx-smart-header][data-hx-scroll-hidden] {
        top: calc(0px - var(--hx-smart-header-height)) !important;
      }

      section.subheader[data-hx-smart-subheader] {
        top: var(--hx-smart-header-height) !important;
      }

      section.subheader[data-hx-smart-subheader][data-hx-scroll-hidden] {
        top: 0 !important;
      }
    }

    @media (min-width: 992px) and (prefers-reduced-motion: reduce) {
      header.header[data-hx-smart-header],
      section.subheader[data-hx-smart-subheader] {
        transition: none !important;
      }
    }
  `;
  document.head.appendChild(style);

  function init() {
    var header = document.querySelector('header.header');
    if (!header) return;

    var subheader = document.querySelector('section.subheader');
    var desktop = window.matchMedia('(min-width: 992px)');
    var bars = subheader ? [header, subheader] : [header];
    var offsetProperty = '--hx-smart-header-height';
    var height = 0;
    var lastY = 0;
    var frame = 0;
    var observer = new ResizeObserver(measure);

    function measure() {
      height = header.getBoundingClientRect().height;
      if (!height) return;
      bars.forEach(function (bar) { bar.style.setProperty(offsetProperty, height + 'px'); });
    }

    function showHeader() {
      bars.forEach(function (bar) { bar.removeAttribute('data-hx-scroll-hidden'); });
    }

    function update() {
      frame = 0;
      var y = Math.max(0, window.scrollY);

      if (y <= height || header.querySelector(':focus-visible, [aria-expanded="true"]')) {
        showHeader();
      } else {
        // Ignore small adjustments from scroll anchoring and trackpad jitter.
        if (Math.abs(y - lastY) < 8) return;
        bars.forEach(function (bar) { bar.toggleAttribute('data-hx-scroll-hidden', y > lastY); });
      }
      lastY = y;
    }

    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    function syncDesktop() {
      showHeader();
      lastY = Math.max(0, window.scrollY);
      if (desktop.matches) {
        measure();
        header.setAttribute('data-hx-smart-header', '');
        if (subheader) subheader.setAttribute('data-hx-smart-subheader', '');
        observer.observe(header);
        window.addEventListener('scroll', onScroll, { passive: true });
        header.addEventListener('focusin', showHeader);
        return;
      }

      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      header.removeEventListener('focusin', showHeader);
      window.cancelAnimationFrame(frame);
      frame = 0;
      header.removeAttribute('data-hx-smart-header');
      if (subheader) subheader.removeAttribute('data-hx-smart-subheader');
      bars.forEach(function (bar) { bar.style.removeProperty(offsetProperty); });
    }

    desktop.addEventListener('change', syncDesktop);
    syncDesktop();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}());
