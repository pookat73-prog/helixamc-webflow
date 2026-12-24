/* Seocho staging roster. Reuse the published presentation and tab controls. */
(function () {
  'use strict';

  if (location.hostname !== 'helixanimalmedicalcenter.webflow.io' ||
      !/^\/seocho\/?$/.test(location.pathname)) return;

  var directory = document.querySelector('nav#medical-team');
  var team = document.getElementById('vets') || document.getElementById('vets_M');
  if (directory && team) {
    // Keep the return point before both responsive sections, outside the hidden directory.
    var anchor = document.createElement('div');
    anchor.id = directory.id;
    anchor.style.scrollMarginTop = directory.style.scrollMarginTop;
    directory.hidden = true;
    directory.removeAttribute('id');
    team.before(anchor);
    // The fragment may already have been processed before this staging script loaded.
    if (location.hash === '#medical-team') anchor.scrollIntoView();
  }

  var bundleUrl = new URL('data/_all.json', document.currentScript.src);

  var v6Departments = {
    '내과': ['im-1', 'im-2'],
    '외과': ['sr-1', 'sr-2'],
    '영상의학과': ['di-1', 'di-2', 'di-3'],
    '인터벤션 센터': ['is-1'],
    '안과·치과': ['op'],
    '진료과': ['gp-2'],
    '응급의학과': ['em-1']
  };

  function createV6Card(template, group, doctor) {
    var card = template.cloneNode(true);
    card.dataset.doctorSlug = doctor.slug;
    card.querySelector('[data-seocho-v6-part="name"]').textContent = doctor.name;
    card.querySelector('[data-seocho-v6-part="role"]').textContent = doctor.title || '';

    var portrait = card.querySelector('.seocho-doctor-v6-portrait');
    if (doctor.photo) {
      portrait.removeAttribute('srcset');
      portrait.removeAttribute('sizes');
      portrait.loading = 'lazy';
      portrait.decoding = 'async';
      portrait.src = doctor.photo;
      portrait.alt = [doctor.name, doctor.title].filter(Boolean).join(' ');
    } else {
      portrait.remove();
    }

    var summary = card.querySelector('.seocho-doctor-v6-summary');
    var lineTemplate = summary.querySelector('.t13.l2');
    summary.replaceChildren();
    var education = doctor.education || [];
    var memberships = doctor.memberships || [];
    [education[0], memberships[0]].filter(Boolean).forEach(function (text) {
      var line = lineTemplate.cloneNode(false);
      line.textContent = text;
      line.title = text;
      summary.appendChild(line);
    });
    if (!summary.childElementCount) summary.remove();

    var action = card.querySelector('.seocho-doctor-v6-action');
    if (group === 'di-3') {
      action.remove();
    } else {
      action.dataset.doctorOpen = doctor.slug;
      action.dataset.doctorGroup = group;
      action.dataset.doctorName = doctor.name;
      action.href = '/doctors/' + encodeURIComponent(doctor.slug);
      action.setAttribute('aria-label', doctor.name + ' 이력 보기');
    }
    return card;
  }

  function renderV6Roster(bundle) {
    if (!bundle || !bundle.groups) return false;
    var gridTemplate = document.querySelector('[data-seocho-v6-source] .seocho-doctor-v6-grid');
    if (!gridTemplate) return false;
    var cardTemplate = gridTemplate.querySelector('.seocho-doctor-v6-card');
    var hosts = Array.from(document.querySelectorAll('#vets > .w-tabs, #vets_M > .w-tabs'));
    if (!cardTemplate || hosts.length !== 2) return false;
    if (hosts.every(function (host) { return host.hasAttribute('data-seocho-v6-ready'); })) return true;

    // Prepare every panel before replacing any legacy output.
    var departments = Object.keys(v6Departments);
    var views = hosts.flatMap(function (host) {
      return departments.map(function (department) {
        var panel = host.querySelector('.w-tab-content > .w-tab-pane[data-w-tab="' + department + '"]');
        var tab = host.querySelector('.w-tab-menu > .w-tab-link[data-w-tab="' + department + '"]');
        var label = tab && tab.querySelector('.t13');
        if (!panel || !label) return null;

        var grid = gridTemplate.cloneNode(false);
        grid.setAttribute('data-seocho-v6-rendered', '');
        for (var group of v6Departments[department]) {
          var data = bundle.groups[group];
          if (!data || !Array.isArray(data.order) || !data.doctors) return null;
          for (var slug of data.order) {
            if (!data.doctors[slug]) return null;
            grid.appendChild(createV6Card(cardTemplate, group, data.doctors[slug]));
          }
        }
        return { panel: panel, tab: tab, label: label, grid: grid, department: department };
      });
    });
    if (views.some(function (view) { return !view; })) return false;

    var tabLabels = new Map();
    function syncTabWeight(tab) {
      var text = tabLabels.get(tab);
      var active = tab.classList.contains('w--current');
      text.closest('.t13').classList.toggle('bd', active);
      text.classList.toggle('s-nm', !active);
    }
    var tabObserver = new MutationObserver(function (changes) {
      changes.forEach(function (change) { syncTabWeight(change.target); });
    });
    views.forEach(function (view) {
      view.panel.appendChild(view.grid);
      // Keep the existing tab highlight wrapper when it was initialized first.
      var label = view.label.querySelector('.helix-tab-hl') || view.label;
      var text = document.createElement('span');
      text.textContent = view.department + ' ' + view.grid.childElementCount;
      label.replaceChildren(text);
      tabLabels.set(view.tab, text);
      syncTabWeight(view.tab);
      tabObserver.observe(view.tab, { attributes: true, attributeFilter: ['class'] });
    });
    var total = views.slice(0, departments.length).reduce(function (count, view) {
      return count + view.grid.childElementCount;
    }, 0);
    hosts.forEach(function (host) {
      host.parentElement.querySelectorAll('.dept-card-title-row .t11.l2').forEach(function (line) {
        var copy = line.firstChild;
        if (!copy || copy.nodeType !== Node.TEXT_NODE || !copy.data.endsWith('진료합니다.')) return;
        copy.data = copy.data.replace(/\d+(?=명의 전문 의료진)/, String(total));
        if (!line.querySelector('br')) copy.after(document.createElement('br'));
      });
      host.setAttribute('data-seocho-v6-ready', '');
    });
    return true;
  }

  fetch(bundleUrl).then(function (response) {
    if (!response.ok) throw new Error('Roster data HTTP ' + response.status);
    return response.json();
  }).then(function (bundle) {
    if (!renderV6Roster(bundle)) throw new Error('Roster data or template incomplete');
  }).catch(function (error) {
    console.warn('[seocho v6]', error.message);
  });
})();
