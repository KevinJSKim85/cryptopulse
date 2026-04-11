(function () {
  'use strict';

  // ── Timezone detection ──
  const USER_TZ = (function () {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
    catch (_) { return 'UTC'; }
  })();
  const TZ_ABBR_OVERRIDE = {
    'Asia/Seoul': 'KST', 'Asia/Tokyo': 'JST', 'Asia/Shanghai': 'CST',
    'Asia/Hong_Kong': 'HKT', 'Asia/Singapore': 'SGT', 'Asia/Taipei': 'TWT',
    'Asia/Bangkok': 'ICT', 'Asia/Jakarta': 'WIB', 'Asia/Manila': 'PHT',
    'Asia/Kolkata': 'IST', 'Asia/Dubai': 'GST', 'Europe/London': 'UK',
    'Europe/Paris': 'CET', 'Europe/Berlin': 'CET', 'Europe/Moscow': 'MSK',
    'America/New_York': 'ET', 'America/Chicago': 'CT', 'America/Denver': 'MT',
    'America/Los_Angeles': 'PT', 'America/Sao_Paulo': 'BRT',
    'Australia/Sydney': 'AEDT', 'Pacific/Auckland': 'NZDT'
  };
  const TZ_ABBR = (function () {
    if (TZ_ABBR_OVERRIDE[USER_TZ]) return TZ_ABBR_OVERRIDE[USER_TZ];
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: USER_TZ, timeZoneName: 'short' })
        .formatToParts(new Date());
      const p = parts.find((x) => x.type === 'timeZoneName');
      return p ? p.value : USER_TZ.split('/').pop();
    } catch (_) { return 'LOCAL'; }
  })();

  const fmtLocalTime = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: USER_TZ
  });
  const fmtLocalHM = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: USER_TZ
  });
  const fmtLocalMD = new Intl.DateTimeFormat('en-US', {
    month: '2-digit', day: '2-digit', timeZone: USER_TZ
  });
  const fmtUtcTime = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC'
  });
  function fmtMonthDay(date) {
    try {
      const parts = fmtLocalMD.formatToParts(date);
      const month = (parts.find((part) => part.type === 'month') || {}).value;
      const day = (parts.find((part) => part.type === 'day') || {}).value;
      return month && day ? month + '/' + day : fmtLocalMD.format(date);
    } catch (_) {
      return fmtLocalMD.format(date);
    }
  }

  // ── State ──
  const state = {
    markets: [],
    klines: [],
    news: [],
    fng: [],
    global: null,
    trending: null,
    symbol: 'BTCUSDT',
    tf: '4h',
    usAgg: null,
    krAgg: null,
    // Correlation
    corrWindow: '14d',
    corrKlines: [],
    _corrCacheKey: null,
    // X / SNS
    xFeed: null,
    snsAgg: null,
    macroNews: [],
    geoNews: [],
    macroAgg: null,
    geoAgg: null,
    focusAsset: 'bitcoin',
    liveChannel: 'bloomberg',
    // News window (hours). 0 = ALL
    newsWindowH: 24,
    // Hover
    kwMap: new Map(),
    loaderHealth: {
      all: { status: 'loading', detail: 'BOOT' },
      chart: { status: 'loading', detail: 'BOOT' },
      sns: { status: 'loading', detail: 'BOOT' }
    }
  };

  const ASSET_RULES = {
    bitcoin: {
      label: 'BTC',
      symbol: 'BTCUSDT',
      aliases: ['bitcoin', 'btc', 'spot etf', 'etf', 'saylor', 'strategy'],
      macroBeta: 0.95,
      geoBeta: 0.90,
      attentionBias: 0.70
    },
    ethereum: {
      label: 'ETH',
      symbol: 'ETHUSDT',
      aliases: ['ethereum', 'eth', 'ether', 'vitalik', 'layer 2', 'l2'],
      macroBeta: 0.76,
      geoBeta: 0.58,
      attentionBias: 0.74
    },
    solana: {
      label: 'SOL',
      symbol: 'SOLUSDT',
      aliases: ['solana', 'sol', 'jupiter', 'memecoin', 'meme coin'],
      macroBeta: 0.54,
      geoBeta: 0.34,
      attentionBias: 0.96
    },
    ripple: {
      label: 'XRP',
      symbol: 'XRPUSDT',
      aliases: ['xrp', 'ripple', 'sec'],
      macroBeta: 0.46,
      geoBeta: 0.24,
      attentionBias: 0.68
    }
  };
  const LIVE_CHANNELS = {
    bloomberg: {
      label: 'BLOOMBERG',
      embed: 'https://www.youtube.com/embed/live_stream?channel=UCIALMKvObZNtJ6AmdCLP7Lg&autoplay=1&mute=1&controls=1&playsinline=1',
      note: 'Bloomberg Television live desk · muted autoplay'
    },
    sky: {
      label: 'SKY',
      embed: 'https://www.youtube.com/embed/live_stream?channel=UCoMdktPbSTixAyNGwb-UYkQ&autoplay=1&mute=1&controls=1&playsinline=1',
      note: 'Sky News rolling world coverage · muted autoplay'
    },
    dw: {
      label: 'DW',
      embed: 'https://www.youtube.com/embed/live_stream?channel=UCknLrEdhRCp1aegoMqRaCZg&autoplay=1&mute=1&controls=1&playsinline=1',
      note: 'DW News international monitor · muted autoplay'
    }
  };

  function windowedNews() {
    if (!state.newsWindowH) return state.news;
    const cutoff = Date.now() - state.newsWindowH * 3600000;
    return state.news.filter(function (n) {
      const t = new Date(n.pubDate).getTime();
      return !isNaN(t) && t >= cutoff;
    });
  }
  function windowLabel() {
    if (!state.newsWindowH) return 'all time';
    if (state.newsWindowH >= 168) return 'last ' + (state.newsWindowH / 24) + 'd';
    return 'last ' + state.newsWindowH + 'h';
  }
  function stampNow() {
    return fmtLocalHM.format(new Date()) + ' ' + TZ_ABBR;
  }
  function setSub(sel, text) {
    const el = document.querySelector(sel);
    if (el) el.textContent = text;
  }

  function cachedSuffix(items) {
    if (!(items && items.length)) return '';
    if (items.every((item) => item._snapshot)) return ' · snapshot';
    if (items.every((item) => item._cached)) return ' · cached';
    return '';
  }

  function setLoaderHealth(key, status, detail) {
    state.loaderHealth[key] = { status: status, detail: detail || '', at: Date.now() };
    updateStatusPill();
  }

  function updateStatusPill() {
    const pill = document.querySelector('.status-pill');
    if (!pill) return;
    const labelEl = pill.querySelector('span:last-child');
    const entries = Object.keys(state.loaderHealth).map((key) => ({
      key: key,
      status: state.loaderHealth[key] && state.loaderHealth[key].status ? state.loaderHealth[key].status : 'loading',
      detail: state.loaderHealth[key] && state.loaderHealth[key].detail ? state.loaderHealth[key].detail : ''
    }));
    let mode = 'loading';
    let text = 'SYNC';
    if (entries.every((entry) => entry.status === 'ok')) {
      mode = 'ok';
      text = 'LIVE';
    } else if (entries.some((entry) => entry.status === 'fail')) {
      const nonFail = entries.filter((entry) => entry.status === 'ok' || entry.status === 'partial');
      mode = nonFail.length ? 'partial' : 'fail';
      text = nonFail.length ? 'PARTIAL' : 'DOWN';
    } else if (entries.some((entry) => entry.status === 'partial')) {
      mode = 'partial';
      text = 'PARTIAL';
    }
    pill.classList.remove('ok', 'partial', 'fail', 'loading');
    pill.classList.add(mode);
    if (labelEl) labelEl.textContent = text;
    pill.title = entries.map((entry) => entry.key.toUpperCase() + ' · ' + entry.status.toUpperCase() + (entry.detail ? ' · ' + entry.detail : '')).join(' | ');
  }

  // ── Correlation windows ──
  const CORR_WINDOWS = {
    '24h': { count: 24, bucketMs: 3600000,  interval: '1h', isHourly: true,  label: '24H rolling · hourly buckets · social = news volume z-score' },
    '7d':  { count: 7,  bucketMs: 86400000, interval: '1d', isHourly: false, label: '7D rolling · daily buckets · social = Fear & Greed' },
    '14d': { count: 14, bucketMs: 86400000, interval: '1d', isHourly: false, label: '14D rolling · daily buckets · social = Fear & Greed' },
    '30d': { count: 30, bucketMs: 86400000, interval: '1d', isHourly: false, label: '30D rolling · daily buckets · social = Fear & Greed' }
  };

  // ── Panel methodology text ──
  const PANEL_INFO = {
    'PRICE CHART': {
      title: 'PRICE CHART',
      body: '<strong>Source:</strong> Binance public <code>/v3/klines</code> endpoint (no key required). ' +
            'OHLCV bars across 15m → 1W intervals, last 300 candles. Volume histogram colored by candle direction ' +
            '(buys vs sells). Below the chart: <strong>RSI(14)</strong> momentum (>70 overbought, &lt;30 oversold), ' +
            '<strong>MA50/MA200</strong> simple moving averages on close, and <strong>Volatility</strong> as ' +
            '20-period standard deviation of close / mean.',
      sources: 'Binance public API'
    },
    'FEAR & GREED': {
      title: 'FEAR & GREED INDEX',
      body: '<strong>Source:</strong> alternative.me daily composite index combining volatility, volume, social media, ' +
            'dominance and trends. <br><br>Scale: <code>0–24</code> Extreme Fear · <code>25–49</code> Fear · ' +
            '<code>50–74</code> Greed · <code>75–100</code> Extreme Greed. 14-day history shown as bar strip below the gauge.',
      sources: 'alternative.me/fng'
    },
    'NEWS TEMPERATURE': {
      title: 'NEWS TEMPERATURE',
      body: 'Sentiment score computed client-side with a bilingual lexicon (50+ EN + 40+ KR terms per polarity). ' +
            'For each article, we count positive vs negative hits in the title + description.<br><br>' +
            '<strong>Score</strong> = (pos − neg) / (pos + neg) averaged across articles in the region.<br>' +
            '<strong>Temperature °</strong> = <code>50 + score × 45</code>, clamped to 0–100.<br><br>' +
            '<strong>GAP</strong> = KR − US temperature. Large positive gap = KR media more bullish than US.',
      sources: 'Client-side lexicon · no external API'
    },
    'SNS × NEWS × PRICE CORRELATION': {
      title: 'SNS × NEWS × PRICE CORRELATION',
      body: '<strong>Pearson correlation</strong> computed over time-bucketed series.<br><br>' +
            '<strong>News</strong> = average article sentiment per bucket.<br>' +
            '<strong>Social</strong> = Fear & Greed (daily windows) or news-volume z-score (24H window).<br>' +
            '<strong>BTC</strong> = Binance close per bucket.<br><br>' +
            '<strong>Lead/Lag</strong> shifts news vs price by ±3 buckets and reports the lag with highest |r|. ' +
            'Windows: <code>24H</code> / <code>7D</code> / <code>14D</code> / <code>30D</code>.',
      sources: 'Binance · alternative.me · news RSS'
    },
    'KEYWORD HEATMAP': {
      title: 'KEYWORD HEATMAP',
      body: 'Entity-based keyword frequency across the 90 most recent articles. A curated list of ' +
            'coins, people, events and KR-language tickers is matched (word-boundary for EN, substring for KR). <br><br>' +
            '<strong>Chip size</strong> scales with frequency (11–22px).<br>' +
            '<strong>Color</strong> is the aggregated sentiment of articles containing the keyword.<br><br>' +
            'Click any keyword to open a fixed-position popup with the exact matching articles, colored by individual sentiment.',
      sources: 'Derived from NEWS FEED'
    },
    'NEWS FEED': {
      title: 'NEWS FEED',
      body: '<strong>Sources:</strong> RSS aggregators via rss2json (with allorigins.win fallback for blocked feeds). ' +
            'US: CoinDesk · Cointelegraph · Decrypt · Bitcoinist · CryptoSlate · NewsBTC. ' +
            'KR: 토큰포스트 · 블록미디어.<br><br>' +
            'Each item scored with the bilingual lexicon. ' +
            'Left-border & background tint = article sentiment (green/red/neutral). ' +
            'Times displayed in your local timezone (<code>' + TZ_ABBR + '</code>).',
      sources: 'rss2json · allorigins · cached fallback'
    },
    'MACRO REGIME': {
      title: 'MACRO REGIME',
      body: 'Macro-only news tape built from public Google News RSS queries around the Fed, CPI, yields, dollar, payrolls, GDP and liquidity. ' +
            '<strong>Regime score</strong> is a theme-specific lexicon score, not crypto headline sentiment. Positive = easing / risk-on. Negative = hawkish / inflationary / tighter liquidity. ' +
            'The asset-impact rows apply different macro betas to BTC, ETH, SOL and XRP before feeding the forecast engine.',
      sources: 'Google News RSS queries · local snapshot fallback'
    },
    'GEOPOLITICAL STRESS': {
      title: 'GEOPOLITICAL STRESS',
      body: 'Geopolitics-only news tape built from public Google News RSS queries around war, sanctions, oil, shipping chokepoints, tariffs and ceasefires. ' +
            '<strong>Stress score</strong> is direction-aware: escalation is negative, de-escalation is positive. ' +
            'The asset-impact rows show how much external shock pressure is currently applied to the major crypto forecast board.',
      sources: 'Google News RSS queries · local snapshot fallback'
    },
    'LIVE MACRO MONITOR': {
      title: 'LIVE MACRO MONITOR',
      body: 'Small live desk monitor for macro / world-news channels. Buttons swap between live streams and start in <strong>muted autoplay</strong> mode to comply with browser autoplay policy. ' +
            'Use it as a rolling tape for regime headlines, not as a replacement for the structured forecast engine.',
      sources: 'Official YouTube live channel embeds'
    },
    'FORECAST ENGINE': {
      title: 'FORECAST ENGINE',
      body: '<strong>Composite score</strong> = 0.32 × <strong>Technical</strong> + 0.22 × <strong>Asset Narrative</strong> + 0.14 × <strong>Attention</strong> + 0.14 × <strong>Macro Regime</strong> + 0.10 × <strong>Geopolitical Stress</strong> + 0.08 × <strong>Flow</strong><br><br>' +
            '<strong>Technical</strong> = 24h / 7d momentum + RSI posture.<br>' +
            '<strong>Asset Narrative</strong> = asset-tagged news + SNS tone, blended with Fear &amp; Greed.<br>' +
            '<strong>Attention</strong> = asset-specific mention load, velocity and source breadth.<br>' +
            '<strong>Macro / Geo</strong> use separate theme scorers and asset-specific betas.<br><br>' +
            'Mapped to probability via <code>σ(3 × composite)</code>. Signal: BULL > 58%, BEAR &lt; 42%, else NEUT. ' +
            '<strong>Analytical signal only — not financial advice.</strong>',
      sources: 'CoinGecko · Binance · news + X + macro/geo composite'
    },
    'SNS PULSE · X': {
      title: 'SNS PULSE · X',
      body: '<strong>Source:</strong> curated list of 12 X accounts selected for forecast credibility and on-chain / macro signal quality. ' +
            'Each account\'s recent posts are fetched via nitter RSS (multi-instance fallback). When curated coverage drops too low, the panel broadens into a transparent hot-account backfill mode so the live tape does not go dark.<br><br>' +
            '<strong>Per-account temperature</strong>: bilingual sentiment lexicon applied to post text.<br>' +
            '<strong>Aggregate</strong>: weighted average using per-account credibility weights (0.65–0.95).<br>' +
            '<strong>Trending keywords</strong>: entity frequency extracted from all fetched posts.<br><br>' +
            '<em>Note:</em> nitter instances are volunteer-run and frequently rate-limited. If both curated and hot backfill pools fail, the panel falls back to tracked-account offline mode.',
      sources: 'nitter.net + mirrors'
    },
    'TRACKED SOURCES': {
      title: 'TRACKED SOURCES',
      body: 'Curated credibility-weighted source list. On-chain / analyst accounts listed for reference — their published output is watched via the SNS PULSE panel. ' +
            'Media feeds are pulled every 2 minutes for sentiment scoring. KR media frequently leads or lags US coverage by 2–12 hours on major news.',
      sources: ''
    }
  };

  // ── Formatters ──
  const fmt = {
    usd: function (v) {
      if (v == null || isNaN(v)) return '—';
      if (v >= 1000) return '$' + Math.round(v).toLocaleString();
      if (v >= 1) return '$' + v.toFixed(2);
      return '$' + v.toFixed(4);
    },
    pct: function (v) {
      if (v == null || isNaN(v)) return '—';
      return (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
    },
    bigUsd: function (v) {
      if (v == null || isNaN(v)) return '—';
      if (v >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
      if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
      if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
      return '$' + Math.round(v).toLocaleString();
    }
  };

  function colSentiment(v) {
    if (v > 0.15) return '#00d9a3';
    if (v < -0.15) return '#ff4d6d';
    return '#e4e7f0';
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function clamp(v, min, max) {
    const lo = min == null ? -1 : min;
    const hi = max == null ? 1 : max;
    return Math.max(lo, Math.min(hi, v));
  }

  function countAssetMentions(text, aliases) {
    const src = String(text || '').toLowerCase();
    return (aliases || []).reduce(function (sum, alias) {
      const escaped = alias.toLowerCase().replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const isAscii = /^[\x00-\x7f\s]+$/.test(alias);
      const re = isAscii ? new RegExp('\\b' + escaped + '\\b', 'g') : new RegExp(escaped, 'g');
      const found = src.match(re);
      return sum + (found ? found.length : 0);
    }, 0);
  }

  function filterByAsset(items, assetId, mapFn) {
    const rule = ASSET_RULES[assetId];
    if (!rule) return [];
    return (items || []).filter(function (item) {
      const text = mapFn ? mapFn(item) : ((item.title || '') + ' ' + (item.description || ''));
      return countAssetMentions(text, rule.aliases) > 0;
    });
  }

  function computeAttention(assetNews, assetPosts, bias) {
    const newsItems = assetNews || [];
    const postItems = assetPosts || [];
    const total = newsItems.length + postItems.length;
    if (!total) return 0;
    const sources = new Set(newsItems.map((it) => it.source).concat(postItems.map((it) => it.handle)));
    const windowMs = (state.newsWindowH || 24) * 3600000 || 24 * 3600000;
    const halfMs = Math.max(windowMs / 2, 3 * 3600000);
    const now = Date.now();
    const current = newsItems.filter((it) => now - new Date(it.pubDate).getTime() <= halfMs).length +
      postItems.filter((it) => now - new Date(it.pubDate).getTime() <= halfMs).length;
    const previous = newsItems.filter((it) => {
      const age = now - new Date(it.pubDate).getTime();
      return age > halfMs && age <= halfMs * 2;
    }).length + postItems.filter((it) => {
      const age = now - new Date(it.pubDate).getTime();
      return age > halfMs && age <= halfMs * 2;
    }).length;
    const velocity = previous ? (current - previous) / previous : current > 0 ? 1 : 0;
    const density = clamp((total - 4) / 10);
    const breadth = clamp((sources.size / Math.max(total, 1) - 0.35) * 1.4);
    return clamp(density * 0.50 + velocity * 0.35 + breadth * 0.15 + ((bias || 0.7) - 0.7) * 0.35);
  }

  function aggregateTheme(items, theme, invertTemp) {
    if (!items || !items.length) {
      return { score: 0, temp: 50, articles: 0, pos: 0, neg: 0, drivers: [] };
    }
    let scoreSum = 0;
    let scored = 0;
    let pos = 0;
    let neg = 0;
    items.forEach(function (it) {
      const result = Sentiment.scoreThemeText((it.title || '') + ' ' + (it.description || ''), theme);
      it._themeScore = result.score;
      if (result.total > 0) {
        scoreSum += result.score;
        scored++;
      }
      pos += result.pos;
      neg += result.neg;
    });
    const score = scored ? scoreSum / scored : 0;
    const tempBase = Math.round(50 + score * 45);
    const temp = invertTemp ? 100 - tempBase : tempBase;
    return {
      score: score,
      temp: clamp(temp, 0, 100),
      articles: items.length,
      pos: pos,
      neg: neg,
      drivers: Sentiment.extractThemeDrivers(items, theme, 6)
    };
  }

  function themeClass(score) {
    return score > 0.12 ? 'pos' : score < -0.12 ? 'neg' : 'neu';
  }

  function focusAsset(assetId, syncChart) {
    if (!ASSET_RULES[assetId]) return;
    state.focusAsset = assetId;
    renderForecast();
    renderRegimePanels();
    if (syncChart) {
      const symbol = ASSET_RULES[assetId].symbol;
      if (symbol && state.symbol !== symbol) {
        state.symbol = symbol;
        const select = document.getElementById('chart-symbol');
        if (select) select.value = symbol;
        loadChart();
      }
    }
  }

  function relTime(d) {
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return 'now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
    return Math.floor(diff / 86400000) + 'd';
  }

  // ── Clock (user's local TZ + UTC) ──
  function updateClock() {
    const now = new Date();
    const local = fmtLocalTime.format(now);
    const utc = fmtUtcTime.format(now);
    document.getElementById('clock-kst').innerHTML = local + ' <span class="tz-badge">' + TZ_ABBR + '</span>';
    document.getElementById('clock-utc').innerHTML = utc + ' <span class="tz-badge">UTC</span>';
  }

  // ── Global / tickers ──
  function renderGlobal() {
    if (!state.global || !state.global.data) return;
    const d = state.global.data;
    document.getElementById('global-mcap').textContent = fmt.bigUsd(d.total_market_cap && d.total_market_cap.usd);
    document.getElementById('global-vol').textContent = fmt.bigUsd(d.total_volume && d.total_volume.usd);
    if (d.market_cap_percentage && d.market_cap_percentage.btc != null) {
      document.getElementById('btc-dominance').textContent = d.market_cap_percentage.btc.toFixed(1) + '%';
    }
  }

  function renderTickers() {
    const ids = ['bitcoin', 'ethereum', 'solana', 'ripple', 'tether'];
    const row = document.getElementById('ticker-row');
    if (!state.markets.length) return;
    row.innerHTML = '';
    ids.forEach(function (id) {
      const m = state.markets.find((x) => x.id === id);
      if (!m) return;
      const up = (m.price_change_percentage_24h || 0) >= 0;
      const card = document.createElement('div');
      card.className = 'ticker-card' + (up ? '' : ' down');
      card.innerHTML =
        '<div>' +
          '<div class="ticker-sym">' + escapeHtml(m.symbol.toUpperCase()) + '</div>' +
          '<div class="ticker-name">' + escapeHtml(m.name) + '</div>' +
        '</div>' +
        '<div style="text-align:right;display:flex;flex-direction:column;gap:2px">' +
          '<div class="ticker-sym">24H</div>' +
          '<div class="ticker-change ' + (up ? 'up' : 'down') + '">' + fmt.pct(m.price_change_percentage_24h) + '</div>' +
        '</div>' +
        '<div class="ticker-price">' + fmt.usd(m.current_price) + '</div>' +
        '<div class="ticker-mcap">' + fmt.bigUsd(m.market_cap) + '</div>' +
        '<div class="ticker-spark"></div>';
      row.appendChild(card);
      const spark = card.querySelector('.ticker-spark');
      const prices = (m.sparkline_in_7d && m.sparkline_in_7d.price) || [];
      if (prices.length) Charts.renderSparkline(spark, prices, up);
    });
  }

  // ── Indicators ──
  function sma(arr, n) {
    if (arr.length < n) return null;
    let s = 0;
    for (let i = arr.length - n; i < arr.length; i++) s += arr[i];
    return s / n;
  }
  function rsi(arr, n) {
    n = n || 14;
    if (arr.length < n + 1) return null;
    let gains = 0, losses = 0;
    for (let i = arr.length - n; i < arr.length; i++) {
      const diff = arr[i] - arr[i - 1];
      if (diff >= 0) gains += diff;
      else losses -= diff;
    }
    if (losses === 0) return 100;
    const rs = gains / losses;
    return 100 - 100 / (1 + rs);
  }
  function stdevPct(closes, n) {
    n = n || 20;
    if (closes.length < n) return null;
    const slice = closes.slice(-n);
    const mean = slice.reduce((a, b) => a + b, 0) / n;
    const varr = slice.reduce((a, b) => a + (b - mean) * (b - mean), 0) / n;
    return Math.sqrt(varr) / mean;
  }

  function updateIndicators() {
    const closes = state.klines.map((k) => k.close);
    if (!closes.length) return;
    const last = closes[closes.length - 1];
    const r = rsi(closes, 14);
    const m50 = sma(closes, 50);
    const m200 = sma(closes, 200);
    const vol = state.klines.slice(-24).reduce((a, k) => a + k.volume * k.close, 0);
    const volat = stdevPct(closes, 20);

    const el = (id) => document.getElementById(id);
    const rsiEl = el('rsi-val');
    rsiEl.textContent = r != null ? r.toFixed(1) : '—';
    rsiEl.style.color = r == null ? '#e4e7f0' : r > 70 ? '#ff4d6d' : r < 30 ? '#00d9a3' : '#e4e7f0';

    const m50El = el('ma50-val');
    m50El.textContent = m50 != null ? fmt.usd(m50) : '—';
    m50El.style.color = m50 == null ? '#e4e7f0' : last > m50 ? '#00d9a3' : '#ff4d6d';

    const m200El = el('ma200-val');
    m200El.textContent = m200 != null ? fmt.usd(m200) : '—';
    m200El.style.color = m200 == null ? '#e4e7f0' : last > m200 ? '#00d9a3' : '#ff4d6d';

    el('vol-24h').textContent = fmt.bigUsd(vol);
    el('volatility-val').textContent = volat != null ? (volat * 100).toFixed(2) + '%' : '—';
  }

  // ── Fear & Greed ──
  function renderFng() {
    if (!state.fng.length) return;
    const latest = state.fng[0];
    const svg = document.getElementById('fng-gauge');
    Charts.renderFngGauge(svg, latest.value);
    document.getElementById('fng-value').textContent = latest.value;
    const latestDate = latest.ts ? new Date(latest.ts * 1000) : new Date();
    document.getElementById('fng-label').textContent =
      (latest.classification || '').toUpperCase() + ' · ' + fmtMonthDay(latestDate);

    const hist = document.getElementById('fng-history');
    hist.innerHTML = '';
    const pick = state.fng.slice(0, 14).reverse();
    pick.forEach(function (f) {
      const color = f.value > 75 ? '#00d9a3' : f.value > 50 ? '#4cc9f0' : f.value > 25 ? '#ffb547' : '#ff4d6d';
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.title = f.value + ' · ' + f.classification;
      bar.innerHTML = '<div class="fill" style="height:' + f.value + '%;background:' + color + ';"></div>';
      hist.appendChild(bar);
    });
  }

  // ── News temperature ──
  function renderTemperature() {
    const pool = windowedNews();
    const us = pool.filter((n) => n.region === 'us');
    const kr = pool.filter((n) => n.region === 'kr');
    const usAgg = Sentiment.aggregate(us);
    const krAgg = Sentiment.aggregate(kr);
    state.usAgg = usAgg;
    state.krAgg = krAgg;

    function set(pre, agg) {
      document.getElementById(pre + '-temp').textContent = agg.temp + '°';
      document.getElementById(pre + '-temp-fill').style.width = agg.temp + '%';
      document.getElementById(pre + '-temp-meta').textContent =
        agg.pos + ' bullish · ' + agg.neg + ' bearish · ' + ((agg.items && agg.items.length) || 0) + ' articles';
    }
    set('us', usAgg);
    set('kr', krAgg);

    const gap = krAgg.temp - usAgg.temp;
    const gapEl = document.getElementById('temp-gap');
    gapEl.textContent = (gap > 0 ? '+' : '') + gap + '°';
    gapEl.style.color = gap > 8 ? '#00d9a3' : gap < -8 ? '#ff4d6d' : '#ffb547';

    setSub('.temp-panel .panel-sub',
      windowLabel() + ' · ' + (us.length + kr.length) + ' articles' + cachedSuffix(pool) + ' · ' + stampNow());
  }

  // ── News feed (2 columns, local TZ, windowed) ──
  function renderNews() {
    const pool = windowedNews();
    const us = pool.filter((n) => n.region === 'us').slice(0, 40);
    const kr = pool.filter((n) => n.region === 'kr').slice(0, 40);
    renderNewsColumn('news-list-us', us);
    renderNewsColumn('news-list-kr', kr);
    setNewsStats('us-col-stats', us);
    setNewsStats('kr-col-stats', kr);
    setSub('.news-panel .panel-sub',
      'U.S. × KR · ' + windowLabel() + cachedSuffix(pool) + ' · times in ' + TZ_ABBR + ' · ' + stampNow());
  }

  function setNewsStats(id, items) {
    let p = 0, n = 0;
    items.forEach((it) => {
      const s = it._sentiment || 0;
      if (s > 0.1) p++;
      else if (s < -0.1) n++;
    });
    document.getElementById(id).innerHTML =
      items.length + ' · <span class="pos">' + p + '↑</span> <span class="neg">' + n + '↓</span>';
  }

  function renderNewsColumn(id, items) {
    const list = document.getElementById(id);
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<div style="padding:18px;color:#7c8497;font-family:var(--mono);font-size:10px;text-align:center;letter-spacing:0.08em">NO FEED DATA</div>';
      return;
    }
    items.forEach(function (it) {
      const s = it._sentiment || 0;
      const sClass = s > 0.1 ? 'pos' : s < -0.1 ? 'neg' : 'neu';
      const date = new Date(it.pubDate);
      const el = document.createElement('div');
      el.className = 'news-item ' + sClass;
      el.innerHTML =
        '<div class="n-content">' +
          '<div class="n-title">' + escapeHtml(it.title) + '</div>' +
          '<div class="n-meta">' +
            '<span class="n-source">' + escapeHtml(it.source) + '</span>' +
            '<span>' + fmtLocalHM.format(date) + ' <span class="tz-badge">' + TZ_ABBR + '</span></span>' +
            '<span>' + relTime(date) + '</span>' +
          '</div>' +
        '</div>';
      el.addEventListener('click', function () { if (it.link) window.open(it.link, '_blank', 'noopener'); });
      list.appendChild(el);
    });
  }

  // ── Keyword heatmap + click popup ──
  function renderKeywords() {
    const items = windowedNews().slice(0, 200);
    const kws = Sentiment.extractKeywords(items, 42);
    setSub('#kw-sub', windowLabel() + ' · ' + items.length + ' articles' + cachedSuffix(items) + ' · ' + stampNow());
    const cloud = document.getElementById('keywords-cloud');
    cloud.innerHTML = '';
    state.kwMap.clear();
    if (!kws.length) {
      cloud.innerHTML = '<div style="color:#7c8497;font-family:var(--mono);font-size:11px;padding:20px">NO KEYWORD DATA</div>';
      return;
    }
    const totalHits = kws.reduce((sum, keyword) => sum + keyword.count, 0);
    const posTerms = kws.filter((keyword) => keyword.sentiment > 0).length;
    const negTerms = kws.filter((keyword) => keyword.sentiment < 0).length;
    const lead = kws[0];

    const overview = document.createElement('div');
    overview.className = 'kw-overview';
    overview.innerHTML =
      '<div class="kw-kpi">' +
        '<span class="k">LEAD TERM</span>' +
        '<span class="v lead">' + escapeHtml(lead.word) + '</span>' +
        '<span class="m">' + lead.count + ' hits</span>' +
      '</div>' +
      '<div class="kw-kpi">' +
        '<span class="k">MENTION LOAD</span>' +
        '<span class="v">' + totalHits + '</span>' +
        '<span class="m">across ' + kws.length + ' tracked terms</span>' +
      '</div>' +
      '<div class="kw-kpi">' +
        '<span class="k">SENTIMENT SPLIT</span>' +
        '<span class="v">' + posTerms + '↑ / ' + negTerms + '↓</span>' +
        '<span class="m">term-level breadth</span>' +
      '</div>';
    cloud.appendChild(overview);

    const spotlightGrid = document.createElement('div');
    spotlightGrid.className = 'kw-spotlight-grid';
    kws.slice(0, 4).forEach(function (keyword, index) {
      spotlightGrid.appendChild(buildKeywordNode(keyword, items, 'spotlight', index === 0));
    });
    cloud.appendChild(spotlightGrid);

    const denseGrid = document.createElement('div');
    denseGrid.className = 'kw-dense-grid';
    kws.slice(4).forEach(function (keyword) {
      denseGrid.appendChild(buildKeywordNode(keyword, items, 'compact', false));
    });
    cloud.appendChild(denseGrid);
  }

  function buildKeywordNode(keyword, items, variant, emphasize) {
    const cls = keyword.sentiment > 0 ? 'pos' : keyword.sentiment < 0 ? 'neg' : 'neu';
    const matches = findArticlesByKeyword(items, keyword.word);
    state.kwMap.set(keyword.word, matches);
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'kw kw-' + variant + ' ' + cls + (emphasize ? ' is-lead' : '');
    node.dataset.kw = keyword.word;
    if (variant === 'spotlight') {
      node.innerHTML =
        '<span class="kw-main">' +
          '<span class="kw-word">' + escapeHtml(keyword.word) + '</span>' +
          '<span class="kw-meta">' + keyword.count + ' hits</span>' +
        '</span>' +
        '<span class="kw-count">' + keyword.count + '</span>';
    } else {
      node.innerHTML =
        '<span class="kw-word">' + escapeHtml(keyword.word) + '</span>' +
        '<span class="count">' + keyword.count + '</span>';
    }
    node.addEventListener('click', function (e) {
      e.stopPropagation();
      showKwTooltip(e, keyword.word, matches);
    });
    return node;
  }

  function findArticlesByKeyword(items, kw) {
    const isAscii = /^[\x00-\x7f\s]+$/.test(kw);
    const lower = kw.toLowerCase();
    return items.filter(function (it) {
      const text = (it.title || '') + ' ' + (it.description || '');
      if (isAscii) {
        return new RegExp('\\b' + lower.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\b', 'i').test(text);
      }
      return text.indexOf(kw) !== -1;
    }).slice(0, 12);
  }

  // ── Keyword popup (click to open, stays until closed) ──
  let kwTooltipEl = null;
  function initKwTooltip() {
    kwTooltipEl = document.createElement('div');
    kwTooltipEl.className = 'kw-tooltip';
    kwTooltipEl.innerHTML = '';
    document.body.appendChild(kwTooltipEl);
    // Click outside closes the popup
    document.addEventListener('click', function (e) {
      if (!kwTooltipEl.classList.contains('visible')) return;
      if (kwTooltipEl.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.kw')) return;
      hideKwTooltip();
    });
    // ESC closes
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideKwTooltip();
    });
  }

  function showKwTooltip(evt, kw, items) {
    if (!kwTooltipEl) return;
    let p = 0, n = 0;
    items.forEach((it) => { const s = it._sentiment || 0; if (s > 0.1) p++; else if (s < -0.1) n++; });
    let html = '<div class="kw-tt-head">' +
                 '<span class="kw-tt-word">' + escapeHtml(kw) + '</span>' +
                 '<span class="kw-tt-stats"><span class="s-pos">' + p + ' ↑</span><span class="s-neg">' + n + ' ↓</span><span>' + items.length + ' total</span></span>' +
                 '<button class="kw-tt-close" aria-label="close">×</button>' +
               '</div>';
    if (!items.length) {
      html += '<div class="kw-tt-empty">NO MATCHING ARTICLES</div>';
    } else {
      html += '<div class="kw-tt-list">';
      items.forEach(function (it) {
        const s = it._sentiment || 0;
        const cls = s > 0.1 ? 'pos' : s < -0.1 ? 'neg' : 'neu';
        const flag = it.region === 'kr'
          ? '<span class="flag flag-kr">KR</span>'
          : '<span class="flag flag-us">US</span>';
        const date = new Date(it.pubDate);
        html += '<div class="kw-tt-item ' + cls + '">' +
                  '<div class="tt-dot"></div>' +
                  '<div>' +
                    '<div class="tt-title">' + escapeHtml(it.title) + '</div>' +
                    '<div class="tt-meta"><span>' + escapeHtml(it.source) + '</span><span>' + fmtLocalHM.format(date) + '</span></div>' +
                  '</div>' +
                  flag +
                '</div>';
      });
      html += '</div>';
    }
    kwTooltipEl.innerHTML = html;
    kwTooltipEl.classList.add('visible');
    positionKwTooltipFixed(evt);
    // Close button
    const closeBtn = kwTooltipEl.querySelector('.kw-tt-close');
    if (closeBtn) closeBtn.addEventListener('click', function (e) { e.stopPropagation(); hideKwTooltip(); });
    // Wire click-through on items
    kwTooltipEl.querySelectorAll('.kw-tt-item').forEach(function (el, idx) {
      el.addEventListener('click', function () {
        if (items[idx] && items[idx].link) window.open(items[idx].link, '_blank', 'noopener');
      });
    });
  }
  function positionKwTooltipFixed(evt) {
    if (!kwTooltipEl) return;
    // Temporarily show to measure
    kwTooltipEl.style.left = '-9999px';
    kwTooltipEl.style.top = '-9999px';
    const rect = kwTooltipEl.getBoundingClientRect();
    const pad = 14;
    const srcX = evt.clientX != null ? evt.clientX : (window.innerWidth / 2);
    const srcY = evt.clientY != null ? evt.clientY : (window.innerHeight / 2);
    let x = srcX + pad;
    let y = srcY + pad;
    if (x + rect.width > window.innerWidth - 10) x = srcX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = window.innerHeight - rect.height - 10;
    if (x < 10) x = 10;
    if (y < 10) y = 10;
    kwTooltipEl.style.left = x + 'px';
    kwTooltipEl.style.top = y + 'px';
  }
  function hideKwTooltip() {
    if (kwTooltipEl) kwTooltipEl.classList.remove('visible');
  }

  // ── Panel info tooltip ──
  let infoTooltipEl = null;
  function initInfoTooltip() {
    infoTooltipEl = document.createElement('div');
    infoTooltipEl.className = 'info-tooltip';
    document.body.appendChild(infoTooltipEl);
  }

  function injectPanelInfoButtons() {
    const labels = document.querySelectorAll('.panel-head .panel-label');
    labels.forEach(function (label) {
      const key = label.textContent.trim();
      if (!PANEL_INFO[key]) return;
      if (label.dataset.infoBound === '1') return;
      label.dataset.infoBound = '1';
      label.style.cursor = 'help';
      // Bind on the label itself — hovering the panel title shows the tooltip
      label.addEventListener('mouseenter', function (e) { showInfoTooltip(e, key); });
      label.addEventListener('mouseleave', hideInfoTooltip);
      label.addEventListener('mousemove', positionInfoTooltip);
      // Add a visible 'i' affordance next to the label if not already present
      const next = label.nextElementSibling;
      if (!(next && next.classList && next.classList.contains('info-btn'))) {
        const btn = document.createElement('button');
        btn.className = 'info-btn';
        btn.textContent = 'i';
        btn.dataset.infoKey = key;
        btn.setAttribute('aria-label', 'methodology');
        btn.addEventListener('mouseenter', function (e) { showInfoTooltip(e, key); });
        btn.addEventListener('mouseleave', hideInfoTooltip);
        btn.addEventListener('mousemove', positionInfoTooltip);
        label.after(btn);
      }
    });
    // Also bind on the Fear & Greed gauge area for discoverability
    const fngPanel = document.querySelector('.fng-panel');
    if (fngPanel && fngPanel.dataset.fngBound !== '1') {
      fngPanel.dataset.fngBound = '1';
      const zone = fngPanel.querySelector('.fng-wrap');
      if (zone) {
        zone.style.cursor = 'help';
        zone.addEventListener('mouseenter', function (e) { showInfoTooltip(e, 'FEAR & GREED'); });
        zone.addEventListener('mouseleave', hideInfoTooltip);
        zone.addEventListener('mousemove', positionInfoTooltip);
      }
    }
  }

  function showInfoTooltip(evt, key) {
    if (!infoTooltipEl) return;
    const info = PANEL_INFO[key];
    if (!info) return;
    let html = '<div class="title">' + escapeHtml(info.title) + '</div>' +
               '<div class="body">' + info.body + '</div>';
    if (info.sources) html += '<div class="sources">' + escapeHtml(info.sources) + '</div>';
    infoTooltipEl.innerHTML = html;
    infoTooltipEl.classList.add('visible');
    positionInfoTooltip(evt);
  }
  function positionInfoTooltip(evt) {
    if (!infoTooltipEl || !infoTooltipEl.classList.contains('visible')) return;
    const pad = 14;
    const rect = infoTooltipEl.getBoundingClientRect();
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    if (x < 10) x = 10;
    if (y < 10) y = 10;
    infoTooltipEl.style.left = x + 'px';
    infoTooltipEl.style.top = y + 'px';
  }
  function hideInfoTooltip() {
    if (infoTooltipEl) infoTooltipEl.classList.remove('visible');
  }

  function buildThemeNewsItem(item, fallbackClass) {
    const cls = themeClass(item._themeScore != null ? item._themeScore : (fallbackClass || 0));
    const date = new Date(item.pubDate);
    return '<div class="theme-item ' + cls + '">' +
      '<div class="theme-title">' + escapeHtml(item.title) + '</div>' +
      '<div class="theme-meta">' +
        '<span class="theme-source">' + escapeHtml(item.source) + '</span>' +
        '<span>' + fmtLocalHM.format(date) + ' <span class="tz-badge">' + TZ_ABBR + '</span></span>' +
        '<span>' + relTime(date) + '</span>' +
      '</div>' +
    '</div>';
  }

  function renderThemeNewsList(id, items) {
    const list = document.getElementById(id);
    if (!list) return;
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<div class="theme-empty">NO THEME NEWS</div>';
      return;
    }
    items.slice(0, 6).forEach(function (item) {
      const wrap = document.createElement('div');
      wrap.innerHTML = buildThemeNewsItem(item);
      const el = wrap.firstChild;
      el.addEventListener('click', function () { if (item.link) window.open(item.link, '_blank', 'noopener'); });
      list.appendChild(el);
    });
  }

  function renderDriverLadder(id, drivers) {
    const box = document.getElementById(id);
    if (!box) return;
    box.innerHTML = '';
    if (!drivers || !drivers.length) {
      box.innerHTML = '<div class="theme-empty">NO DRIVER SIGNAL</div>';
      return;
    }
    drivers.forEach(function (driver) {
      const chip = document.createElement('div');
      chip.className = 'driver-chip ' + (driver.sentiment > 0 ? 'pos' : driver.sentiment < 0 ? 'neg' : 'neu');
      chip.innerHTML = '<span class="name">' + escapeHtml(driver.key) + '</span><span class="count">' + driver.count + '</span>';
      box.appendChild(chip);
    });
  }

  function renderImpactList(id, themeScore, betaKey) {
    const list = document.getElementById(id);
    if (!list) return;
    list.innerHTML = '';
    Object.keys(ASSET_RULES).forEach(function (assetId) {
      const rule = ASSET_RULES[assetId];
      const score = clamp(themeScore * (rule[betaKey] || 0));
      const cls = themeClass(score);
      const row = document.createElement('div');
      row.className = 'impact-row ' + cls + (state.focusAsset === assetId ? ' active' : '');
      const width = Math.max(4, Math.round(Math.abs(score) * 50));
      const left = score >= 0 ? 50 : Math.max(0, 50 - width);
      row.innerHTML =
        '<span class="asset">' + escapeHtml(rule.label) + '</span>' +
        '<div class="impact-bar"><div class="fill" style="left:' + left + '%;width:' + width + '%"></div></div>' +
        '<span class="score">' + (score >= 0 ? '+' : '') + score.toFixed(2) + '</span>';
      row.addEventListener('click', function () { focusAsset(assetId, true); });
      list.appendChild(row);
    });
  }

  function renderRegimePanel(kind, data, agg, betaKey) {
    const prefix = kind === 'macro' ? 'macro' : 'geo';
    const score = agg ? agg.score : 0;
    const temp = agg ? agg.temp : 50;
    const articles = data.length;
    const stateLabel = kind === 'macro'
      ? score > 0.12 ? 'RISK-ON' : score < -0.12 ? 'RISK-OFF' : 'NEUTRAL'
      : score > 0.12 ? 'EASING' : score < -0.12 ? 'ELEVATED' : 'STABLE';
    const kpis = document.getElementById(prefix + '-kpis');
    if (kpis) {
      kpis.innerHTML =
        '<div class="regime-kpi ' + (score > 0.12 ? 'good' : score < -0.12 ? 'bad' : 'warn') + '">' +
          '<span class="k">' + (kind === 'macro' ? 'REGIME' : 'STRESS') + '</span>' +
          '<span class="v">' + temp + '</span>' +
          '<span class="m">' + stateLabel + '</span>' +
        '</div>' +
        '<div class="regime-kpi ' + (articles > 10 ? 'good' : articles > 5 ? 'warn' : 'bad') + '">' +
          '<span class="k">ARTICLES</span>' +
          '<span class="v">' + articles + '</span>' +
          '<span class="m">' + cachedSuffix(data) + '</span>' +
        '</div>' +
        '<div class="regime-kpi ' + ((agg && agg.drivers && agg.drivers.length > 2) ? 'good' : 'warn') + '">' +
          '<span class="k">TOP DRIVER</span>' +
          '<span class="v">' + escapeHtml((agg && agg.drivers && agg.drivers[0] ? agg.drivers[0].key : 'none').toUpperCase()) + '</span>' +
          '<span class="m">' + stateLabel + '</span>' +
        '</div>';
    }
    renderDriverLadder(prefix + '-driver-ladder', agg ? agg.drivers : []);
    renderImpactList(prefix + '-impact-list', score, betaKey);
    renderThemeNewsList(prefix + '-news-list', data);
    setSub('#' + prefix + '-sub', (kind === 'macro'
      ? 'rates · dollar · liquidity · '
      : 'oil · war risk · shipping · ') + articles + ' articles' + cachedSuffix(data) + ' · ' + stampNow());
  }

  function renderRegimePanels() {
    renderRegimePanel('macro', state.macroNews || [], state.macroAgg, 'macroBeta');
    renderRegimePanel('geo', state.geoNews || [], state.geoAgg, 'geoBeta');
  }

  function renderLiveMonitor() {
    const frame = document.getElementById('live-monitor-frame');
    const note = document.getElementById('live-monitor-note');
    const config = LIVE_CHANNELS[state.liveChannel] || LIVE_CHANNELS.bloomberg;
    if (frame && frame.src !== config.embed) frame.src = config.embed;
    if (note) note.textContent = config.note + ' · muted autoplay';
    setSub('#live-monitor-sub', 'muted autoplay · ' + config.label + ' · macro / geopolitics desk');
    document.querySelectorAll('#live-channel-switch .live-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.live === state.liveChannel);
    });
  }

  // ── Correlation (windowed) ──
  async function renderCorrelation() {
    const cfg = CORR_WINDOWS[state.corrWindow];
    if (!cfg) return;

    // Cached BTC klines matched to window interval
    if (state._corrCacheKey !== state.corrWindow) {
      try {
        state.corrKlines = await API.getKlines('BTCUSDT', cfg.interval, cfg.count + 50);
        state._corrCacheKey = state.corrWindow;
      } catch (e) {
        console.warn('corr klines failed', e.message);
      }
    }
    const klines = state.corrKlines.length ? state.corrKlines : state.klines;

    const now = Date.now();
    const labels = [];
    const buckets = [];
    for (let i = cfg.count - 1; i >= 0; i--) {
      const start = now - (i + 1) * cfg.bucketMs;
      const end = now - i * cfg.bucketMs;
      const d = new Date(start + cfg.bucketMs / 2);
      labels.push(cfg.isHourly
        ? fmtLocalHM.format(d)
        : fmtMonthDay(d));
      buckets.push({ start, end, news: [], fng: null, price: null });
    }

    state.news.forEach(function (n) {
      const t = new Date(n.pubDate).getTime();
      const b = buckets.find((b) => t >= b.start && t < b.end);
      if (b) b.news.push(n);
    });
    state.fng.forEach(function (f) {
      const t = f.ts * 1000;
      const b = buckets.find((b) => t >= b.start && t < b.end);
      if (b) b.fng = f.value;
    });
    const closeAt = (t) => {
      const sub = klines.filter((k) => k.time * 1000 <= t);
      return sub.length ? sub[sub.length - 1].close : null;
    };
    buckets.forEach((b) => { b.price = closeAt(b.end); });

    const newsArr = buckets.map(function (b) {
      if (!b.news.length) return null;
      const agg = Sentiment.aggregate(b.news);
      return agg.score;
    });

    let socialArr;
    if (cfg.isHourly) {
      // Social proxy = hourly news-volume z-score
      const counts = buckets.map((b) => b.news.length);
      const mean = counts.reduce((a, b) => a + b, 0) / counts.length || 0;
      const varr = counts.reduce((a, b) => a + (b - mean) * (b - mean), 0) / counts.length || 1;
      const sd = Math.sqrt(varr) || 1;
      socialArr = counts.map((c) => Math.max(-1, Math.min(1, (c - mean) / (sd * 2))));
    } else {
      socialArr = buckets.map((b) => (b.fng != null ? (b.fng - 50) / 50 : null));
    }
    const priceArr = buckets.map((b) => b.price);

    const fill = function (arr) {
      let last = 0;
      const out = arr.map((v) => { if (v != null) last = v; return last; });
      const first = arr.find((v) => v != null);
      if (first != null) {
        for (let i = 0; i < out.length; i++) {
          if (arr[i] == null) out[i] = first;
          else break;
        }
      }
      return out;
    };
    const nArr = fill(newsArr);
    const sArr = fill(socialArr);
    const pArr = fill(priceArr);

    Charts.setCorrData(labels, nArr, sArr, pArr);

    // Update sub label
    document.getElementById('corr-sub').textContent = cfg.label;

    const corr = function (a, b) {
      const n = a.length;
      if (!n) return 0;
      const ma = a.reduce((x, y) => x + y, 0) / n;
      const mb = b.reduce((x, y) => x + y, 0) / n;
      let num = 0, da = 0, db = 0;
      for (let i = 0; i < n; i++) {
        num += (a[i] - ma) * (b[i] - mb);
        da += (a[i] - ma) * (a[i] - ma);
        db += (b[i] - mb) * (b[i] - mb);
      }
      const denom = Math.sqrt(da * db);
      return denom ? num / denom : 0;
    };
    const np = corr(nArr, pArr);
    const sp = corr(sArr, pArr);
    const ns = corr(nArr, sArr);

    const fmtCorr = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
    const colCorr = (v) => (v > 0.3 ? '#00d9a3' : v < -0.3 ? '#ff4d6d' : '#ffb547');
    const apply = (id, v) => {
      const el = document.getElementById(id);
      el.textContent = fmtCorr(v);
      el.style.color = colCorr(v);
    };
    apply('corr-news-price', np);
    apply('corr-social-price', sp);
    apply('corr-news-social', ns);

    const leadLag = function (a, b) {
      let best = { lag: 0, c: -2 };
      for (let lag = -3; lag <= 3; lag++) {
        const aa = [], bb = [];
        for (let i = 0; i < a.length; i++) {
          const j = i + lag;
          if (j >= 0 && j < b.length) { aa.push(a[i]); bb.push(b[j]); }
        }
        if (aa.length < 3) continue;
        const c = corr(aa, bb);
        if (Math.abs(c) > Math.abs(best.c)) best = { lag: lag, c: c };
      }
      return best;
    };
    const ll = leadLag(nArr, pArr);
    const llEl = document.getElementById('corr-lead');
    const unit = cfg.isHourly ? 'H' : 'D';
    llEl.textContent = (ll.lag === 0 ? 'SYNC' : (ll.lag > 0 ? 'NEWS LEADS ' : 'PRICE LEADS ') + Math.abs(ll.lag) + unit);
    llEl.style.color = colCorr(Math.abs(ll.c));

    const lowDataEl = document.getElementById('corr-low-data');
    if (lowDataEl) {
      const articleCount = buckets.reduce((sum, bucket) => sum + bucket.news.length, 0);
      if (cfg.isHourly && articleCount < 8) {
        lowDataEl.hidden = false;
        lowDataEl.textContent = 'LOW DATA · ' + articleCount + ' articles in 24H · social proxy may flatten';
      } else {
        lowDataEl.hidden = true;
        lowDataEl.textContent = '';
      }
    }
  }

  // ── Forecast ──
  function sigmoid(x) { return 1 / (1 + Math.exp(-x)); }

  function getFearGreedSignal(assetId) {
    const latest = state.fng[0];
    if (latest == null) return { value: 50, bias: 0, extremity: 0, label: 'NEUTRAL' };
    const rule = ASSET_RULES[assetId] || {};
    const raw = clamp((latest.value - 50) / 50);
    const extremity = Math.max(0, Math.abs(latest.value - 50) - 15) / 35;
    const beta = 0.55 + (rule.macroBeta || 0.6) * 0.35 + (rule.attentionBias || 0.7) * 0.10;
    const contrarian = latest.value >= 75 ? -0.14 * extremity : latest.value <= 25 ? 0.14 * extremity : 0;
    return {
      value: latest.value,
      bias: clamp(raw * beta + contrarian),
      extremity: Math.min(1, extremity),
      label: (latest.classification || 'neutral').toUpperCase()
    };
  }

  function getAssetNarrative(assetId) {
    const rule = ASSET_RULES[assetId];
    const assetNews = filterByAsset(windowedNews(), assetId);
    const assetPosts = filterByAsset((state.xFeed && state.xFeed.posts) || [], assetId, function (post) { return post.text || ''; });
    const newsAgg = Sentiment.aggregate(assetNews);
    const postAgg = Sentiment.aggregate(assetPosts.map(function (post) {
      return { title: post.text || '', description: '' };
    }));
    const fngSignal = getFearGreedSignal(assetId);
    const narrative = clamp(newsAgg.score * 0.58 + postAgg.score * 0.42);
    const attention = computeAttention(assetNews, assetPosts, rule.attentionBias);
    return {
      news: assetNews,
      posts: assetPosts,
      newsAgg: newsAgg,
      postAgg: postAgg,
      narrative: narrative,
      attention: attention,
      fngSignal: fngSignal
    };
  }

  function getForecastConfidence(assetView, macro, geo, fngSignal) {
    const sample = Math.min(1, (assetView.news.length + assetView.posts.length) / 14);
    const breadth = Math.min(1, (new Set(assetView.news.map((it) => it.source).concat(assetView.posts.map((it) => it.handle))).size) / 6);
    const agreement = 1 - Math.min(1, Math.abs(assetView.newsAgg.score - assetView.postAgg.score));
    const regimeCoverage = state.macroNews.length && state.geoNews.length ? 1 : 0.65;
    const calmness = 1 - Math.min(1, (fngSignal && fngSignal.extremity) || 0);
    return Math.round((sample * 0.32 + breadth * 0.20 + agreement * 0.24 + regimeCoverage * 0.16 + calmness * 0.08) * 100);
  }

  function getForecastDriver(components) {
    const ranked = [
      { key: 'macro', value: components.macro, label: 'MACRO' },
      { key: 'geo', value: components.geo, label: 'GEO' },
      { key: 'narrative', value: components.narrative, label: 'NARRATIVE' },
      { key: 'attention', value: components.attention, label: 'ATTENTION' },
      { key: 'fng', value: components.fng, label: 'F&G' },
      { key: 'tech', value: components.tech, label: 'TECH' },
      { key: 'flow', value: components.flow, label: 'FLOW' }
    ].sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); });
    const top = ranked[0];
    return top ? top.label + ' ' + (top.value >= 0 ? 'TAILWIND' : 'HEADWIND') : 'BALANCED';
  }

  function buildForecast(symId, name) {
    const m = state.markets.find((x) => x.id === symId);
    if (!m) return null;
    const rule = ASSET_RULES[symId] || {};
    const assetView = getAssetNarrative(symId);

    const mom24 = (m.price_change_percentage_24h || 0) / 8;
    const mom7 = (m.price_change_percentage_7d_in_currency || m.price_change_percentage_7d || 0) / 15;
    let tech = mom24 * 0.5 + mom7 * 0.5;
    if (symId === 'bitcoin' && state.klines.length) {
      const r = rsi(state.klines.map((k) => k.close), 14);
      if (r != null) tech += (r - 50) / 80;
    }
    tech = clamp(tech);

    const trendingHit = state.trending && state.trending.coins &&
      state.trending.coins.some((c) => c.item && c.item.id === symId);
    const trendingScore = trendingHit ? 0.6 : 0;
    const volFlow = m.total_volume && m.market_cap
      ? clamp((m.total_volume / m.market_cap) * 8 - 0.6)
      : 0;
    const flow = clamp(trendingScore * 0.5 + volFlow * 0.5);
    const macro = clamp((state.macroAgg ? state.macroAgg.score : 0) * (rule.macroBeta || 0));
    const geo = clamp((state.geoAgg ? state.geoAgg.score : 0) * (rule.geoBeta || 0));
    const attention = assetView.attention;
    const narrative = assetView.narrative;
    const fng = assetView.fngSignal.bias;

    const composite = tech * 0.30 + narrative * 0.20 + attention * 0.13 + macro * 0.14 + geo * 0.10 + flow * 0.07 + fng * 0.06;
    const prob = sigmoid(composite * 3);
    const signal = prob > 0.58 ? 'BULL' : prob < 0.42 ? 'BEAR' : 'NEUT';
    const confidence = getForecastConfidence(assetView, macro, geo, assetView.fngSignal);
    const driver = getForecastDriver({ tech: tech, narrative: narrative, attention: attention, macro: macro, geo: geo, fng: fng, flow: flow });

    return { id: symId, name: name, price: m.current_price, change: m.price_change_percentage_24h,
             tech, narrative, attention, macro, geo, flow, fng, fngValue: assetView.fngSignal.value,
             fngLabel: assetView.fngSignal.label, composite, prob, signal, confidence, driver };
  }

  function renderForecast() {
    const targets = [
      { id: 'bitcoin', name: 'BTC' },
      { id: 'ethereum', name: 'ETH' },
      { id: 'solana', name: 'SOL' },
      { id: 'ripple', name: 'XRP' }
    ];
    const grid = document.getElementById('forecast-grid');
    grid.innerHTML = '';
    targets.forEach(function (t) {
      const f = buildForecast(t.id, t.name);
      if (!f) return;
      const cls = f.signal === 'BULL' ? 'bull' : f.signal === 'BEAR' ? 'bear' : 'neut';
      const shownProb = f.signal === 'BULL' ? f.prob
        : f.signal === 'BEAR' ? 1 - f.prob
        : Math.max(f.prob, 1 - f.prob);
      const pctProb = Math.round(shownProb * 100);
      const card = document.createElement('div');
      card.className = 'f-card ' + cls + (state.focusAsset === t.id ? ' active' : '');
      card.innerHTML =
        '<div class="f-head">' +
          '<div>' +
            '<div class="f-sym">' + escapeHtml(t.name) + '</div>' +
            '<div class="f-price">' + fmt.usd(f.price) + '</div>' +
          '</div>' +
          '<div class="f-signal ' + cls + '">' + f.signal + ' ' + pctProb + '%</div>' +
        '</div>' +
        '<div class="f-prob-wrap"><div class="f-prob-bar ' + cls + '" style="width:' + pctProb + '%"></div></div>' +
        '<div class="f-details">' +
          '<span class="k">TECH</span><span class="v" style="color:' + colSentiment(f.tech) + '">' + f.tech.toFixed(2) + '</span>' +
          '<span class="k">NARR</span><span class="v" style="color:' + colSentiment(f.narrative) + '">' + f.narrative.toFixed(2) + '</span>' +
          '<span class="k">ATTN</span><span class="v" style="color:' + colSentiment(f.attention) + '">' + f.attention.toFixed(2) + '</span>' +
          '<span class="k">F&G</span><span class="v" style="color:' + colSentiment(f.fng) + '">' + f.fng.toFixed(2) + '</span>' +
          '<span class="k">MACRO</span><span class="v" style="color:' + colSentiment(f.macro) + '">' + f.macro.toFixed(2) + '</span>' +
          '<span class="k">GEO</span><span class="v" style="color:' + colSentiment(f.geo) + '">' + f.geo.toFixed(2) + '</span>' +
          '<span class="k">FLOW</span><span class="v" style="color:' + colSentiment(f.flow) + '">' + f.flow.toFixed(2) + '</span>' +
          '<span class="k">CONF</span><span class="v">' + f.confidence + '</span>' +
        '</div>' +
        '<div class="f-driver"><span class="k">DRIVER</span><span class="v">' + escapeHtml(f.driver + ' · ' + f.fngLabel + ' ' + f.fngValue) + '</span></div>';
      card.addEventListener('click', function () { focusAsset(t.id, true); });
      grid.appendChild(card);
    });
    setSub('.forecast-panel .panel-sub',
      'spot + ' + windowLabel() + ' narrative · F&G + macro + geopolitics integrated · ' + stampNow());
  }

  // ── SNS PULSE · X ──
  function renderSns() {
    const data = state.xFeed;
    const accountList = document.getElementById('sns-account-list');
    const kwCloud = document.getElementById('sns-keyword-cloud');
    const feedList = document.getElementById('sns-feed-list');
    const statusEl = document.getElementById('sns-status');
    const tempEl = document.getElementById('sns-temp');
    const countEl = document.getElementById('sns-post-count');

    if (!data || data.liveCount === 0) {
      // Fully offline
      accountList.innerHTML = '';
      (API.X_ACCOUNTS || []).forEach(function (acc) {
        const row = document.createElement('div');
        row.className = 'sns-account offline';
        row.innerHTML =
          '<div class="handle">@' + escapeHtml(acc.handle) + '</div>' +
          '<div class="name">' + escapeHtml(acc.name) + ' · ' + escapeHtml(acc.tag) + '</div>' +
          '<div class="temp">—</div>';
        accountList.appendChild(row);
      });
      kwCloud.innerHTML = '<div class="sns-empty">NO LIVE KEYWORDS<span class="hint">nitter mirrors unavailable</span></div>';
      feedList.innerHTML = '<div class="sns-empty">X FEED OFFLINE<span class="hint">nitter RSS mirrors are rate-limited or down — showing tracked watchlist only</span></div>';
      statusEl.textContent = 'OFFLINE';
      statusEl.className = 'value offline';
      tempEl.textContent = '—°';
      countEl.textContent = '0';
      setSub('.sns-panel .panel-sub', 'curated watchlist only · x live feed offline · ' + stampNow());
      return;
    }

    // Compute per-account sentiment + aggregate
    let totalW = 0, weightedSum = 0, totalPosts = 0;
    const accountResults = data.accounts.map(function (r) {
      Sentiment.aggregate(r.posts.map((p) => ({ title: p.text, description: '' })));
      // Re-score to get pos/neg properly on posts
      let pos = 0, neg = 0, scores = 0, n = 0;
      r.posts.forEach(function (p) {
        const s = Sentiment.scoreText(p.text);
        p._sentiment = s.score;
        pos += s.pos; neg += s.neg;
        if (s.total > 0) { scores += s.score; n++; }
      });
      const avg = n ? scores / n : 0;
      const temp = Math.round(50 + avg * 45);
      if (r.posts.length) {
        weightedSum += avg * r.account.weight * r.posts.length;
        totalW += r.account.weight * r.posts.length;
        totalPosts += r.posts.length;
      }
      return { ...r, pos, neg, avg, temp };
    });
    const aggScore = totalW ? weightedSum / totalW : 0;
    const aggTemp = Math.round(50 + aggScore * 45);
    state.snsAgg = { score: aggScore, temp: aggTemp };

    tempEl.textContent = aggTemp + '°';
    tempEl.style.color = aggTemp > 55 ? '#00d9a3' : aggTemp < 45 ? '#ff4d6d' : '#ffb547';
    countEl.textContent = totalPosts;
    const curatedLabel = (data.curatedLiveCount != null ? data.curatedLiveCount : data.liveCount) + '/' + (data.curatedTotal || data.totalAccounts);
    const hotLabel = data.fallbackLiveCount ? ' + ' + data.fallbackLiveCount + ' HOT' : '';
    statusEl.textContent = data.stale
      ? curatedLabel + hotLabel + ' CACHED'
      : curatedLabel + hotLabel + ' LIVE';
    statusEl.className = 'value ' + (data.stale ? 'fallback' : data.liveCount === data.totalAccounts ? 'live' : 'fallback');

    const cacheAge = data.stale && data.cacheTs
      ? ' · cache ' + Math.max(1, Math.round((Date.now() - data.cacheTs) / 60000)) + 'm old'
      : '';
    const backfillNote = data.fallbackLiveCount
      ? ' · hot backfill ' + data.fallbackLiveCount + ' acct'
      : '';
    setSub('.sns-panel .panel-sub',
      curatedLabel + ' curated live' + backfillNote + ' · ' + totalPosts + ' posts' + cacheAge + ' · ' + stampNow());

    // Accounts list
    accountList.innerHTML = '';
    const rankedAccounts = accountResults.slice().sort(function (a, b) {
      const aHasData = a.posts.length > 0 ? 1 : 0;
      const bHasData = b.posts.length > 0 ? 1 : 0;
      if (aHasData !== bHasData) return bHasData - aHasData;
      const aLatest = aHasData ? new Date(a.posts[0].pubDate).getTime() || 0 : 0;
      const bLatest = bHasData ? new Date(b.posts[0].pubDate).getTime() || 0 : 0;
      if (aLatest !== bLatest) return bLatest - aLatest;
      return (b.account.weight || 0) - (a.account.weight || 0);
    });
    rankedAccounts.forEach(function (r) {
      const row = document.createElement('div');
      const hasData = r.posts.length > 0;
      const cls = !hasData ? 'offline' : r.avg > 0.1 ? 'pos' : r.avg < -0.1 ? 'neg' : 'neu';
      const suffix = r.account.fallback ? ' · hot backfill · ' + r.account.tag : ' · ' + r.account.tag;
      row.className = 'sns-account ' + cls;
      row.innerHTML =
        '<div class="handle">@' + escapeHtml(r.account.handle) + '</div>' +
        '<div class="name">' + escapeHtml(r.account.name) + escapeHtml(suffix) + '</div>' +
        '<div class="temp">' + (hasData ? r.temp + '°' : '—') + '</div>';
      accountList.appendChild(row);
    });

    // Keywords from posts
    const kws = Sentiment.extractKeywords(
      data.posts.map((p) => ({ title: p.text, description: '', _sentiment: p._sentiment })),
      22
    );
    kwCloud.innerHTML = '';
    if (!kws.length) {
      kwCloud.innerHTML = '<div class="sns-empty">NO KEYWORDS</div>';
    } else {
      const maxC = kws[0].count;
      kws.forEach(function (k) {
        const size = 10 + (k.count / maxC) * 9;
        const cls = k.sentiment > 0 ? 'pos' : k.sentiment < 0 ? 'neg' : 'neu';
        const chip = document.createElement('span');
        chip.className = 'kw ' + cls;
        chip.style.fontSize = size.toFixed(1) + 'px';
        chip.innerHTML = escapeHtml(k.word) + '<span class="count">' + k.count + '</span>';
        kwCloud.appendChild(chip);
      });
    }

    // Feed list (latest 20)
    feedList.innerHTML = '';
    const feed = data.posts.slice(0, 24);
    feed.forEach(function (p) {
      const s = p._sentiment || 0;
      const cls = s > 0.1 ? 'pos' : s < -0.1 ? 'neg' : 'neu';
      const date = new Date(p.pubDate);
      const el = document.createElement('div');
      el.className = 'sns-post ' + cls;
      el.innerHTML =
        '<div class="post-meta">' +
          '<span class="post-handle">@' + escapeHtml(p.handle) + '</span>' +
          '<span>' + fmtLocalHM.format(date) + ' ' + TZ_ABBR + '</span>' +
          '<span>' + relTime(date) + '</span>' +
        '</div>' +
        '<div class="post-text">' + escapeHtml(p.text) + '</div>';
      el.addEventListener('click', function () { if (p.link) window.open(p.link, '_blank', 'noopener'); });
      feedList.appendChild(el);
    });
  }

  // ── Loaders ──
  async function loadAll() {
    setLoaderHealth('all', 'loading', 'REFRESH');
    try {
      const results = await Promise.allSettled([
        API.getMarkets(), API.getGlobal(), API.getTrending(), API.getFng(30), API.getAllNews(), API.getMacroNews(), API.getGeoNews()
      ]);
      const pick = (i, fb) => (results[i].status === 'fulfilled' ? results[i].value : fb);
      state.markets = pick(0, []);
      state.global = pick(1, null);
      state.trending = pick(2, null);
      state.fng = pick(3, []);
      state.news = pick(4, []);
      state.macroNews = pick(5, []);
      state.geoNews = pick(6, []);
      Sentiment.aggregate(state.news);
      state.macroAgg = aggregateTheme(state.macroNews, 'macro', false);
      state.geoAgg = aggregateTheme(state.geoNews, 'geo', true);

      renderGlobal();
      renderTickers();
      renderFng();
      renderTemperature();
      renderNews();
      renderKeywords();
      renderRegimePanels();
      renderLiveMonitor();
      renderCorrelation();
      renderForecast();

      const now = new Date();
      document.getElementById('last-update').textContent =
        'LAST SYNC · ' + fmtLocalTime.format(now) + ' ' + TZ_ABBR;
      const successCount = results.filter((result) => result.status === 'fulfilled').length;
      const hasCore = state.markets.length || state.global || state.fng.length || state.news.length;
      if (successCount === results.length) setLoaderHealth('all', 'ok', 'ALL FEEDS');
      else if (hasCore) setLoaderHealth('all', 'partial', successCount + '/' + results.length + ' OK');
      else setLoaderHealth('all', 'fail', 'NO CORE DATA');
    } catch (e) {
      console.error('loadAll failed', e);
      setLoaderHealth('all', 'fail', 'ERROR');
    }
  }

  async function loadChart() {
    setLoaderHealth('chart', 'loading', state.symbol + ' ' + state.tf.toUpperCase());
    try {
      const klines = await API.getKlines(state.symbol, state.tf, 300);
      state.klines = klines;
      Charts.setKlines(klines);
      updateIndicators();
      updateChartOverlay();
      renderCorrelation();
      renderForecast();
      setLoaderHealth('chart', klines.length ? 'ok' : 'fail', state.symbol + ' ' + state.tf.toUpperCase());
    } catch (e) {
      console.error('loadChart failed', e);
      setLoaderHealth('chart', 'fail', state.symbol + ' ' + state.tf.toUpperCase());
    }
  }

  function updateChartOverlay(hoverBar) {
    if (!state.klines.length) return;
    if (hoverBar && hoverBar.close != null) {
      const overlay = document.getElementById('chart-overlay');
      const change = hoverBar.close - hoverBar.open;
      const changePct = hoverBar.open ? (change / hoverBar.open) * 100 : 0;
      const up = change >= 0;
      overlay.classList.toggle('down', !up);
      document.getElementById('co-sym').textContent = (state.symbol || '').replace('USDT', ' / USDT');
      document.getElementById('co-price').textContent = fmt.usd(hoverBar.close);
      const chBar = document.getElementById('co-change');
      chBar.textContent = (up ? '▲ ' : '▼ ') + fmt.usd(Math.abs(change)) + '  ' + fmt.pct(changePct);
      chBar.className = 'co-change ' + (up ? 'up' : 'down');
      document.getElementById('co-range').textContent =
        'O ' + fmt.usd(hoverBar.open) + '   H ' + fmt.usd(hoverBar.high) + '   L ' + fmt.usd(hoverBar.low);
      return;
    }
    const last = state.klines[state.klines.length - 1];
    // Find kline closest to 24h ago for change calc
    const day = 86400;
    const target = last.time - day;
    let ref = state.klines[0];
    for (let i = state.klines.length - 1; i >= 0; i--) {
      if (state.klines[i].time <= target) { ref = state.klines[i]; break; }
    }
    const change = last.close - ref.close;
    const changePct = ref.close ? (change / ref.close) * 100 : 0;
    // 24h high/low across last N bars that cover ~24h
    const barsPerDay = ({ '15m': 96, '1h': 24, '4h': 6, '1d': 1, '1w': 1 })[state.tf] || 24;
    const slice = state.klines.slice(-Math.max(barsPerDay, 2));
    let hi = -Infinity, lo = Infinity;
    slice.forEach(function (k) { if (k.high > hi) hi = k.high; if (k.low < lo) lo = k.low; });

    const overlay = document.getElementById('chart-overlay');
    const up = change >= 0;
    overlay.classList.toggle('down', !up);
    const pretty = (state.symbol || '').replace('USDT', ' / USDT');
    document.getElementById('co-sym').textContent = pretty;
    document.getElementById('co-price').textContent = fmt.usd(last.close);
    const ch = document.getElementById('co-change');
    ch.textContent = (up ? '▲ ' : '▼ ') + fmt.usd(Math.abs(change)) + '  ' + fmt.pct(changePct);
    ch.className = 'co-change ' + (up ? 'up' : 'down');
    document.getElementById('co-range').textContent =
      'H ' + fmt.usd(hi) + '   L ' + fmt.usd(lo);
  }

  async function loadSns() {
    setLoaderHealth('sns', 'loading', 'X FEED');
    try {
      state.xFeed = await API.getXFeed();
      renderSns();
      renderForecast();
      if (state.xFeed && state.xFeed.stale) {
        setLoaderHealth('sns', 'partial', 'CACHED');
      } else if (state.xFeed && state.xFeed.liveCount === state.xFeed.totalAccounts) {
        setLoaderHealth('sns', 'ok', state.xFeed.liveCount + '/' + state.xFeed.totalAccounts);
      } else if (state.xFeed && state.xFeed.liveCount > 0) {
        setLoaderHealth('sns', 'partial', state.xFeed.liveCount + '/' + state.xFeed.totalAccounts);
      } else {
        setLoaderHealth('sns', 'fail', 'OFFLINE');
      }
    } catch (e) {
      state.xFeed = { accounts: [], posts: [], liveCount: 0, totalAccounts: (API.X_ACCOUNTS || []).length };
      renderSns();
      setLoaderHealth('sns', 'fail', 'ERROR');
    }
  }

  // ── Events ──
  function bindEvents() {
    document.getElementById('chart-symbol').addEventListener('change', function (e) {
      state.symbol = e.target.value;
      loadChart();
    });
    document.querySelectorAll('.chart-panel .tf-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.chart-panel .tf-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.tf = btn.dataset.tf;
        loadChart();
      });
    });
    document.querySelectorAll('#corr-tf-switch .tf-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#corr-tf-switch .tf-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.corrWindow = btn.dataset.cw;
        state._corrCacheKey = null;
        renderCorrelation();
      });
    });
    // News window selector — applies to temperature, keywords and news feed
    document.querySelectorAll('#news-window-switch .tf-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#news-window-switch .tf-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.newsWindowH = parseInt(btn.dataset.wh, 10) || 0;
        Sentiment.aggregate(state.news);
        renderTemperature();
        renderKeywords();
        renderNews();
        renderForecast();
      });
    });
    // Global refresh
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        refreshBtn.classList.add('spinning');
        Promise.all([loadAll(), loadChart(), loadSns()]).finally(function () {
          setTimeout(() => refreshBtn.classList.remove('spinning'), 400);
        });
      });
    }
    document.querySelectorAll('#live-channel-switch .live-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.liveChannel = btn.dataset.live;
        renderLiveMonitor();
      });
    });

    let resizeTimer = null;
    function handleViewportChange() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (Charts.resizeAll) Charts.resizeAll();
        if (state.markets.length) renderTickers();
        if (state.news.length) {
          renderKeywords();
          renderNews();
        }
        if (state.macroNews.length || state.geoNews.length) renderRegimePanels();
        if (state.fng.length || state.klines.length) renderCorrelation();
      }, 120);
    }
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
  }

  function init() {
    updateClock();
    setInterval(updateClock, 1000);
    Charts.initMainChart(document.getElementById('main-chart'));
    if (Charts.subscribeCrosshair) Charts.subscribeCrosshair(updateChartOverlay);
    Charts.initCorrChart(document.getElementById('correlation-chart').getContext('2d'));
    initKwTooltip();
    initInfoTooltip();
    injectPanelInfoButtons();
    bindEvents();
    renderLiveMonitor();
    updateStatusPill();
    loadAll();
    loadChart();
    loadSns();
    setInterval(loadAll, 120000);
    setInterval(loadChart, 60000);
    setInterval(loadSns, 300000);

    // ── Galaxy mode hooks ──
    if (window.Galaxy && typeof Galaxy.init === 'function') {
      try { Galaxy.init(); } catch (e) { console.warn('[app] Galaxy.init failed', e); }
      var galaxyToggleBtn = document.getElementById('galaxy-toggle');
      if (galaxyToggleBtn) {
        galaxyToggleBtn.addEventListener('click', function () {
          if (Galaxy.isOpen && Galaxy.isOpen()) Galaxy.exit();
          else Galaxy.enter();
        });
      }
      window.addEventListener('popstate', function () {
        if (window.location.hash === '#galaxy') Galaxy.enter();
        else Galaxy.exit();
      });
      if (window.location.hash === '#galaxy') {
        setTimeout(function () { Galaxy.enter(); }, 100);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
