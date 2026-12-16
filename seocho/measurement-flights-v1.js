function helixMeasurementFlights() {
  'use strict';
  if (!/^\/seocho\/?$/.test(location.pathname) ||
      document.documentElement.getAttribute('data-wf-page') !== '69d4224c0ef3c80daa5212e4' ||
      window.__helixNoMeasure || /\.webflow\.io$/i.test(location.hostname)) return null;
  var previous = window.__helixMeasurementFlights;
  if (previous) return previous.version === 1 ? previous : null;
  var flags = {
    'global/scroll-depth.js': '__helixScrollDepthInit',
    'global/page-time.js': '__helixPageTimeInit'
  };
  var entries = Object.create(null);
  var api = { version: 1, entries: entries, timeoutMs: 5000, executionTimeoutMs: 10000, load: load };
  window.__helixMeasurementFlights = api;
  return api;

  function load(path, url, retry) {
    var flag = flags[path];
    if (!flag) return null;
    if (window[flag]) return Promise.resolve(true);
    var existing = entries[path];
    if (existing && existing.state === 'pending') {
      if (retry && !existing.retry) existing.retry = retry;
      return existing.promise;
    }
    var resolve;
    var entry = { state: 'pending', url: url, retry: retry || null, script: null };
    entry.promise = new Promise(function (done) { resolve = done; });
    entries[path] = entry;
    var script = document.createElement('script');
    entry.script = script;
    script.src = url;
    /* These optional measurements may already load asynchronously in SiteHead.
       Keep them independent of the remaining ordered page modules. */
    script.async = true;
    var started = typeof performance !== 'undefined' ? performance.now() : Date.now();
    var timer = setTimeout(expired, api.timeoutMs);
    function expired() {
      var now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      var completed = false;
      try {
        completed = performance.getEntriesByName(url).some(function (resource) {
          return resource.initiatorType === 'script' && resource.startTime >= started - 1 && resource.responseEnd > 0;
        });
      } catch (_) {}
      /* A completed response can wait behind parser/main-thread work. Do not
         classify that as a network stall and download the same body again. */
      var remaining = api.executionTimeoutMs - (now - started);
      if (completed && remaining > 0) {
        timer = setTimeout(function () { finish(false, 'execution-timeout'); }, remaining);
      } else finish(false, completed ? 'execution-timeout' : 'timeout');
    }
    script.onload = function () { finish(!!window[flag], 'load'); };
    script.onerror = function () { finish(false, 'error'); };
    function finish(ok, reason) {
      if (entry.state !== 'pending') return;
      clearTimeout(timer);
      script.onload = script.onerror = null;
      entry.state = ok ? 'loaded' : 'failed';
      entry.reason = reason;
      if (!ok && entries[path] === entry) delete entries[path];
      resolve(ok);
      if (!ok && entry.retry) {
        var recover = entry.retry;
        entry.retry = null;
        recover();
      }
    }
    try { document.head.appendChild(script); }
    catch (_) { finish(false, 'append'); }
    return entry.promise;
  }
}
