(() => {
  'use strict';

  const source = document.currentScript;
  if (location.hostname !== 'helixanimalmedicalcenter.webflow.io' || !/^\/seocho\/?$/.test(location.pathname) || !source?.src) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('intro-a-finish.css', source.src).href;
  document.head.append(stylesheet);

  const addressControls = new WeakSet();
  const desktop = matchMedia('(min-width: 992px)');
  let toastTimer;

  function announce(message) {
    let status = document.querySelector('[data-hx-footer-copy-status]');
    if (!status) {
      status = document.createElement('div');
      status.setAttribute('data-hx-footer-copy-status', '');
      status.setAttribute('role', 'status');
      document.body.append(status);
    }
    clearTimeout(toastTimer);
    status.textContent = message;
    toastTimer = setTimeout(() => {
      if (status.textContent === message) status.textContent = '';
    }, 2200);
  }

  function decorateAddress(hero) {
    const button = hero.querySelector('[data-copy-label^="hero"] .helix-copy-btn');
    if (!button || addressControls.has(button)) return;
    addressControls.add(button);
    button.setAttribute('aria-label', '주소 복사');
    button.title = '주소 복사';
    // The existing action still owns the clipboard call, icon states and measurement.
    new MutationObserver(() => {
      if (button.classList.contains('is-done')) announce('복사 완료');
      else if (button.classList.contains('is-failed')) announce('주소를 복사하지 못했습니다');
    }).observe(button, { childList: true });
  }

  async function copyPhone(number) {
    try {
      await navigator.clipboard.writeText(number);
      return true;
    } catch {
      const focused = document.activeElement;
      const field = document.createElement('textarea');
      field.value = number;
      field.readOnly = true;
      field.tabIndex = -1;
      field.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
      document.body.append(field);
      try {
        field.focus({ preventScroll: true });
        field.select();
        return document.execCommand('copy');
      } catch {
        return false;
      } finally {
        field.remove();
        focused?.focus({ preventScroll: true });
      }
    }
  }

  const introPhone = 'section.seocho-a-hero a.seocho-a-call:not(.tel-link)[href="tel:02-2135-9119"]';
  const phoneNumber = '02-2135-9119';

  function syncPhone(hero) {
    const link = hero.querySelector(introPhone);
    if (!link) return;
    const label = desktop.matches ? `${phoneNumber} 복사` : `${phoneNumber} 전화 연결`;
    if (link.getAttribute('aria-label') !== label) link.setAttribute('aria-label', label);
    if (desktop.matches && link.getAttribute('role') !== 'button') link.setAttribute('role', 'button');
    if (!desktop.matches && link.getAttribute('role') === 'button') link.removeAttribute('role');
    // Deactivate duplicate keyboard semantics left on the visual heading by the legacy loader.
    link.querySelectorAll('.heading-2[role="button"]').forEach((heading) => {
      heading.removeAttribute('role');
      heading.removeAttribute('tabindex');
      heading.removeAttribute('aria-label');
    });
  }

  window.addEventListener('click', (event) => {
    if (!event.target.closest?.(introPhone)) return;
    if (desktop.matches) event.preventDefault();
    event.stopImmediatePropagation();
    const device = desktop.matches ? 'desktop' : 'mobile';
    const payload = { branch: '서초', section: 'hero', value: '0221359119', device };
    try {
      window.HelixMeasure?.emit('seocho_phone_intent', { ...payload, item_type: 'phone_intent' });
      if (!desktop.matches) window.HelixMeasure?.emit('seocho_phone_call', { ...payload, item_type: 'phone_call' });
    } catch { /* Measurement must not affect copying or dialing. */ }
    copyPhone(phoneNumber).then((copied) => announce(copied ? '복사 완료' : '번호를 복사하지 못했습니다'));
  }, true);

  window.addEventListener('keydown', (event) => {
    const link = event.target.closest?.(introPhone);
    if (!link || !desktop.matches || event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) link.click();
  }, true);

  const heroes = document.querySelectorAll('section.seocho-a-hero');
  for (const hero of heroes) {
    decorateAddress(hero);
    syncPhone(hero);
    new MutationObserver(() => {
      decorateAddress(hero);
      syncPhone(hero);
    }).observe(hero, { subtree: true, childList: true, attributes: true, attributeFilter: ['role'] });

    const anchor = hero.querySelector('.seocho-hours-anchor');
    const bar = anchor?.querySelector('.seocho-hours-bar');
    if (!bar || !window.ResizeObserver) continue;
    // The new holder reserves only the intrinsic height of the existing absolute bar.
    new ResizeObserver(() => {
      const height = bar.getBoundingClientRect().height;
      if (height > 0) anchor.style.minHeight = `${height}px`;
    }).observe(bar);
  }
  desktop.addEventListener('change', () => heroes.forEach(syncPhone));
})();
