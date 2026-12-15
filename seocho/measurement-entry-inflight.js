(function nonblockingMeasurements(ref, files) {
  var windowState = window;
  windowState.__helixMeasurementEntry = true;
  windowState.__helixMeasurementReady = Promise.resolve();
  if (windowState.__helixNoMeasure) return;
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

  var flights = helixMeasurementFlights();
  var root = 'https://cdn.jsdelivr.net/gh/pookat73-prog/helixamc-webflow@';
  function load(name) {
    if (flights) {
      var path = 'global/' + name + '.js';
      var url = root + ref + '/' + path;
      var prior = flights.entries[path];
      var adopted = prior && prior.state === 'pending' && prior.url !== url;
      return flights.load(path, url, null).then(function (ok) {
        /* A failed late owner must not suppress the original early URL. */
        return !ok && adopted ? flights.load(path, url, null) : ok;
      });
    }
    return new Promise(function (resolve) {
      var script = document.createElement('script');
      script.async = true;
      script.src = root + ref + '/global/' + name + '.js';
      script.onload = resolve;
      script.onerror = function () {
        console.warn('[helix-measurement] optional script unavailable:', name);
        resolve();
      };
      document.head.appendChild(script);
    });
  }
  windowState.__helixMeasurementReady = files.reduce(function (ready, name) {
    return ready.then(function () { return load(name); });
  }, Promise.resolve()).catch(function (error) {
    console.warn('[helix-measurement] optional initialization failed:', error);
  });
})("3c4f78d4e75a06524b16a32e05e3185c48fbe800", ["scroll-depth","page-time"]);
