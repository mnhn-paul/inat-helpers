/* inat-helpers — shared top bar + light/dark toggle.
   Injected on every tool page: one persistent rectangular bar with the
   brand (link back to the overview), the tool navigation grouped by
   category, the current tool's name and description, and the theme
   switcher. The page's own title block is folded into the bar (hidden
   via .ih-folded). Styles live in assets/theme.css. Existing page
   scripts are never touched — this only adds new elements. */
(function () {
  'use strict';

  /* ----- theme preference (applied immediately to avoid a flash) ----- */
  var KEY = 'ih-theme';
  function pref() {
    try {
      var v = localStorage.getItem(KEY);
      return v === 'light' || v === 'dark' ? v : 'auto';
    } catch (e) { return 'auto'; }
  }
  function applyTheme() {
    var p = pref(), h = document.documentElement;
    if (p === 'auto') h.removeAttribute('data-theme');
    else h.setAttribute('data-theme', p);
    try { localStorage.setItem(KEY, p); } catch (e) {}
  }
  applyTheme();

  /* ----- repo root, derived from this script's own URL ----- */
  var src = (document.currentScript && document.currentScript.src) || '';
  var root = src.split('assets/nav.js')[0] || './';

  /* The tool categories are the main menu points; the tools of each
     category are the submenu entries of that menu point. Paths are
     repo-relative (Tools/… and pages/…). */
  var GROUPS = [
    { label: 'User tools', tools: [
      { path: 'Tools/new-taxa-user.html', label: 'New taxa for a user', desc: 'Identify the species a user observed for the first time within a given time period.' },
      { path: 'Tools/ZPIN-user.html', label: 'ZPIN for a user', desc: 'Observations a user contributed from ZPIN protected areas in Luxembourg, and which ones were not yet visited.' },
      { path: 'Tools/daily-user-map-timeline.html', label: 'User observation map timeline', desc: 'Check for location issues in a user\'s observations via a day-by-day map timeline.' },
      { path: 'Tools/top-users-lux.html', label: 'Top users in Luxembourg', desc: 'Simple list of the top observers in Luxembourg.' },
      { path: 'Tools/compare_species_user.html', label: 'Compare two users', desc: 'Quickly compare the species lists of two users.' },
      { path: 'Tools/location_histogram.html', label: 'Observations timeline', desc: 'Yearly observation histogram for a user and/or a place.' }
    ]},
    { label: 'Luxembourg', tools: [
      { path: 'Tools/inat-Lux-yearly-evolution.html', label: 'Lux yearly evolution', desc: 'Yearly evolution of the share of observations from Luxembourg on iNaturalist.' },
      { path: 'Tools/species-yearly-histogram.html', label: 'Species yearly histogram', desc: 'Lookup a species name to generate yearly histograms of observation counts.' },
      { path: 'Tools/lux-last-week-users.html', label: 'Observers (last 7 days)', desc: 'Observers active in Luxembourg over the last 7 days.' },
      { path: 'Tools/communes.html', label: 'Luxembourg communes', desc: 'Communes of Luxembourg with area, population and iNaturalist place ID.' },
      { path: 'Tools/iNat-new-species.html', label: 'New species in Luxembourg', desc: 'Species observed in Luxembourg with observation counts, filterable by user, quality grade and rank.' },
      { path: 'Tools/FirstRecordDetector.html', label: 'First Record Detector', desc: 'Find first iNat records for Luxembourg.' },
      { path: 'Tools/RecordDetective(minimal).html', label: 'Record Detective', desc: 'Find potential first iNat records, errors, and long unseen species for Luxembourg.' }
    ]},
    { label: 'CNC', tools: [
      { path: 'Tools/CNC2025-users.html', label: 'CNC participants', desc: 'Overview of the City Nature Challenge user activity.' },
      { path: 'Tools/CNC-data-overview.html', label: 'CNC data overview', desc: 'Quick overview of the City Nature Challenge data.' }
    ]},
    { label: 'Other', tools: [
      { path: 'Tools/places.html', label: 'Place search', desc: 'Search iNaturalist places (testing tool).' },
      { path: 'Tools/observations-csv.html', label: 'Observations CSV export', desc: 'Download observations for any iNaturalist API query as CSV, including annotations, with rate-limit-safe pagination.' }
    ]},
    { label: 'Resources', tools: [
      { path: 'pages/links.html', label: 'Useful links', desc: 'Collection of useful links.' }
    ]}
  ];
  var PAGES = [{ path: 'index.html', label: 'Overview', desc: 'iNaturalist helper tools and pages published in this repository via GitHub Pages.' }]
    .concat(GROUPS.reduce(function (acc, g) { return acc.concat(g.tools); }, []));

  /* page title/description blocks that get folded into the top bar */
  var FOLD = {
    'index.html': ['main>h1', 'main>p.sub'],
    'Tools/CNC-data-overview.html': [],
    'Tools/CNC2025-users.html': ['.top-menu', 'body>header'],
    'Tools/FirstRecordDetector.html': ['body>h1'],
    'Tools/RecordDetective(minimal).html': ['body>h1'],
    'Tools/ZPIN-user.html': ['.top-menu', 'body>h1'],
    'Tools/communes.html': ['.top-menu', 'body>h1'],
    'Tools/compare_species_user.html': ['.top-menu', 'body>h2'],
    'Tools/daily-user-map-timeline.html': ['.top-menu', 'body>h2'],
    'Tools/iNat-new-species.html': ['body>h1'],
    'Tools/inat-Lux-yearly-evolution.html': ['.top-menu', 'body>h1'],
    'Tools/location_histogram.html': ['body>h1'],
    'Tools/lux-last-week-users.html': ['body>h1'],
    'Tools/new-taxa-user.html': ['.top-menu', 'body>h2'],
    'Tools/observations-csv.html': ['main>.top-menu', 'main>h1'],
    'Tools/places.html': ['.top-menu', 'body>h1'],
    'Tools/species-yearly-histogram.html': ['.top-menu', 'body>h1'],
    'Tools/top-users-lux.html': ['.top-menu', 'body>h1'],
    'pages/links.html': ['.top-menu', 'body>h1']
  };

  var CARET = '<svg class="ih-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  var ORDER = ['auto', 'light', 'dark'];
  var ICONS = {
    auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>',
    light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>'
  };

  /* Match the full repo-relative path (folder + file) against the URL,
     so pages with the same file name in different folders stay distinct. */
  function currentPath() {
    var path = decodeURIComponent(location.pathname).replace(/\/+/g, '/');
    var hit = PAGES.map(function (p) { return p.path; }).filter(function (p) {
      return path === '/' + p || path.slice(-(p.length + 1)) === '/' + p;
    })[0];
    return hit || 'index.html';
  }
  function pageMeta(full) {
    var p = PAGES.filter(function (x) { return x.path === full; })[0] || {};
    var title = (document.title || '').trim() || p.label || 'inat-helpers';
    var desc = '';
    var m = document.querySelector('meta[name="description"]');
    if (m) desc = (m.getAttribute('content') || '').trim();
    if (!desc) {
      var el = document.querySelector('header .sub, header p, .sub, .subtitle, main>p');
      if (el) desc = el.textContent.replace(/\s+/g, ' ').trim();
    }
    return { title: title, desc: desc || p.desc || '' };
  }

  function build() {
    if (document.querySelector('.ih-nav')) return;
    document.body.classList.add('has-ih-nav');

    var full = currentPath();
    (FOLD[full] || []).forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (e) { e.classList.add('ih-folded'); });
    });
    var meta = pageMeta(full);

    var nav = document.createElement('nav');
    nav.className = 'ih-nav';
    nav.setAttribute('aria-label', 'inat-helpers tools');

    var brand = document.createElement('a');
    brand.className = 'ih-brand' + (full === 'index.html' ? ' active' : '');
    brand.href = root + 'index.html';
    brand.title = 'Back to the inat-helpers overview';
    brand.innerHTML = '<img src="' + root + 'assets/favicon.svg" alt=""><span>inat-helpers</span>';
    nav.appendChild(brand);

    /* one menu point per category, with the category's tools as submenu */
    var links = document.createElement('span');
    links.className = 'ih-links';
    GROUPS.forEach(function (g) {
      var grp = document.createElement('span');
      grp.className = 'ih-group';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ih-link ih-group-btn' + (g.tools.some(function (t) { return t.path === full; }) ? ' active' : '');
      btn.setAttribute('aria-haspopup', 'true');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<span>' + g.label + '</span>' + CARET;

      var sub = document.createElement('span');
      sub.className = 'ih-sub';
      sub.setAttribute('role', 'menu');
      g.tools.forEach(function (t) {
        var a = document.createElement('a');
        a.className = 'ih-sub-link' + (t.path === full ? ' active' : '');
        a.setAttribute('role', 'menuitem');
        a.href = root + encodeURI(t.path);
        a.textContent = t.label;
        a.title = t.desc;
        sub.appendChild(a);
      });

      btn.addEventListener('click', function () {
        var open = grp.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          grp.classList.remove('open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });

      grp.appendChild(btn);
      grp.appendChild(sub);
      links.appendChild(grp);
    });
    document.addEventListener('click', function (e) {
      links.querySelectorAll('.ih-group.open').forEach(function (grp) {
        if (!grp.contains(e.target)) {
          grp.classList.remove('open');
          grp.querySelector('.ih-group-btn').setAttribute('aria-expanded', 'false');
        }
      });
    });
    nav.appendChild(links);

    var cur = document.createElement('span');
    cur.className = 'ih-current';
    var nm = document.createElement('b');
    nm.className = 'ih-name';
    nm.textContent = meta.title;
    var ds = document.createElement('span');
    ds.className = 'ih-desc';
    ds.textContent = meta.desc;
    ds.title = meta.desc;
    cur.appendChild(nm);
    cur.appendChild(ds);
    nav.appendChild(cur);

    var btn = document.createElement('button');
    btn.className = 'ih-theme';
    btn.type = 'button';
    function renderBtn() {
      var p = pref();
      btn.innerHTML = ICONS[p] + '<span>' + p + '</span>';
      btn.title = 'Colour theme: ' + p + ' — click to switch (auto / light / dark)';
      btn.setAttribute('aria-label', btn.title);
    }
    btn.addEventListener('click', function () {
      var next = ORDER[(ORDER.indexOf(pref()) + 1) % ORDER.length];
      try { localStorage.setItem(KEY, next); } catch (e) {}
      applyTheme();
      renderBtn();
    });
    renderBtn();
    nav.appendChild(btn);

    document.body.insertBefore(nav, document.body.firstChild);

    /* full-bleed bar: cancel whatever horizontal margin/padding the page
       puts on <body> (varies per tool), so the bar always spans the
       whole viewport width; recompute on resize (media queries) */
    function fit() {
      var cs = getComputedStyle(document.body);
      nav.style.marginLeft = 'calc((' + cs.marginLeft + ' + ' + cs.paddingLeft + ') * -1)';
      nav.style.marginRight = 'calc((' + cs.marginRight + ' + ' + cs.paddingRight + ') * -1)';
    }
    fit();
    window.addEventListener('resize', fit);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
