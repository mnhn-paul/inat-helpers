/* inat-helpers — shared iNaturalist API client + UI helpers.
   -----------------------------------------------------------
   One module every tool page loads so that all tools query the
   iNaturalist API the same way:

     * API v2 first (https://api.inaturalist.org/v2/...). v1 is only
       used where v2 has no equivalent (none needed so far — taxa,
       users and places search all exist in v2).
     * Gentle rate limiting: request starts are spaced out and HTTP
       429 responses are retried with exponential backoff, staying
       well inside the published limits (60 req/min, 10 000 req/day).
     * Small shared UI helpers (escape, element creation, sortable
       tables, autocomplete pickers, spinner, week numbers) so the
       pages do not each re-implement them.

   Usage:  <script src="../assets/inat.js"></script>  then  INat.v2(...),
   INat.speciesCounts({...}), INat.userPicker(...), …
*/
(function () {
  'use strict';

  var API = 'https://api.inaturalist.org';

  /* Well-known iNaturalist place IDs for Luxembourg */
  var LUX = {
    countryId: 8147,        // "Luxembourg" (country place)
    grandDuchyId: 120582    // "Grand-Duché de Luxembourg, LU"
  };

  var ICONIC_TAXA = [
    'Actinopterygii', 'Animalia', 'Amphibia', 'Arachnida', 'Aves',
    'Chromista', 'Fungi', 'Insecta', 'Mammalia', 'Mollusca',
    'Reptilia', 'Plantae', 'Protozoa'
  ];

  /* ---------- low-level fetch with throttling + 429 backoff ---------- */

  var lastStart = 0;
  var MIN_INTERVAL = 1000; // ms between request starts — stays within the 60 req/min iNat limit

  function throttle() {
    var wait = Math.max(0, lastStart + MIN_INTERVAL - Date.now());
    return new Promise(function (res) { setTimeout(res, wait); });
  }

  function buildUrl(path, params) {
    var url = API + path;
    if (params) {
      var usp = new URLSearchParams();
      Object.keys(params).forEach(function (k) {
        var v = params[k];
        if (v === undefined || v === null || v === '') return;
        usp.set(k, v);
      });
      var qs = usp.toString();
      if (qs) url += (url.indexOf('?') === -1 ? '?' : '&') + qs;
    }
    return url;
  }

  async function apiGet(path, params, opts) {
    opts = opts || {};
    var retries = opts.retries == null ? 5 : opts.retries;
    var attempt = 0;
    while (true) {
      await throttle();
      lastStart = Date.now();
      var res;
      try {
        res = await fetch(buildUrl(path, params), { headers: { 'Accept': 'application/json' } });
      } catch (err) {
        if (attempt >= retries) throw err;
        attempt++;
        await delay(500 * Math.pow(2, attempt));
        continue;
      }
      if (res.status === 429 && attempt < retries) {
        attempt++;
        await delay(1000 * Math.pow(2, attempt));
        continue;
      }
      if (!res.ok) {
        var body = '';
        try { body = await res.text(); } catch (e) {}
        throw new Error('iNat API ' + res.status + ' for ' + buildUrl(path, params) + (body ? ' — ' + body.slice(0, 200) : ''));
      }
      return res.json();
    }
  }

  /* v2 shorthand */
  function v2(endpoint, params, opts) { return apiGet('/v2/' + endpoint, params, opts); }

  /* ---------- endpoint helpers (all API v2) ---------- */

  function autocompleteUsers(q, perPage) {
    return v2('users/autocomplete', { q: q, per_page: perPage || 5, fields: 'id,login,name,icon_url' });
  }

  function autocompleteTaxa(q, perPage) {
    return v2('taxa/autocomplete', { q: q, per_page: perPage || 10 });
  }

  /* v2 has no /places/autocomplete that honours q — use /places?q= */
  function searchPlaces(q, perPage) {
    return v2('places', { q: q, per_page: perPage || 10, fields: 'id,uuid,name,display_name,place_type,admin_level,location' });
  }

  function getProject(idOrSlug, fields) {
    return v2('projects/' + encodeURIComponent(idOrSlug), { fields: fields || 'all' });
  }

  function searchProjects(q, perPage) {
    return v2('projects', { q: q, per_page: perPage || 30, fields: 'id,title,slug' });
  }

  function observations(params) { return v2('observations', params); }
  function speciesCounts(params) { return v2('observations/species_counts', params); }
  function histogram(params) { return v2('observations/histogram', params); }
  function observers(params) { return v2('observations/observers', params); }

  /* Paginate through a v2 list endpoint, collecting all results. */
  async function fetchAllPages(endpoint, params, opts) {
    opts = opts || {};
    var perPage = opts.perPage || 200;
    var maxPages = opts.maxPages || 50;
    var pageDelay = opts.pageDelay == null ? 1000 : opts.pageDelay;
    var all = [];
    var page = 1;
    while (page <= maxPages) {
      var data = await v2(endpoint, Object.assign({}, params, { page: page, per_page: perPage }));
      var results = data.results || [];
      all = all.concat(results);
      if (opts.onPage) opts.onPage(all.length, data.total_results);
      if (results.length < perPage || all.length >= (data.total_results || 0)) break;
      page++;
      if (pageDelay) await delay(pageDelay);
    }
    return all;
  }

  /* ---------- small utilities ---------- */

  function delay(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  function fmt(n) { return Number(n || 0).toLocaleString(); }

  function getWeekNumber(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  }

  function subtractOneDay(dateStr) {
    var d = new Date(dateStr);
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
  }

  function todayStr() { return new Date().toISOString().split('T')[0]; }

  /* ---------- shared UI widgets ---------- */

  /* Attach a debounced iNat user autocomplete dropdown to an input. */
  function userPicker(input, dropdown, onSelect) {
    var t;
    input.addEventListener('input', function () {
      clearTimeout(t);
      var q = input.value.trim();
      if (q.length < 2) { dropdown.innerHTML = ''; dropdown.style.display = 'none'; return; }
      t = setTimeout(async function () {
        try {
          var data = await autocompleteUsers(q, 6);
          dropdown.innerHTML = '';
          (data.results || []).forEach(function (u) {
            var item = el('<div class="ac-item"><img src="' + esc(u.icon_url || '') + '" alt=""><span><strong>' + esc(u.login) + '</strong>' + (u.name ? ' <small>' + esc(u.name) + '</small>' : '') + '</span></div>');
            item.addEventListener('click', function () {
              input.value = u.login;
              dropdown.innerHTML = ''; dropdown.style.display = 'none';
              onSelect(u);
            });
            dropdown.appendChild(item);
          });
          dropdown.style.display = data.results && data.results.length ? 'block' : 'none';
        } catch (e) { dropdown.innerHTML = ''; dropdown.style.display = 'none'; }
      }, 300);
    });
  }

  /* Generic click-to-sort for tables. numericCols: Set of column indexes sorted numerically. */
  function makeSortable(table, numericCols) {
    var ths = table.querySelectorAll('th.sortable');
    ths.forEach(function (th) {
      th.addEventListener('click', function () {
        var col = parseInt(th.dataset.column, 10);
        var asc = !(th.classList.contains('sorted-asc'));
        ths.forEach(function (h) { h.classList.remove('sorted-asc', 'sorted-desc'); });
        th.classList.add(asc ? 'sorted-asc' : 'sorted-desc');
        var rows = Array.from(table.querySelectorAll('tbody tr'));
        rows.sort(function (a, b) {
          var av = a.cells[col] ? a.cells[col].textContent.trim() : '';
          var bv = b.cells[col] ? b.cells[col].textContent.trim() : '';
          var cmp;
          if (numericCols && numericCols.has(col)) {
            cmp = (parseFloat(av.replace(/[^\d.-]/g, '')) || 0) - (parseFloat(bv.replace(/[^\d.-]/g, '')) || 0);
          } else {
            cmp = av.localeCompare(bv);
          }
          return asc ? cmp : -cmp;
        });
        var tb = table.querySelector('tbody');
        rows.forEach(function (r) { tb.appendChild(r); });
      });
    });
  }

  /* Simple full-page spinner overlay. */
  var spinnerEl = null;
  function showSpinner(msg) {
    if (!spinnerEl) {
      spinnerEl = el('<div class="ih-spinner"><div class="ih-spinner-wheel"></div><div class="ih-spinner-msg"></div></div>');
      document.body.appendChild(spinnerEl);
    }
    spinnerEl.querySelector('.ih-spinner-msg').textContent = msg || 'Loading…';
    spinnerEl.classList.add('on');
  }
  function hideSpinner() { if (spinnerEl) spinnerEl.classList.remove('on'); }

  /* Inline status line helper. */
  function setStatus(elm, msg, kind) {
    elm.textContent = msg || '';
    elm.className = 'ih-status' + (kind ? ' ' + kind : '');
  }

  /* ---------- shared basemaps ----------
     Default layers are keyless and verified to serve REAL tiles (checked by
     image content, not just HTTP status) from a GitHub Pages origin:
     OSM standard, Esri street/satellite/dark-gray, and the Geoportail
     Luxembourg WMS (topo / orthophoto / ZPIN boundaries).
     CARTO basemaps now return "API KEY REQUIRED" placeholder tiles without
     a key, so they are NOT offered. Providers that require an API key
     (Mapbox, Stadia/Stamen, Thunderforest) are only added when the user has
     stored a key locally via INat.setMapKey() — keys live in localStorage,
     never in the repo.
     Note: Geoportail WMS must be queried with WMS version 1.3.0 — Leaflet's
     default 1.1.1 returns blank tiles from this server. */
  var GEOPORTAIL_WMS = 'https://wms.geoportail.lu/public_map_layers/service';

  /* key-requiring providers the user can optionally enable */
  var KEYED_PROVIDERS = {
    mapbox: ['Mapbox Streets', 'Mapbox Dark', 'Mapbox Satellite'],
    stadia: ['Stadia Smooth', 'Stadia Terrain'],
    thunderforest: ['Thunderforest Outdoors', 'Thunderforest Landscape']
  };

  function mapKey(provider) {
    try { return localStorage.getItem('inat-mapkey-' + provider) || ''; } catch (e) { return ''; }
  }
  function setMapKey(provider, key) {
    try {
      if (key) localStorage.setItem('inat-mapkey-' + provider, key);
      else localStorage.removeItem('inat-mapkey-' + provider);
    } catch (e) {}
  }

  function geoportailWms(layers, opts) {
    return L.tileLayer.wms(GEOPORTAIL_WMS, Object.assign({
      version: '1.3.0', layers: layers, format: 'image/png', transparent: true,
      attribution: '© Geoportail Luxembourg'
    }, opts || {}));
  }

  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light') return false;
    if (t === 'dark') return true;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function keyedLayers() {
    var layers = {};
    var mb = mapKey('mapbox');
    if (mb) {
      layers['Mapbox Streets'] = L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=' + mb, { attribution: '&copy; Mapbox &copy; OpenStreetMap', tileSize: 512, zoomOffset: -1, maxZoom: 19 });
      layers['Mapbox Dark'] = L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/dark-v11/tiles/{z}/{x}/{y}?access_token=' + mb, { attribution: '&copy; Mapbox &copy; OpenStreetMap', tileSize: 512, zoomOffset: -1, maxZoom: 19 });
      layers['Mapbox Satellite'] = L.tileLayer('https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/tiles/{z}/{x}/{y}?access_token=' + mb, { attribution: '&copy; Mapbox &copy; OpenStreetMap &copy; Maxar', tileSize: 512, zoomOffset: -1, maxZoom: 19 });
    }
    var st = mapKey('stadia');
    if (st) {
      layers['Stadia Smooth'] = L.tileLayer('https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png?api_key=' + st, { attribution: '&copy; Stadia Maps &copy; OpenStreetMap', maxZoom: 20 });
      layers['Stadia Terrain'] = L.tileLayer('https://tiles.stadiamaps.com/tiles/stamen_terrain/{z}/{x}/{y}{r}.png?api_key=' + st, { attribution: '&copy; Stadia Maps &copy; OpenStreetMap &copy; Stamen', maxZoom: 18 });
    }
    var tf = mapKey('thunderforest');
    if (tf) {
      layers['Thunderforest Outdoors'] = L.tileLayer('https://tile.thunderforest.com/outdoors/{z}/{x}/{y}.png?apikey=' + tf, { attribution: '&copy; Thunderforest &copy; OpenStreetMap', maxZoom: 22 });
      layers['Thunderforest Landscape'] = L.tileLayer('https://tile.thunderforest.com/landscape/{z}/{x}/{y}.png?apikey=' + tf, { attribution: '&copy; Thunderforest &copy; OpenStreetMap', maxZoom: 22 });
    }
    return layers;
  }

  function addBaseMaps(map, opts) {
    opts = opts || {};
    var esriDarkLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri', maxZoom: 16 });
    var base = {
      'OSM Standard': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }),
      'Esri Street Map': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri, HERE, Garmin, FAO, NOAA, USGS, &copy; OpenStreetMap contributors', maxZoom: 19 }),
      'Esri Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics', maxZoom: 19 }),
      'Esri Dark Gray': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { attribution: 'Tiles &copy; Esri, HERE, Garmin', maxZoom: 16 })
    };
    if (opts.lux) {
      base['Geoportail — topo 1:100k'] = geoportailWms('1730', { transparent: false });
      base['Geoportail — orthophoto 2025'] = geoportailWms('3207', { transparent: false });
    }
    var keyed = keyedLayers();
    Object.keys(keyed).forEach(function (k) { base[k] = keyed[k]; });
    var overlays = Object.assign({}, opts.overlays || {});
    overlays['Esri Dark Gray labels'] = esriDarkLabels;
    var def = isDark() ? 'Esri Dark Gray' : 'OSM Standard';
    if (opts.default && base[opts.default]) def = opts.default;
    base[def].addTo(map);
    if (def === 'Esri Dark Gray') esriDarkLabels.addTo(map);
    L.control.layers(base, overlays, { position: 'topright' }).addTo(map);
    return base;
  }

  /* Small settings panel: lets the user store map API keys in localStorage
     (per browser, never committed). Reload the page to activate them. */
  function mapKeyPanel(container) {
    var html = '<details class="controls" style="max-width:none"><summary class="small muted">Map API keys (optional — stored only in this browser via localStorage)</summary>' +
      Object.keys(KEYED_PROVIDERS).map(function (p) {
        return '<div class="field grow"><label for="mk-' + p + '">' + p + ' API key</label>' +
          '<span class="row"><input type="password" id="mk-' + p + '" value="' + esc(mapKey(p)) + '" placeholder="paste key…" autocomplete="off">' +
          '<button class="btn small" data-mk-save="' + p + '">Save</button>' +
          '<button class="btn ghost small" data-mk-clear="' + p + '">Clear</button></span></div>';
      }).join('') +
      '<div class="small muted">Keyless defaults (OSM, Esri, Geoportail) always work — CARTO now needs a key and is therefore not offered. Keyed layers appear in the map layer switcher after saving + reload.</div></details>';
    container.innerHTML = html;
    container.querySelectorAll('[data-mk-save]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMapKey(btn.dataset.mkSave, container.querySelector('#mk-' + btn.dataset.mkSave).value.trim());
        btn.textContent = 'Saved';
        setTimeout(function () { btn.textContent = 'Save'; }, 1500);
      });
    });
    container.querySelectorAll('[data-mk-clear]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMapKey(btn.dataset.mkClear, '');
        container.querySelector('#mk-' + btn.dataset.mkClear).value = '';
      });
    });
  }

  /* Tab switching for merged multi-tool pages. Buttons [data-tab] toggle
     panels .tab-panel#tab-<name>; optional global hooks INatTabHooks[name](). */
  function initTabs() {
    var btns = document.querySelectorAll('.tab-btn');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b === btn); });
        document.querySelectorAll('.tab-panel').forEach(function (p) {
          p.classList.toggle('active', p.id === 'tab-' + name);
        });
        var hook = window.INatTabHooks && window.INatTabHooks[name];
        if (typeof hook === 'function') hook();
      });
    });
  }

  window.INat = {
    API: API,
    LUX: LUX,
    ICONIC_TAXA: ICONIC_TAXA,
    buildUrl: buildUrl,
    apiGet: apiGet,
    v2: v2,
    autocompleteUsers: autocompleteUsers,
    autocompleteTaxa: autocompleteTaxa,
    searchPlaces: searchPlaces,
    getProject: getProject,
    searchProjects: searchProjects,
    observations: observations,
    speciesCounts: speciesCounts,
    histogram: histogram,
    observers: observers,
    fetchAllPages: fetchAllPages,
    delay: delay,
    esc: esc,
    el: el,
    fmt: fmt,
    getWeekNumber: getWeekNumber,
    subtractOneDay: subtractOneDay,
    todayStr: todayStr,
    userPicker: userPicker,
    makeSortable: makeSortable,
    addBaseMaps: addBaseMaps,
    geoportailWms: geoportailWms,
    isDark: isDark,
    mapKey: mapKey,
    setMapKey: setMapKey,
    mapKeyPanel: mapKeyPanel,
    KEYED_PROVIDERS: KEYED_PROVIDERS,
    showSpinner: showSpinner,
    hideSpinner: hideSpinner,
    setStatus: setStatus,
    initTabs: initTabs
  };
})();
