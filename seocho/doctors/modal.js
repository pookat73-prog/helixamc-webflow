/* Shared profile markup for the history overlay and the pre-rendered profile URLs. */
(function () {
  'use strict';

  var departments = [
    { key: 'internal-medicine', label: '내과', english: 'Internal Medicine', groups: ['im-1', 'im-2'] },
    { key: 'surgery', label: '외과', english: 'Surgery', groups: ['sr-1', 'sr-2'] },
    { key: 'diagnostic-imaging', label: '영상의학과', english: 'Diagnostic Imaging', groups: ['di-1', 'di-2', 'di-3'] },
    { key: 'intervention', label: '인터벤션 센터', english: 'Intervention', groups: ['is-1'] },
    { key: 'ophthalmology-dentistry', label: '안과·치과', english: 'Ophthalmology & Dentistry', groups: ['op'] },
    { key: 'general-practice', label: '진료과', english: 'General Practice', groups: ['gp-2'] },
    { key: 'emergency', label: '응급의학과', english: 'Emergency Medicine', groups: ['em-1'] }
  ];

  function departmentFor(group) {
    return departments.find(function (department) { return department.groups.includes(group); }) || { label: '', english: '' };
  }

  function escape(value) {
    return String(value ?? '').replace(/[&<>"']/g, function (character) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character];
    });
  }

  function lines(value) {
    return (Array.isArray(value) ? value : [value]).filter(function (line) {
      return typeof line === 'string' && line.trim();
    });
  }

  function summary(data) {
    return lines(data.education).slice(0, 1).concat(lines(data.memberships).slice(0, 1));
  }

  function role(data, group) {
    return [data.title, departmentFor(group).label].filter(Boolean).join(' · ');
  }

  function rowLabel(key, text) {
    if (key === 'education') return text.match(/(?:박사|석사|학부|학사|수련의|인턴)\s*(?:졸업|수료|과정|재학)/)?.[0] || '학력';
    if (key === 'career') return /^\s*현(?:\)|\s)/.test(text) ? '현' : '경력';
    if (key === 'memberships') return /학회|수의사회|회원|위원/.test(text) ? '학회' : '자격';
    if (key === 'activities') return /연수|수료|Training/i.test(text) ? '연수' : '활동';
    return text.match(/^\s*((?:19|20)\d{2})\b|\(((?:19|20)\d{2})\)\s*$/)?.slice(1).find(Boolean) ||
      (key === 'lectures' ? '강의' : '논문');
  }

  function section(key, label, items, heading, limit, format) {
    if (!items.length) return '';
    function list(entries) {
      return '<ul>' + entries.map(function (entry) {
        return '<li><span class="helix-doctor-modal_row-label">' + escape(rowLabel(key, entry)) + '</span>' +
          '<span class="helix-doctor-modal_row-content">' + format(entry) + '</span></li>';
      }).join('') + '</ul>';
    }
    var extra = items.slice(limit);
    return '<section class="helix-doctor-modal_section" id="doctor-history-' + key + '" tabindex="-1">' +
      '<' + heading + '>' + label + '</' + heading + '>' + list(items.slice(0, limit)) +
      (extra.length ? '<details class="helix-doctor-modal_more"><summary><span>외 ' + extra.length +
        (key === 'publications' ? '편' : '건') + ' 더보기</span><span>접기</span></summary>' + list(extra) + '</details>' : '') + '</section>';
  }

  /* HELIX_PHOTO_SOURCES_START */
  var photoSources = (function createPhotoSources(widths) {
  return function photoSources(url) {
    if (typeof url !== 'string') return {src: url || '', srcset: ''};
    if (/-p-\d+\.(webp|jpe?g|png)$/i.test(url)) return {src: url, srcset: ''};
    var match = url.match(/^https:\/\/(?:cdn\.prod\.website-files\.com|s3\.amazonaws\.com\/webflow-prod-assets)\/[a-f0-9]{24}\/([a-f0-9]{24})_[^?#]+\.(webp|jpe?g|png)$/i);
    var sizes = match && widths[match[1]];
    if (!sizes || !sizes.length) return {src: url, srcset: ''};
    var sources = sizes.map(function (width) {
      return {width: width, url: url.replace(/\.(webp|jpe?g|png)$/i, '-p-' + width + '.$1')};
    });
    return {src: sources[0].url, srcset: sources.map(function (s) { return s.url + ' ' + s.width + 'w'; }).join(', ')};
  };
})({"6acc8799c1eea5af072a3c51":[500,800,1080],"6acc87991efce99d35d4a035":[500,800,1080],"6b20db079c223dd96e9ddd97":[500,800,1080,1600],"6a702e1de5f12c26d2a74665":[500,800],"6acc879accadfa2706f55cff":[500,800,1080],"6acc87997098a7afca4df0b8":[500,800,1080],"6acc8799e2de1966e9fce800":[500,800,1080],"6acc87991a0f9d9c6359c243":[500,800,1080],"6acc87981a0f9d9c6359c218":[500,800,1080],"6acc8799ff2549290e9152ed":[500,800,1080],"6acc87993715fdc430ce6c72":[500,800,1080],"6acc88134b19aa91751ccd7b":[500,800,1080],"6acc879a4f1bfe253be4969c":[500,800,1080],"6acc8798968645fd9f507b68":[500,800],"6acc8813f50d04eab30a8cae":[500,800,1080],"6acc879bc1eea5af072a3cd5":[500,800,1080],"6acc879933e846e23b8f66ee":[500,800,1080],"6acc8799fd7b7753f3aa8c57":[500,800,1080],"6acc8813f2094eb23a730902":[500,800,1080],"6acc8798ccadfa2706f55beb":[500,800,1080],"6acc8798ae8c81a490a193f6":[500,800,1080],"6acc8798cdd337debbd36a22":[500,800,1080],"6acc8799a19716f481d12e91":[500,800,1080],"6acc879854f9656736fc30f3":[500,800,1080],"6acc8812e9731573a67a546a":[500,800,1080],"6a18fcd13d9fd988458bc251":[500,800],"6a18fcd8b5e0a78506661dd2":[500,800],"6a13cfb19108cc68c1e5c9ca":[500,800],"6a13b9fa37421d3256cc39cc":[500,800]});
  /* HELIX_PHOTO_SOURCES_END */

  function markup(data, group, options) {
    options = options || {};
    var direct = options.direct;
    var nameId = direct ? 'helix-doctor-route-name' : 'helix-doctor-modal-name';
    var heading = direct ? 'h1' : 'h2';
    var sectionHeading = direct ? 'h2' : 'h3';
    var source = photoSources(lines(data.photo)[0]);
    var picture = source.src ? '<img class="helix-doctor-modal_photo helix-doctor-portrait" src="' +
      escape(source.src) + '"' + (source.srcset ? ' srcset="' + escape(source.srcset) +
      '" sizes="(max-width: 768px) 260px, (max-width: 1000px) 224px, 286px"' : '') +
      ' alt="' + escape([data.name, data.title].filter(Boolean).join(' ')) +
      '" width="1059" height="1336" decoding="async">' : '';
    var skipLinks = [];
    function historySection(key, label, jumpLabel, limit, format) {
      var items = lines(data[key]);
      if (items.length) skipLinks.push('<a href="#doctor-history-' + key + '">' + jumpLabel + '</a>');
      return section(key, label, items, sectionHeading, limit || items.length, format || escape);
    }

    var credentials = historySection('education', '학력 및 수료', '학력') + historySection('career', '주요 경력', '경력') +
      historySection('memberships', '학회 및 자격', '학회·자격') + historySection('activities', '학술 활동 및 연수', '활동·연수');
    var research = historySection('lectures', '강의', '강의', 4) +
      historySection('publications', '논문 및 저서', '논문·저서', 3, options.publicationHtml);
    var specialty = lines(data.specialty);
    var intro = lines(data.intro)[0];
    var highlights = summary(data);
    var department = departmentFor(group);
    var closeButton = direct
      ? '<a class="helix-doctor-modal_close" href="/seocho#medical-team" aria-label="닫기 — 서초 의료진 안내로">×</a>'
      : '<button type="button" class="helix-doctor-modal_close" data-modal-close aria-label="닫기" autofocus>×</button>';

    return '<article class="helix-doctor-modal_panel">' +
      '<div class="helix-doctor-modal_bar"><p>의료진 · 서초 본원' +
        (department.label ? ' <span> / </span> ' + escape(department.label) : '') + '</p>' + closeButton +
        (skipLinks.length ? '<nav class="helix-doctor-modal_jump" aria-label="이력 바로가기">' + skipLinks.join('') + '</nav>' : '') +
      '</div><div class="helix-doctor-modal_layout">' +
      '<header class="helix-doctor-modal_header">' + picture + '<div class="helix-doctor-modal_meta">' +
        '<p class="helix-doctor-modal_title">' + escape(role(data, group)) + '</p>' +
        '<' + heading + ' class="helix-doctor-modal_name" id="' + nameId + '">' + escape(data.name) + '</' + heading + '>' +
        (specialty.length ? '<p class="helix-doctor-modal_specialty">' + escape(specialty.join(' · ')) + '</p>' : '') +
        (highlights.length ? '<div class="helix-doctor-modal_summary">' + highlights.map(function (line) {
          return '<p>' + escape(line) + '</p>';
        }).join('') + '</div>' : '') +
        (intro ? '<p class="helix-doctor-modal_intro">' + escape(intro) + '</p>' : '') + '</div>' +
      '<div class="helix-doctor-modal_contact"><p>서초 본원 진료 예약</p>' +
        '<a href="tel:0221359119">02-2135-9119</a>' +
        '<p>서울 서초구 신반포로 162, 르본시티 2층</p>' +
        '<p>외래 09:00–21:00 · 응급 진료 24시간</p></div></header>' +
      (skipLinks.length ? '<div class="helix-doctor-modal_body">' +
        (credentials ? '<div>' + credentials + '</div>' : '') +
        (research ? '<div>' + research + '</div>' : '') + '</div>' : '') + '</div></article>';
  }

  var profile = { departments: departments, departmentFor: departmentFor, escape: escape,
    lines: lines, summary: summary, role: role, markup: markup };
  if (typeof module === 'object' && module.exports) module.exports = profile;
  else window.HelixDoctorProfile = profile;
})();
if (typeof window !== 'undefined') {
(function (profile) {
  'use strict';

  /* 중복 주입 가드 — 디자이너 라이브 프리뷰 등에서 중복 로드 가능성 */
  if (window.__helixDoctorModalInit) return;
  window.__helixDoctorModalInit = true;

  var DEBUG = /[?&]debug-doctors=1/.test(location.search);
  function log() {
    if (!DEBUG) return;
    var args = ['[doctor-modal]'].concat([].slice.call(arguments));
    try { console.log.apply(console, args); } catch (e) {}
  }
  function warn() {
    var args = ['[doctor-modal]'].concat([].slice.call(arguments));
    try { console.warn.apply(console, args); } catch (e) {}
  }

  var OWNER = 'pookat73-prog';
  var REPO  = 'helixamc-webflow';

  /* "group/slug" → Promise<data> 캐시. 같은 의료진 두 번째 클릭부터 즉시. */
  var doctorCache = {};
  var modalEl = null;
  var lastFocus = null;
  var baseContext = null;
  var closingHistory = false;
  var routeVersion = 0;
  var routeOwner = 'doctor-' + Date.now() + '-' + Math.random();
  var directModal = document.querySelector('[data-doctor-detail] .helix-doctor-modal-direct');

  function profileTitle(data, group) {
    return data.name + (data.title ? ' ' + data.title : '') + ' · ' + profile.departmentFor(group).label +
      ' | 헬릭스동물메디컬센터 서초 본원';
  }
  function setMeta(selector, attribute, value, tag, name, nameValue) {
    var node = document.querySelector(selector);
    if (value == null) { if (node && node.hasAttribute('data-doctor-route-meta')) node.remove(); return; }
    if (!node) {
      node = document.createElement(tag);
      node.setAttribute(name, nameValue);
      node.setAttribute('data-doctor-route-meta', '');
      document.head.appendChild(node);
    }
    node.setAttribute(attribute, value);
  }
  function routeMeta(data, group) {
    document.title = profileTitle(data, group);
    var path = '/doctors/' + encodeURIComponent(data.slug);
    var origin = location.origin;
    try { if (baseContext.canonical) origin = new URL(baseContext.canonical, location.href).origin; } catch (_) {}
    setMeta('link[rel="canonical"]', 'href', origin + path, 'link', 'rel', 'canonical');
    setMeta('meta[property="og:url"]', 'content', origin + path, 'meta', 'property', 'og:url');
  }
  function restoreMeta() {
    if (!baseContext) return;
    document.title = baseContext.title;
    setMeta('link[rel="canonical"]', 'href', baseContext.canonical, 'link', 'rel', 'canonical');
    setMeta('meta[property="og:url"]', 'content', baseContext.ogUrl, 'meta', 'property', 'og:url');
  }
  function rememberRoute(data, group) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug || '')) return;
    if (!baseContext) {
      var canonical = document.querySelector('link[rel="canonical"]');
      var og = document.querySelector('meta[property="og:url"]');
      baseContext = { url: location.pathname + location.search + location.hash, title: document.title,
        canonical: canonical && canonical.getAttribute('href'), ogUrl: og && og.getAttribute('content') };
    }
    var state = Object.assign({}, history.state || {});
    state.helixDoctorModal = { owner: routeOwner, slug: data.slug, group: group };
    history.pushState(state, '', '/doctors/' + encodeURIComponent(data.slug));
    routeMeta(data, group);
  }

  function getRef() {
    /* seocho/bootstrap.js 가 fetch 후 window.HELIX_REF 에 10자 SHA 를 셋팅.
       SHA 가 있으면 immutable URL 로 데이터도 fetch → 캐시 꼬임 0.
       부트스트랩이 fallback 한 경우(@main/@staging) 도 그대로 따라감. */
    if (window.HELIX_REF) return window.HELIX_REF;
    return /\.webflow\.io$/i.test(location.hostname) ? 'staging' : 'main';
  }

  /* @<SHA> 면 불변이라 버스터 불필요. 붙이면 1분마다 주소가 새것이 돼
     브라우저 캐시가 통째로 무효화된다(방문마다 전부 재다운로드).
     내용이 바뀔 수 있는 @branch 폴백일 때만 붙인다. */
  function bust(ref) {
    return /^[0-9a-f]{7,40}$/i.test(ref) ? '' : ('?t=' + Math.floor(Date.now() / 60000));
  }
  function doctorUrl(group, slug) {
    return 'https://cdn.jsdelivr.net/gh/' + OWNER + '/' + REPO +
           '@' + getRef() + '/seocho/doctors/data/' + group + '/' + slug + '.json' + bust(getRef());
  }

  function fetchDoctor(group, slug) {
    var key = group + '/' + slug;
    if (doctorCache[key]) return doctorCache[key];
    /* card-render.js 가 미리 받아둔 번들에 있으면 즉시 반환 (네트워크 0회) */
    var shared = window.HELIX_DOCTOR_CACHE && window.HELIX_DOCTOR_CACHE[key];
    if (shared) { doctorCache[key] = shared; return shared; }
    var bundle = window.HELIX_DOCTOR_BUNDLE;
    if (bundle && bundle.groups && bundle.groups[group] &&
        bundle.groups[group].doctors && bundle.groups[group].doctors[slug]) {
      var p0 = Promise.resolve(bundle.groups[group].doctors[slug]);
      doctorCache[key] = p0;
      return p0;
    }
    var url = doctorUrl(group, slug);
    log('fetching', key, url);
    var p = fetch(url, /[?&]t=/.test(url) ? { cache: 'no-store' } : undefined)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || typeof d !== 'object') throw new Error('expected object');
        log('loaded', key, d.name);
        return d;
      })
      .catch(function (err) {
        warn('load failed:', key, err && err.message);
        delete doctorCache[key]; /* 재시도 가능하도록 캐시 무효화 */
        return null;
      });
    doctorCache[key] = p;
    return p;
  }

  function jumpToHistory(event) {
    var link = event.target.closest('.helix-doctor-modal_jump a');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var panel = link.closest('.helix-doctor-modal_panel');
    var section = panel.querySelector(link.hash);
    if (!section) return;
    event.preventDefault();
    section.focus({ preventScroll: true });
    var bar = link.closest('.helix-doctor-modal_bar');
    panel.scrollTop += section.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 16;
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('dialog');
    modalEl.className = 'helix-doctor-modal';
    modalEl.setAttribute('aria-labelledby', 'helix-doctor-modal-name');
    modalEl.addEventListener('click', function (event) {
      if (event.target.closest('[data-modal-close]')) close();
    });
    modalEl.addEventListener('click', jumpToHistory);
    modalEl.addEventListener('cancel', function (event) {
      event.preventDefault();
      close();
    });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  var doctorReader = null;
  var doctorContext = null;
  function open(data, group, trigger) {
    if (doctorReader) doctorReader.stop();
    doctorContext = { item_type: 'doctor_detail', branch: '서초', group: group,
      slug: data.slug, doctor: data.name || data.slug, view_type: 'modal', page: 'seocho',
      page_location: location.origin + (baseContext ? baseContext.url.split(/[?#]/)[0] : location.pathname),
      source_page: baseContext ? baseContext.url.split(/[?#]/)[0] : location.pathname,
      section_key: 'doctor-modal', target_type: 'doctor', target_key: data.slug,
      content_view_id: 'doctor-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) };
    window.__helixDoctorContext = doctorContext;
    if (window.HelixMeasure) doctorReader = window.HelixMeasure.reader('doctor_detail_read', doctorContext);
    var m = ensureModal();
    m.innerHTML = '<div class="helix-doctor-modal_backdrop" data-modal-close aria-hidden="true"></div>' +
      profile.markup(data, group);
    if (trigger) {
      lastFocus = trigger;
      rememberRoute(data, group);
    } else {
      lastFocus = document.activeElement;
    }
    document.documentElement.classList.add('helix-doctor-modal-open');
    document.body.classList.add('helix-doctor-modal-open');
    m.classList.add('is-open');
    if (!m.open) m.showModal();
    m.querySelector('.helix-doctor-modal_close').focus({ preventScroll: true });
  }

  function dismiss() {
    if (!modalEl || !modalEl.open) return;
    if (doctorReader) { doctorReader.stop(); doctorReader = null; }
    if (window.HelixMeasure) window.HelixMeasure.emit('doctor_detail_close', doctorContext);
    window.__helixDoctorContext = null;
    modalEl.classList.remove('is-open');
    document.documentElement.classList.remove('helix-doctor-modal-open');
    document.body.classList.remove('helix-doctor-modal-open');
    modalEl.close();
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }

  function close() {
    if (directModal) { location.assign('/seocho#medical-team'); return; }
    if (closingHistory) return;
    ++routeVersion;
    dismiss();
    if (history.state && history.state.helixDoctorModal &&
        history.state.helixDoctorModal.owner === routeOwner) {
      closingHistory = true;
      history.back();
    }
  }

  window.addEventListener('popstate', function (event) {
    var version = ++routeVersion;
    closingHistory = false;
    var route = event.state && event.state.helixDoctorModal;
    if (baseContext && route && route.owner === routeOwner &&
        location.pathname === '/doctors/' + route.slug) {
      fetchDoctor(route.group, route.slug).then(function (data) {
        if (data && version === routeVersion) { routeMeta(data, route.group); open(data, route.group); }
      });
    } else if (baseContext) {
      dismiss();
      restoreMeta();
    }
  });

  if (directModal) {
    directModal.addEventListener('click', jumpToHistory);
    document.documentElement.classList.add('helix-doctor-modal-open');
    document.body.classList.add('helix-doctor-modal-open');
    var directClose = directModal.querySelector('.helix-doctor-modal_close');
    if (directClose) {
      try { directClose.focus({ preventScroll: true }); } catch (_) { directClose.focus(); }
    }
  }

  /* ── ESC 닫기 ─────────────────────────────────────────────── */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && directModal) {
      e.preventDefault();
      close();
    }
  });

  /* ── 클릭한 버튼이 속한 카드의 의료진 한글 이름 ──────────────
     카드 이름 요소는 데스크탑 .text-block-29 / 모바일 .name_m1
     (card-render.js 의 매핑과 동일). 버튼에서 위로 한 단계씩 올라가며
     찾되, 이름 요소가 2개 이상 잡히는 조상은 카드 경계를 넘어선 것
     (여러 카드를 감싼 리스트)이므로 그 순간 포기한다 — 안 그러면 남의
     이름이 붙는다. 못 찾으면 빈 문자열, slug 는 그대로 남으므로 무해. */
  function doctorNameNear(trigger) {
    var node = trigger;
    for (var i = 0; i < 6 && node; i++) {
      if (node.querySelectorAll) {
        var hits = node.querySelectorAll('.text-block-29, .name_m1');
        if (hits.length > 1) return '';            /* 카드 밖까지 올라옴 */
        if (hits.length === 1) {
          var t = (hits[0].innerText || hits[0].textContent || '').trim();
          if (t) return t;
        }
      }
      node = node.parentElement;
    }
    return '';
  }

  /* ── 클릭 위임: 페이지에 동적으로 카드 추가돼도 자동 대응 ─── */
  document.addEventListener('click', function (e) {
    var trigger = e.target && e.target.closest && e.target.closest('[data-doctor-open]');
    if (!trigger) return;

    /* 브라우저의 새 탭·새 창·다운로드 동작은 가로채거나 모달 이벤트로 세지 않는다. */
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
        trigger.hasAttribute('download') || trigger.getAttribute('target') === '_blank') return;

    var raw = trigger.getAttribute('data-doctor-open') || '';
    if (!raw) return;
    e.preventDefault();
    if (closingHistory) return;

    var group = trigger.getAttribute('data-doctor-group');
    var slug  = raw;

    /* 결합형 지원: data-doctor-open="im-1/gimtaeseong" */
    if (!group && raw.indexOf('/') >= 0) {
      var parts = raw.split('/');
      group = parts[0];
      slug  = parts.slice(1).join('/');
    }

    /* 부모 컨테이너에서 그룹 찾기 (CMS Collection List 컨테이너 패턴) */
    if (!group) {
      var groupHost = trigger.closest('[data-doctor-group]');
      if (groupHost) group = groupHost.getAttribute('data-doctor-group');
    }

    if (!group) {
      warn('no group resolved for slug:', slug, '— add data-doctor-group on button or ancestor');
      return;
    }
    if (!slug) {
      warn('no slug after parsing:', raw);
      return;
    }

    log('click open', group + '/' + slug);

    /* GA4 — 의료진 상세보기(+) 클릭. 어느 분과(group) 의 누구(slug) 를 열었는지
       집계. 모달만 열리고 페이지 이동은 없어 일반 gtag 로 충분. */
    (function () {
      var device = window.HelixVP ? HelixVP.device() : (window.innerWidth <= 767 ? 'mobile' : 'desktop');
      var payload = {
        item_type: 'doctor_detail_open',
        branch: '서초',
        device: device,
        group: group,
        slug: slug,
        view_type: 'modal',
        page: 'seocho',
        page_location: location.origin + location.pathname,
        source_page: location.pathname, section_key: 'medical-team', target_type: 'doctor', target_key: slug,
        /* 한글 이름도 같이 — slug 만 보내면 시트에서 'gimtaeseong' 처럼 찍혀
           누구인지 바로 안 보인다. 상세 데이터(fetchDoctor)는 이 시점엔 아직
           안 왔으므로, 이미 화면에 그려져 있는 카드의 이름 텍스트를 읽는다. */
        doctor: doctorNameNear(trigger) || trigger.getAttribute('data-doctor-name') || ''
      };
      try {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'seocho_doctor_detail_' + device, payload);
        } else if (window.dataLayer && typeof window.dataLayer.push === 'function') {
          payload.event = 'seocho_doctor_detail_' + device;
          window.dataLayer.push(payload);
        }
      } catch (e) {}
    })();

    var requestVersion = ++routeVersion;
    fetchDoctor(group, slug).then(function (data) {
      if (requestVersion !== routeVersion) return;
      if (!data) {
        /* 그래도 모달은 열어서 "정보 없음" 표시 — 빈 화면 보고 당황 안 하도록.
           파일 자체가 없거나(404) 네트워크 실패 모두 동일 처리. */
        data = {
          name: trigger.getAttribute('data-doctor-name') || doctorNameNear(trigger) || slug,
          title: '',
          intro: '상세 정보 준비 중입니다.'
        };
      }
      open(data, group, trigger);
    });
  });

  log('ready (ref=' + getRef() + ')');
})(window.HelixDoctorProfile);
}
