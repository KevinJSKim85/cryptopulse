/**
 * CRYPTOPULSE — MCP / external data client (free tier only)
 *
 * Currently wraps:
 *  - GDELT DOC 2.0 API (NO key, public, browser-direct)
 *  - Optional Vercel Edge proxy at /api/mcp/* for CryptoPanic + Santiment
 *
 * Exposes window.MCPClient.{ gdelt, cryptopanic, santimentSentiment, santimentTrending, ping }.
 * All methods degrade gracefully on failure (return [] or null).
 */
(function () {
  'use strict';

  var GDELT_BASE = 'https://api.gdeltproject.org/api/v2/doc/doc';
  // Crypto-relevant default query — boolean OR of major terms
  var GDELT_DEFAULT_QUERY = '(bitcoin OR ethereum OR crypto OR cryptocurrency OR blockchain OR "digital asset")';

  // Domain → region heuristic for GDELT (sourcecountry is best, fallback to domain TLD)
  var DOMAIN_REGION = {
    'reuters.com':'GLOBAL', 'apnews.com':'GLOBAL', 'bbc.co.uk':'UK', 'bbc.com':'UK',
    'cnbc.com':'US', 'wsj.com':'US', 'nytimes.com':'US', 'washingtonpost.com':'US',
    'bloomberg.com':'US', 'cnn.com':'US', 'foxnews.com':'US', 'forbes.com':'US',
    'ft.com':'UK', 'theguardian.com':'UK', 'telegraph.co.uk':'UK', 'economist.com':'UK',
    'aljazeera.com':'GLOBAL', 'dw.com':'DE', 'handelsblatt.com':'DE', 'spiegel.de':'DE',
    'lemonde.fr':'FR', 'lefigaro.fr':'FR', 'liberation.fr':'FR',
    'asahi.com':'JP', 'nikkei.com':'JP', 'mainichi.jp':'JP', 'japantimes.co.jp':'JP',
    'scmp.com':'HK', 'channelnewsasia.com':'SG', 'straitstimes.com':'SG',
    'koreaherald.com':'KR', 'koreatimes.co.kr':'KR', 'yna.co.kr':'KR', 'mk.co.kr':'KR',
    'globaltimes.cn':'CN', 'xinhuanet.com':'CN', 'chinadaily.com.cn':'CN',
    'thehindu.com':'IN', 'livemint.com':'IN', 'business-standard.com':'IN',
    'theglobeandmail.com':'CA', 'cbc.ca':'CA',
    'abc.net.au':'AU', 'smh.com.au':'AU',
    'cointelegraph.com':'GLOBAL', 'coindesk.com':'GLOBAL', 'decrypt.co':'GLOBAL'
  };

  function regionFromDomain(d) {
    if (!d) return 'GLOBAL';
    d = d.toLowerCase();
    if (DOMAIN_REGION[d]) return DOMAIN_REGION[d];
    // Match by suffix (e.g. ".kr", ".jp", ".de")
    if (/\.kr($|\/)/.test(d)) return 'KR';
    if (/\.jp($|\/)/.test(d)) return 'JP';
    if (/\.de($|\/)/.test(d)) return 'DE';
    if (/\.fr($|\/)/.test(d)) return 'FR';
    if (/\.uk($|\/)/.test(d)) return 'UK';
    if (/\.cn($|\/)/.test(d)) return 'CN';
    if (/\.in($|\/)/.test(d)) return 'IN';
    if (/\.au($|\/)/.test(d)) return 'AU';
    if (/\.ca($|\/)/.test(d)) return 'CA';
    if (/\.sg($|\/)/.test(d)) return 'SG';
    if (/\.hk($|\/)/.test(d)) return 'HK';
    return 'GLOBAL';
  }

  // Tone → sentiment normalization (GDELT tone is roughly -10..+10)
  function toneToSentiment(t) {
    if (t == null || isNaN(t)) return 0;
    return Math.max(-1, Math.min(1, t / 6));
  }

  // GDELT seendate format: "20260411T032000Z"
  function parseGdeltDate(s) {
    if (!s || s.length < 14) return new Date().toISOString();
    var iso = s.slice(0,4) + '-' + s.slice(4,6) + '-' + s.slice(6,8) + 'T' +
              s.slice(9,11) + ':' + s.slice(11,13) + ':' + s.slice(13,15) + 'Z';
    var d = new Date(iso);
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }

  // Simple in-memory cache (5 min TTL)
  var cache = new Map();
  function cached(key, ttlMs, fetcher) {
    var hit = cache.get(key);
    if (hit && (Date.now() - hit.ts) < ttlMs) return Promise.resolve(hit.val);
    return fetcher().then(function (val) {
      cache.set(key, { ts: Date.now(), val: val });
      return val;
    });
  }

  function fetchTimeout(url, opts, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var aborted = false;
      var t = setTimeout(function () {
        aborted = true;
        reject(new Error('timeout: ' + url));
      }, timeoutMs || 8000);
      fetch(url, opts).then(function (r) {
        clearTimeout(t);
        if (aborted) return;
        resolve(r);
      }).catch(function (e) {
        clearTimeout(t);
        if (aborted) return;
        reject(e);
      });
    });
  }

  /**
   * Fetch GDELT articles directly from the public API (no key, CORS allowed).
   * Returns items in galaxy.js normalized shape.
   */
  function gdelt(opts) {
    opts = opts || {};
    var query = opts.query || GDELT_DEFAULT_QUERY;
    var timespan = opts.timespan || '24h';
    var maxrecords = opts.maxrecords || 200;
    var url = GDELT_BASE + '?' + new URLSearchParams({
      query: query,
      mode: 'artlist',
      format: 'json',
      timespan: timespan,
      maxrecords: String(maxrecords),
      sort: 'datedesc'
    }).toString();

    return cached('gdelt:' + query + ':' + timespan + ':' + maxrecords, 5 * 60 * 1000, function () {
      return fetchTimeout(url, { cache: 'no-store' }, 10000).then(function (r) {
        if (!r.ok) throw new Error('gdelt http ' + r.status);
        return r.json();
      }).then(function (j) {
        var arts = (j && j.articles) || [];
        return arts.map(function (a) {
          var domain = a.domain || '';
          var region = (a.sourcecountry && countryToRegion(a.sourcecountry)) || regionFromDomain(domain);
          return {
            title: a.title || '',
            description: '',
            link: a.url || '',
            pubDate: parseGdeltDate(a.seendate),
            source: domain || 'gdelt',
            region: region,
            _sentiment: toneToSentiment(+a.tone),
            _sourceType: 'media',
            _sourceTier: 'indirect'  // GDELT is mostly mainstream wire/national press
          };
        });
      }).catch(function (e) {
        console.warn('[MCPClient.gdelt] failed:', e.message);
        return [];
      });
    });
  }

  // Map GDELT 'sourcecountry' (varies — e.g. "United States", "South Korea") to region code
  function countryToRegion(name) {
    if (!name) return null;
    var n = name.toLowerCase();
    if (n.indexOf('united states') !== -1 || n === 'usa') return 'US';
    if (n.indexOf('korea') !== -1 && n.indexOf('south') !== -1) return 'KR';
    if (n.indexOf('north korea') !== -1) return 'GLOBAL';
    if (n.indexOf('united kingdom') !== -1 || n === 'uk') return 'UK';
    if (n.indexOf('japan') !== -1) return 'JP';
    if (n.indexOf('singapore') !== -1) return 'SG';
    if (n.indexOf('germany') !== -1) return 'DE';
    if (n.indexOf('france') !== -1) return 'FR';
    if (n.indexOf('china') !== -1) return 'CN';
    if (n.indexOf('hong kong') !== -1) return 'HK';
    if (n.indexOf('india') !== -1) return 'IN';
    if (n.indexOf('canada') !== -1) return 'CA';
    if (n.indexOf('australia') !== -1) return 'AU';
    if (n.indexOf('switzerland') !== -1) return 'CH';
    if (n.indexOf('netherlands') !== -1) return 'NL';
    if (n.indexOf('united arab emirates') !== -1 || n === 'uae') return 'UAE';
    if (n.indexOf('turkey') !== -1) return 'TR';
    if (n.indexOf('brazil') !== -1) return 'BR';
    return 'GLOBAL';
  }

  // ── Optional Vercel Edge proxy routes (no-op if proxy not deployed) ──
  function proxy(path) {
    return fetchTimeout('/api/mcp/' + path, { cache: 'no-store' }, 8000)
      .then(function (r) {
        if (!r.ok) throw new Error('proxy http ' + r.status);
        return r.json();
      });
  }

  function cryptopanic(opts) {
    opts = opts || {};
    return cached('cp:' + (opts.kind || 'news'), 5 * 60 * 1000, function () {
      return proxy('cryptopanic?kind=' + (opts.kind || 'news')).catch(function (e) {
        // Silent fail — proxy not deployed yet
        return { results: [] };
      });
    });
  }

  function santimentSentiment(slug) {
    return cached('sant-sent:' + slug, 5 * 60 * 1000, function () {
      return proxy('santiment/sentiment?slug=' + encodeURIComponent(slug || 'bitcoin'))
        .catch(function () { return null; });
    });
  }

  function santimentTrending() {
    return cached('sant-trending', 5 * 60 * 1000, function () {
      return proxy('santiment/trending').catch(function () { return []; });
    });
  }

  function ping() {
    return proxy('ping').then(function () { return true; }).catch(function () { return false; });
  }

  window.MCPClient = {
    gdelt: gdelt,
    cryptopanic: cryptopanic,
    santimentSentiment: santimentSentiment,
    santimentTrending: santimentTrending,
    ping: ping,
    _cache: cache
  };
})();
