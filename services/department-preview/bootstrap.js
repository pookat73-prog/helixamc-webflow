/* HELIX reviewed department bodies — staging-only, no CSS, no globals. */
(function () {
  'use strict';
  var HOST = 'helixanimalmedicalcenter.webflow.io';
  var ROUTES = {
    '/ophthalmology': ['ophthalmology.html', 'hx-om-page'],
    '/dentistry': ['dentistry.html', 'hx-dt-page']
  };
  var entry = ROUTES[window.location.pathname.replace(/\/$/, '')];
  if (window.location.hostname !== HOST || !entry) return;
  var script = document.currentScript;
  if (!script || !script.src) return;
  // The containing loader is pinned to an immutable reviewed Git commit.
  // Fail closed if accidentally linked by @main, @staging or @latest.
  var scriptURL;
  try { scriptURL = new URL(script.src); } catch (_) { return; }
  if (scriptURL.hostname !== 'cdn.jsdelivr.net' ||
      !/^\/gh\/pookat73-prog\/helixamc-webflow@[0-9a-f]{40}\/services\/department-preview\/bootstrap\.js$/.test(scriptURL.pathname)) return;
  var target = new URL(entry[0], scriptURL);
  function run() {
    var old = document.getElementById(entry[1]);
    // A real published Webflow native main must exist. Never construct a shell on 404.
    if (!old || old.tagName !== 'MAIN' || document.querySelectorAll('main').length !== 1 ||
        old.getAttribute('data-hx-reviewed-copy') === '2026-12-18') return;
    fetch(target.href, { credentials: 'omit' }).then(function (response) {
      if (!response.ok) throw new Error('Department review fragment unavailable');
      return response.text();
    }).then(function (markup) {
      var parsed = new DOMParser().parseFromString(markup, 'text/html');
      var root = parsed.body.firstElementChild;
      if (!root || root.tagName !== 'MAIN' || root.id !== entry[1] ||
          parsed.body.children.length !== 1 || root.querySelector('script,style,link,iframe,object,embed,[style]') ||
          !root.querySelector('h1') ||
          root.querySelectorAll('h1').length !== 1) throw new Error('Invalid review fragment');
      var ids = new Set();
      root.querySelectorAll('[id]').forEach(function (el) {
        if (ids.has(el.id)) throw new Error('Duplicate section ID');
        ids.add(el.id);
      });
      root.querySelectorAll('a[href]').forEach(function (a) {
        var href = a.getAttribute('href');
        if (href.charAt(0) === '#' && !ids.has(href.slice(1))) throw new Error('Broken section anchor');
        if (href.charAt(0) !== '#' && href !== '/seocho' && href !== '/ilsan') throw new Error('Unexpected link');
      });
      // Only replace the target main's children. Keep Webflow header, footer, body and main ID intact.
      if (!old.isConnected || old.getAttribute('data-hx-reviewed-copy') === '2026-12-18') return;
      var children = Array.prototype.map.call(root.childNodes, function (node) { return document.importNode(node, true); });
      old.replaceChildren.apply(old, children);
      old.setAttribute('data-hx-reviewed-copy', '2026-12-18');
    }).catch(function (error) {
      console.warn('[HELIX department preview] Existing Webflow body preserved:', error.message);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
}());
