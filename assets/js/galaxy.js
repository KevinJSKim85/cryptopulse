/**
 * CRYPTOPULSE — Keyword Galaxy mode
 * Standalone overlay over the main dashboard. Renders top discourse keywords
 * across 5 categories as a drifting cloud, colored by sentiment temperature.
 *
 * Depends on: window.SourcesExtended, window.KeywordsMaster, window.API,
 *             optional window.MCPClient (GDELT extra source).
 */
(function () {
  'use strict';

  // ── State ──
  var state = {
    inited: false,
    open: false,
    items: [],
    kwAll: null,             // raw extractGalaxyKeywords result
    visible: [],             // currently rendered .kw-planet elements
    cache: { ts: 0, ttl: 5 * 60 * 1000 },
    drift: { raf: 0, t0: 0 },
    filters: {
      categories: new Set(['geopolitics','economy','crypto','social','institutions']),
      countries: new Set(),  // populated from SourcesExtended on init
      sources: { sns: { direct: true, stakeholder: true }, media: { direct: true, indirect: true } }
    },
    showAllCountries: false,
    legendOpen: false,
    fetchInFlight: false
  };

  // ── DOM helpers ──
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c];
    });
  }
  function fmtTime(d) {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', hour12: false
      }).format(d);
    } catch (_) { return ''; }
  }

  // ── Init ──
  function init() {
    if (state.inited) return;
    var overlay = document.getElementById('galaxy-overlay');
    if (!overlay) {
      console.warn('[Galaxy] #galaxy-overlay missing');
      return;
    }
    overlay.removeAttribute('hidden');
    overlay.innerHTML = buildSkeleton();

    // Initialize country filter set from SourcesExtended.defaultOn
    if (window.SourcesExtended && SourcesExtended.countries) {
      Object.keys(SourcesExtended.countries).forEach(function (cc) {
        if (SourcesExtended.countries[cc].defaultOn) state.filters.countries.add(cc);
      });
      // Always include "GLOBAL" pseudo-region for items without a country
      state.filters.countries.add('GLOBAL');
    }

    drawStars(overlay.querySelector('.galaxy-stars'));
    bindEvents(overlay);
    renderFilterBar();
    renderLegend();
    state.inited = true;
  }

  function buildSkeleton() {
    return (
      '<div class="galaxy-bg"></div>' +
      '<canvas class="galaxy-stars"></canvas>' +
      '<div class="galaxy-topbar">' +
        '<button class="galaxy-back-btn" id="galaxy-back">' +
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>' +
          'Dashboard' +
        '</button>' +
        '<div class="galaxy-title">' +
          '<span>KEYWORD <span class="accent">GALAXY</span></span>' +
          '<span class="sub" id="galaxy-sub">no data yet</span>' +
        '</div>' +
        '<div class="galaxy-stats">' +
          '<div class="stat"><span class="lbl">Items</span><span class="val" id="galaxy-stat-items">—</span></div>' +
          '<div class="stat"><span class="lbl">Keywords</span><span class="val" id="galaxy-stat-kw">—</span></div>' +
          '<div class="stat"><span class="lbl">Window</span><span class="val">24H</span></div>' +
        '</div>' +
        '<button class="galaxy-legend-btn" id="galaxy-legend-toggle" title="Legend">i</button>' +
      '</div>' +
      '<div class="galaxy-canvas" id="galaxy-canvas">' +
        '<div class="galaxy-empty" id="galaxy-empty">' +
          '<div>LOADING DISCOURSE…</div>' +
          '<div class="sub">aggregating press &amp; sns sources</div>' +
        '</div>' +
      '</div>' +
      '<div class="galaxy-filters" id="galaxy-filters"></div>' +
      '<div class="galaxy-legend" id="galaxy-legend"></div>' +
      '<div class="galaxy-popover" id="galaxy-popover"></div>'
    );
  }

  // ── Stars background ──
  function drawStars(canvas) {
    if (!canvas) return;
    function resize() {
      var dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      var ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      var w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      var stars = 220;
      for (var i = 0; i < stars; i++) {
        var x = Math.random() * w;
        var y = Math.random() * h;
        var r = Math.random() * 1.1 + 0.2;
        var alpha = 0.18 + Math.random() * 0.55;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,' + alpha.toFixed(2) + ')';
        ctx.fill();
        if (Math.random() < 0.04) {
          ctx.beginPath();
          ctx.arc(x, y, r * 3, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(120,180,255,0.06)';
          ctx.fill();
        }
      }
    }
    resize();
    window.addEventListener('resize', resize);
  }

  // ── Filter bar ──
  function renderFilterBar() {
    var bar = document.getElementById('galaxy-filters');
    if (!bar) return;
    var meta = (window.KeywordsMaster && KeywordsMaster.CATEGORY_META) || {};
    // Categories group
    var catHtml = '<div class="filter-group"><span class="group-label">Categories</span>';
    ['geopolitics','economy','crypto','social','institutions'].forEach(function (c) {
      var m = meta[c] || { shortLabel: c.toUpperCase() };
      catHtml += '<button class="filter-pill cat-' + c + ' active" data-filter="cat" data-val="' + c + '">' +
                   '<span class="dot ' + c + '"></span>' + (m.shortLabel || c.toUpperCase()) +
                 '</button>';
    });
    catHtml += '</div>';

    // Countries group — show defaultOn first, then a "more" button
    var countries = (window.SourcesExtended && SourcesExtended.countries) || {};
    var ccList = Object.keys(countries);
    var primary = ccList.filter(function (cc) { return countries[cc].defaultOn; });
    var rest = ccList.filter(function (cc) { return !countries[cc].defaultOn; });
    var ctyHtml = '<div class="filter-group"><span class="group-label">Countries</span>';
    primary.concat(state.showAllCountries ? rest : []).forEach(function (cc) {
      var on = state.filters.countries.has(cc);
      ctyHtml += '<button class="filter-pill' + (on ? ' active' : '') + '" data-filter="cty" data-val="' + cc + '">' +
                   escapeHtml(countries[cc].flag || cc) +
                 '</button>';
    });
    if (rest.length && !state.showAllCountries) {
      ctyHtml += '<button class="filter-more-btn" id="cty-more">+ ' + rest.length + ' more</button>';
    }
    ctyHtml += '</div>';

    // Sources group
    var s = state.filters.sources;
    var srcHtml = '<div class="filter-group"><span class="group-label">Sources</span>' +
      '<button class="filter-pill' + (s.media.direct ? ' active' : '') + '" data-filter="src" data-val="media-direct">Media · direct</button>' +
      '<button class="filter-pill' + (s.media.indirect ? ' active' : '') + '" data-filter="src" data-val="media-indirect">Media · indirect</button>' +
      '<button class="filter-pill' + (s.sns.direct ? ' active' : '') + '" data-filter="src" data-val="sns-direct">SNS · direct</button>' +
      '<button class="filter-pill' + (s.sns.stakeholder ? ' active' : '') + '" data-filter="src" data-val="sns-stakeholder">SNS · stakeholder</button>' +
      '</div>';

    bar.innerHTML = catHtml + ctyHtml + srcHtml;
  }

  // ── Legend panel ──
  function renderLegend() {
    var leg = document.getElementById('galaxy-legend');
    if (!leg) return;
    var meta = (window.KeywordsMaster && KeywordsMaster.CATEGORY_META) || {};
    var cats = (window.KeywordsMaster && KeywordsMaster.CATEGORIES) || ['geopolitics','economy','crypto','social','institutions'];
    var catRows = cats.map(function (c) {
      var m = meta[c] || {};
      return '<div class="legend-cat-row">' +
               '<div class="swatch" style="background:' + (m.color || '#fff') + ';color:' + (m.color || '#fff') + '"></div>' +
               '<div class="cat-info">' +
                 '<div class="label">' + escapeHtml(m.label || c) + '</div>' +
                 '<div class="desc">' + escapeHtml(m.description || '') + '</div>' +
               '</div>' +
             '</div>';
    }).join('');

    var insts = (window.KeywordsMaster && KeywordsMaster.LEXICONS && KeywordsMaster.LEXICONS.institutions) || [];
    // Group by country
    var byCountry = {};
    insts.forEach(function (i) {
      var c = i.country || 'GLOBAL';
      (byCountry[c] = byCountry[c] || []).push(i);
    });
    var instHtml = Object.keys(byCountry).sort().map(function (cc) {
      var rows = byCountry[cc].map(function (i) {
        return '<div class="legend-inst">' +
                 '<div class="ab">' + escapeHtml(i.abbrev) + '</div>' +
                 '<div class="fn">' + escapeHtml(i.fullName) + '</div>' +
               '</div>';
      }).join('');
      return '<div class="legend-inst" style="grid-template-columns:1fr"><div class="country">' + escapeHtml(cc) + '</div></div>' + rows;
    }).join('');

    leg.innerHTML =
      '<div class="legend-head"><div class="title">Legend</div><button class="close" id="legend-close">×</button></div>' +
      '<div class="legend-body">' +
        '<div class="legend-section">' +
          '<div class="sec-title">Categories</div>' +
          catRows +
        '</div>' +
        '<div class="legend-section">' +
          '<div class="sec-title">Institutions (' + insts.length + ')</div>' +
          instHtml +
        '</div>' +
        '<div class="legend-section">' +
          '<div class="sec-title">Reading the Galaxy</div>' +
          '<div style="font-size:11px;color:rgba(255,255,255,0.55);line-height:1.6">' +
            '<strong style="color:#e4e7f0">Size</strong> = mention frequency across the chosen window.<br>' +
            '<strong style="color:#e4e7f0">Color</strong> = sentiment temperature (green = bullish/positive, red = bearish/negative, neutral = white).<br>' +
            '<strong style="color:#e4e7f0">Glow</strong> = recent acceleration of mentions.<br>' +
            '<strong style="color:#e4e7f0">Hover</strong> any keyword to see the actual articles driving it.' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // ── Events ──
  function bindEvents(overlay) {
    overlay.addEventListener('click', function (e) {
      var t = e.target;
      // Back button
      if (t.closest('#galaxy-back')) { exit(); return; }
      // Legend toggle
      if (t.closest('#galaxy-legend-toggle')) {
        document.getElementById('galaxy-legend').classList.add('open');
        return;
      }
      if (t.closest('#legend-close')) {
        document.getElementById('galaxy-legend').classList.remove('open');
        return;
      }
      // Country "more" expand
      if (t.closest('#cty-more')) {
        state.showAllCountries = true;
        renderFilterBar();
        return;
      }
      // Filter pills
      var pill = t.closest('.filter-pill');
      if (pill) {
        var f = pill.dataset.filter;
        var v = pill.dataset.val;
        toggleFilter(f, v);
        return;
      }
      // Popover close
      if (t.closest('.pop-close')) {
        hidePopover();
        return;
      }
      // Popover article click
      var art = t.closest('.pop-article');
      if (art && art.dataset.link) {
        window.open(art.dataset.link, '_blank', 'noopener');
        return;
      }
    });

    // Keyword hover (delegated)
    var canvas = overlay.querySelector('#galaxy-canvas');
    canvas.addEventListener('mouseover', function (e) {
      var p = e.target.closest('.kw-planet');
      if (p) showPopoverFor(p);
    });
    canvas.addEventListener('mouseleave', function () {
      // Don't auto-hide; user can click outside or close button
    });

    // ESC to exit
    document.addEventListener('keydown', function (e) {
      if (!state.open) return;
      if (e.key === 'Escape') {
        if (state.legendOpen) {
          document.getElementById('galaxy-legend').classList.remove('open');
        } else {
          hidePopover();
        }
      }
    });
  }

  function toggleFilter(group, val) {
    if (group === 'cat') {
      if (state.filters.categories.has(val)) state.filters.categories.delete(val);
      else state.filters.categories.add(val);
    } else if (group === 'cty') {
      if (state.filters.countries.has(val)) state.filters.countries.delete(val);
      else state.filters.countries.add(val);
    } else if (group === 'src') {
      var parts = val.split('-'); // media-direct, sns-stakeholder
      var s = state.filters.sources;
      s[parts[0]][parts[1]] = !s[parts[0]][parts[1]];
    }
    renderFilterBar();
    debounceRender();
  }

  var renderTimer = 0;
  function debounceRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(rebuildKeywords, 120);
  }

  // ── Enter / Exit ──
  function enter() {
    if (!state.inited) init();
    if (state.open) return;
    state.open = true;
    document.body.classList.add('galaxy-mode');
    if (window.location.hash !== '#galaxy') {
      try { history.pushState(null, '', '#galaxy'); } catch (_) {}
    }
    var fresh = (Date.now() - state.cache.ts) > state.cache.ttl;
    if (fresh || state.items.length === 0) loadAndRender();
    else rebuildKeywords();
    startDrift();
  }

  function exit() {
    if (!state.open) return;
    state.open = false;
    document.body.classList.remove('galaxy-mode');
    if (window.location.hash === '#galaxy') {
      try { history.pushState(null, '', window.location.pathname); } catch (_) {}
    }
    stopDrift();
    hidePopover();
  }

  // ── Data load ──
  function normalizeNewsItem(it) {
    var srcId = (it.source || '').toLowerCase().replace(/\s+/g,'');
    return {
      title: it.title || '',
      description: it.description || '',
      link: it.link || '',
      pubDate: it.pubDate || new Date().toISOString(),
      source: it.source || 'unknown',
      region: it.region ? it.region.toUpperCase() : 'GLOBAL',
      _sentiment: it._sentiment || 0,
      _sourceType: 'media',
      _sourceTier: classifyMediaTier(srcId)
    };
  }
  function classifyMediaTier(id) {
    if (!window.SourcesExtended) return 'direct';
    var t = SourcesExtended.mediaTiers || {};
    if (Array.isArray(t.indirect) && t.indirect.indexOf(id) !== -1) return 'indirect';
    return 'direct';
  }
  function normalizeXPost(p) {
    return {
      title: p.text || '',
      description: '',
      link: p.link || '',
      pubDate: p.pubDate || new Date().toISOString(),
      source: '@' + (p.handle || ''),
      region: 'GLOBAL',
      _sentiment: p._sentiment || 0,
      _sourceType: 'sns',
      _sourceTier: classifyXTier(p.handle)
    };
  }
  function classifyXTier(handle) {
    if (!window.SourcesExtended) return 'direct';
    var t = SourcesExtended.snsTiers || {};
    if (Array.isArray(t.stakeholder) && t.stakeholder.indexOf(handle) !== -1) return 'stakeholder';
    return 'direct';
  }

  function loadAndRender() {
    if (state.fetchInFlight) return;
    state.fetchInFlight = true;
    var sub = document.getElementById('galaxy-sub');
    if (sub) sub.textContent = 'fetching …';

    var tasks = [];
    if (window.API && typeof API.getAllNews === 'function') tasks.push(API.getAllNews().catch(function(){return [];}));
    else tasks.push(Promise.resolve([]));
    if (window.API && typeof API.getXFeed === 'function') tasks.push(API.getXFeed().catch(function(){return null;}));
    else tasks.push(Promise.resolve(null));
    // GDELT extra source (free, no key, browser-direct)
    if (window.MCPClient && typeof MCPClient.gdelt === 'function') {
      tasks.push(MCPClient.gdelt().catch(function () { return []; }));
    } else {
      tasks.push(Promise.resolve([]));
    }

    Promise.all(tasks).then(function (results) {
      var news = results[0] || [];
      var xFeed = results[1] || { posts: [] };
      var gdelt = results[2] || [];

      // Re-score sentiment for items if Sentiment is loaded but _sentiment missing
      if (window.Sentiment && typeof Sentiment.aggregate === 'function') {
        Sentiment.aggregate(news);
      }

      var allItems = []
        .concat(news.map(normalizeNewsItem))
        .concat((xFeed && xFeed.posts ? xFeed.posts : []).map(normalizeXPost))
        .concat(gdelt); // GDELT items already in normalized shape

      state.items = allItems;
      state.cache.ts = Date.now();

      // Run extraction with no filters first; rebuildKeywords applies live filters
      if (window.KeywordsMaster && typeof KeywordsMaster.extractGalaxyKeywords === 'function') {
        try {
          state.kwAll = KeywordsMaster.extractGalaxyKeywords(allItems, {});
        } catch (e) {
          console.warn('[Galaxy] extract failed', e);
          state.kwAll = { geopolitics:[], economy:[], crypto:[], social:[], institutions:[] };
        }
      } else {
        state.kwAll = null;
      }

      rebuildKeywords();
    }).catch(function (e) {
      console.error('[Galaxy] load error', e);
    }).then(function () {
      state.fetchInFlight = false;
    });
  }

  // ── Rebuild visible keywords from current filters ──
  function rebuildKeywords() {
    var canvas = document.getElementById('galaxy-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.kw-planet').forEach(function (n) { n.remove(); });
    var emptyEl = document.getElementById('galaxy-empty');

    if (!state.kwAll || !state.items.length) {
      if (emptyEl) emptyEl.style.display = '';
      updateStats(0, 0);
      return;
    }

    // Apply filters via re-running extractGalaxyKeywords on filtered items
    var filteredItems = state.items.filter(function (it) {
      // Country filter
      if (state.filters.countries.size && !state.filters.countries.has(it.region) && !state.filters.countries.has('GLOBAL') && it.region !== 'GLOBAL') {
        // If user toggled a region, only include if matched OR GLOBAL pseudo-region was kept
      }
      if (!state.filters.countries.has(it.region)) return false;
      // Source filter
      var st = state.filters.sources;
      var type = it._sourceType || 'media';
      var tier = it._sourceTier || 'direct';
      if (type === 'sns') {
        if (tier === 'direct' && !st.sns.direct) return false;
        if (tier === 'stakeholder' && !st.sns.stakeholder) return false;
      } else {
        if (tier === 'direct' && !st.media.direct) return false;
        if (tier === 'indirect' && !st.media.indirect) return false;
      }
      return true;
    });

    var kw;
    if (window.KeywordsMaster && typeof KeywordsMaster.extractGalaxyKeywords === 'function') {
      kw = KeywordsMaster.extractGalaxyKeywords(filteredItems, {});
    } else {
      kw = state.kwAll;
    }

    // Filter categories
    var cats = ['geopolitics','economy','crypto','social','institutions'].filter(function (c) {
      return state.filters.categories.has(c);
    });

    if (!cats.length || !filteredItems.length) {
      if (emptyEl) {
        emptyEl.style.display = '';
        emptyEl.innerHTML = '<div>NO KEYWORDS IN WINDOW</div><div class="sub">try broadening filters</div>';
      }
      updateStats(filteredItems.length, 0);
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    // Robust dimensions: canvas may not be laid out yet on first paint.
    // Fall back to window minus topbar(56) and filter bar(56).
    var rect = canvas.getBoundingClientRect();
    var w = rect.width || canvas.clientWidth || window.innerWidth;
    var h = rect.height || canvas.clientHeight || Math.max(360, window.innerHeight - 130);
    if (w < 200 || h < 200) {
      requestAnimationFrame(function () { setTimeout(rebuildKeywords, 30); });
      return;
    }
    var clusters = computeClusters(cats, w, h);
    var meta = (window.KeywordsMaster && KeywordsMaster.CATEGORY_META) || {};

    var totalRendered = 0;
    var maxPerCat = 50;
    // Collision grid (cell size — smaller = denser packing allowed)
    var CELL = 18;
    var cols = Math.ceil(w / CELL);
    var rows = Math.ceil(h / CELL);
    var grid = new Uint8Array(cols * rows);
    function gridMark(bx, by, bw, bh) {
      var x0 = Math.max(0, Math.floor(bx / CELL));
      var y0 = Math.max(0, Math.floor(by / CELL));
      var x1 = Math.min(cols - 1, Math.floor((bx + bw) / CELL));
      var y1 = Math.min(rows - 1, Math.floor((by + bh) / CELL));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) grid[y * cols + x] = 1;
    }
    function gridFree(bx, by, bw, bh) {
      var x0 = Math.max(0, Math.floor(bx / CELL));
      var y0 = Math.max(0, Math.floor(by / CELL));
      var x1 = Math.min(cols - 1, Math.floor((bx + bw) / CELL));
      var y1 = Math.min(rows - 1, Math.floor((by + bh) / CELL));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (grid[y * cols + x]) return false;
      return true;
    }
    function findFreeSpot(cx, cy, bw, bh, maxR) {
      // Spiral search outward from preferred center
      var bx0 = cx - bw / 2, by0 = cy - bh / 2;
      if (bx0 >= 4 && bx0 + bw <= w - 4 && by0 >= 4 && by0 + bh <= h - 4 && gridFree(bx0, by0, bw, bh)) {
        return { x: bx0, y: by0 };
      }
      var step = CELL;
      for (var r = step; r < maxR; r += step) {
        var n = Math.max(8, Math.floor(r / 4));
        for (var i = 0; i < n; i++) {
          var a = (i / n) * Math.PI * 2 + (r * 0.13);
          var bx = cx + Math.cos(a) * r - bw / 2;
          var by = cy + Math.sin(a) * r - bh / 2;
          if (bx < 4 || bx + bw > w - 4 || by < 4 || by + bh > h - 4) continue;
          if (gridFree(bx, by, bw, bh)) return { x: bx, y: by };
        }
      }
      return null;
    }

    cats.forEach(function (cat) {
      var arr = (kw && kw[cat]) || [];
      var top = arr.slice(0, maxPerCat);
      var maxC = top.length ? top[0].count : 1;
      var center = clusters[cat];
      var hue = (meta[cat] && meta[cat].hue) || 200;

      top.forEach(function (k, idx) {
        var ratio = k.count / maxC;
        // Logarithmic scale flattens the dominant keyword so it doesn't hog the cluster
        var logRatio = Math.log(1 + ratio * 9) / Math.log(10); // 0..1
        var size = 11 + logRatio * 22; // 11 to 33 px (was 12 to 40)
        // Width estimate: char count * size * 0.5 + count badge
        var labelLen = (k.word || '').length + String(k.count).length + 1;
        var bw = labelLen * size * 0.55 + 8;
        var bh = size * 1.2;

        // Try cluster center first; if too crowded, fall back to wider canvas search
        var spot = findFreeSpot(center.x, center.y, bw, bh, Math.max(w, h) * 0.7);
        if (!spot) {
          // Last resort: anywhere on canvas
          spot = findFreeSpot(w / 2, h / 2, bw, bh, Math.max(w, h));
        }
        if (!spot) return;

        gridMark(spot.x, spot.y, bw, bh);

        // Color: KEEP category hue. Sentiment shifts ONLY lightness/saturation.
        // Pos sentiment → brighter+greener tint, Neg → red tint, Neutral → category hue
        var s = k.sentiment || 0;
        var finalHue, sat, light;
        if (s > 0.18) { finalHue = (hue + 155) / 2; sat = 70; light = 60 + Math.min(15, s * 18); }
        else if (s < -0.18) { finalHue = (hue + 350) / 2; sat = 72; light = 60 + Math.min(12, -s * 15); }
        else { finalHue = hue; sat = 55; light = 70; }
        var color = 'hsl(' + finalHue.toFixed(0) + ',' + sat + '%,' + light.toFixed(0) + '%)';
        var glow = 4 + ratio * 14;

        var span = el('span', 'kw-planet');
        span.dataset.cat = cat;
        span.dataset.kw = k.word;
        span.dataset.idx = idx;
        span.style.left = spot.x.toFixed(1) + 'px';
        span.style.top = spot.y.toFixed(1) + 'px';
        span.style.fontSize = size.toFixed(1) + 'px';
        span.style.color = color;
        span.style.textShadow = '0 0 ' + glow + 'px ' + color + ', 0 0 ' + (glow * 2) + 'px rgba(0,0,0,0.4)';
        span.dataset.amp = (2 + Math.random() * 4).toFixed(2);
        span.dataset.spd = (0.18 + Math.random() * 0.32).toFixed(3);
        span.dataset.phx = (Math.random() * Math.PI * 2).toFixed(2);
        span.dataset.phy = (Math.random() * Math.PI * 2).toFixed(2);
        span.dataset.bx = spot.x;
        span.dataset.by = spot.y;
        span.innerHTML = escapeHtml(k.word) + '<span class="count">' + k.count + '</span>';
        canvas.appendChild(span);
        totalRendered++;
      });
    });

    updateStats(filteredItems.length, totalRendered);
  }

  function computeClusters(cats, w, h) {
    // Hand-tuned anchor zones (normalized 0..1) — spread across the canvas asymmetrically.
    // crypto is largest so it gets the center; geo upper-left, economy upper-right,
    // social lower-left, institutions lower-right.
    var anchors = {
      crypto:       { nx: 0.50, ny: 0.55 },
      geopolitics:  { nx: 0.22, ny: 0.30 },
      economy:      { nx: 0.78, ny: 0.30 },
      social:       { nx: 0.25, ny: 0.78 },
      institutions: { nx: 0.78, ny: 0.78 }
    };
    var out = {};
    var actives = cats.slice();
    if (actives.length === 1) {
      out[actives[0]] = { x: w / 2, y: h / 2 };
      return out;
    }
    actives.forEach(function (c, i) {
      var a = anchors[c];
      if (a) {
        out[c] = { x: w * a.nx, y: h * a.ny };
      } else {
        // Fallback: ring layout
        var ang = (i / actives.length) * Math.PI * 2 - Math.PI / 2;
        out[c] = { x: w / 2 + Math.cos(ang) * w * 0.3, y: h / 2 + Math.sin(ang) * h * 0.3 };
      }
    });
    return out;
  }

  function updateStats(items, kws) {
    var sub = document.getElementById('galaxy-sub');
    var si = document.getElementById('galaxy-stat-items');
    var sk = document.getElementById('galaxy-stat-kw');
    if (sub) sub.textContent = items + ' items · ' + kws + ' keywords · ' + fmtTime(new Date());
    if (si) si.textContent = items;
    if (sk) sk.textContent = kws;
  }

  // ── Drift loop ──
  function startDrift() {
    if (state.drift.raf) return;
    state.drift.t0 = performance.now();
    function tick(now) {
      var t = (now - state.drift.t0) / 1000;
      var canvas = document.getElementById('galaxy-canvas');
      if (canvas) {
        var planets = canvas.children;
        for (var i = 0; i < planets.length; i++) {
          var p = planets[i];
          if (!p.classList || !p.classList.contains('kw-planet')) continue;
          var amp = +p.dataset.amp;
          var spd = +p.dataset.spd;
          var phx = +p.dataset.phx;
          var phy = +p.dataset.phy;
          var dx = Math.sin(t * spd + phx) * amp;
          var dy = Math.cos(t * spd * 0.85 + phy) * amp;
          p.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0)';
        }
      }
      state.drift.raf = requestAnimationFrame(tick);
    }
    state.drift.raf = requestAnimationFrame(tick);
  }
  function stopDrift() {
    if (state.drift.raf) cancelAnimationFrame(state.drift.raf);
    state.drift.raf = 0;
  }

  // ── Popover ──
  function showPopoverFor(planet) {
    var cat = planet.dataset.cat;
    var word = planet.dataset.kw;
    var pop = document.getElementById('galaxy-popover');
    if (!pop || !state.kwAll) return;
    var entry = (state.kwAll[cat] || []).find(function (k) { return k.word === word; });
    if (!entry) return;

    var canvas = document.getElementById('galaxy-canvas');
    canvas.classList.add('has-focus');
    canvas.querySelectorAll('.kw-planet').forEach(function (n) { n.classList.remove('hover-focus'); });
    planet.classList.add('hover-focus');

    var meta = (window.KeywordsMaster && KeywordsMaster.CATEGORY_META && KeywordsMaster.CATEGORY_META[cat]) || {};
    var s = entry.sentiment || 0;
    var temp = Math.round(50 + s * 45);
    var p = 0, n = 0;
    (entry.articles || []).forEach(function (a) {
      if ((a.sentiment || 0) > 0.1) p++;
      else if ((a.sentiment || 0) < -0.1) n++;
    });
    var articles = (entry.articles || []).slice(0, 8);
    var artHtml = articles.map(function (a) {
      var sa = a.sentiment || 0;
      var cls = sa > 0.1 ? 'pos' : sa < -0.1 ? 'neg' : 'neu';
      return '<div class="pop-article ' + cls + '" data-link="' + escapeHtml(a.link || '#') + '">' +
               '<div class="tt-dot"></div>' +
               '<div>' +
                 '<div class="a-title">' + escapeHtml(a.title || '') + '</div>' +
                 '<div class="a-meta"><span>' + escapeHtml(a.source || '') + '</span><span>' + fmtTime(new Date(a.pubDate)) + '</span></div>' +
               '</div>' +
               '<div class="a-region">' + escapeHtml(a.region || 'GLOBAL') + '</div>' +
             '</div>';
    }).join('');
    var moreText = entry.articles.length > 8 ? '<div style="text-align:center;padding:8px;font-size:10px;color:rgba(255,255,255,0.4);font-family:var(--mono,monospace)">+ ' + (entry.articles.length - 8) + ' more in window</div>' : '';

    pop.innerHTML =
      '<div class="pop-head">' +
        '<span class="pop-word">' + escapeHtml(word) + '</span>' +
        '<span class="pop-cat ' + cat + '">' + escapeHtml(meta.shortLabel || cat) + '</span>' +
        '<div class="pop-stats">' +
          '<div><span class="v">' + entry.count + '</span> ' + (entry.count === 1 ? 'mention' : 'mentions') + '</div>' +
          '<div><span class="v" style="color:' + (temp > 55 ? '#00d9a3' : temp < 45 ? '#ff4d6d' : '#ffb547') + '">' + temp + '°</span></div>' +
        '</div>' +
        '<button class="pop-close">×</button>' +
      '</div>' +
      '<div class="pop-articles">' + (artHtml || '<div style="padding:14px;text-align:center;color:rgba(255,255,255,0.4);font-size:11px">no article references</div>') + moreText + '</div>';

    // Position
    var rect = planet.getBoundingClientRect();
    var pad = 14;
    pop.style.left = '-9999px';
    pop.style.top = '-9999px';
    pop.classList.add('visible');
    var pr = pop.getBoundingClientRect();
    var x = rect.right + pad;
    var y = rect.top;
    if (x + pr.width > window.innerWidth - 12) x = rect.left - pr.width - pad;
    if (x < 12) x = 12;
    if (y + pr.height > window.innerHeight - 12) y = window.innerHeight - pr.height - 12;
    if (y < 12) y = 12;
    pop.style.left = x + 'px';
    pop.style.top = y + 'px';
  }

  function hidePopover() {
    var pop = document.getElementById('galaxy-popover');
    if (pop) pop.classList.remove('visible');
    var canvas = document.getElementById('galaxy-canvas');
    if (canvas) {
      canvas.classList.remove('has-focus');
      canvas.querySelectorAll('.kw-planet.hover-focus').forEach(function (n) { n.classList.remove('hover-focus'); });
    }
  }

  // ── Public API ──
  window.Galaxy = {
    init: init,
    enter: enter,
    exit: exit,
    loadAndRender: loadAndRender,
    rebuild: rebuildKeywords,
    isOpen: function () { return state.open; }
  };
})();
