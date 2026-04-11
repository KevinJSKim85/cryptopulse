(function () {
  'use strict';

  const CG = 'https://api.coingecko.com/api/v3';
  const BINANCE = 'https://api.binance.com/api/v3';
  const FNG = 'https://api.alternative.me/fng/';
  const RSS2JSON = 'https://api.rss2json.com/v1/api.json?rss_url=';
  const ALLORIGINS = 'https://api.allorigins.win/raw?url=';
  const ALLORIGINS_GET = 'https://api.allorigins.win/get?url=';
  const JINA_RSS = 'https://r.jina.ai/http://';
  const LOCAL_NEWS_BACKSTOP = './assets/data/news-backstop.json';
  const LOCAL_MACRO_BACKSTOP = './assets/data/macro-backstop.json';
  const LOCAL_GEO_BACKSTOP = './assets/data/geo-backstop.json';

  const US_FEEDS = [
    { name: 'CoinDesk', url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', region: 'us' },
    { name: 'Cointelegraph', url: 'https://cointelegraph.com/rss', region: 'us' },
    { name: 'Decrypt', url: 'https://decrypt.co/feed', region: 'us' },
    { name: 'Bitcoinist', url: 'https://bitcoinist.com/feed/', region: 'us' },
    { name: 'CryptoSlate', url: 'https://cryptoslate.com/feed/', region: 'us' },
    { name: 'NewsBTC', url: 'https://www.newsbtc.com/feed/', region: 'us' }
  ];
  const KR_FEEDS = [
    { name: '토큰포스트', url: 'https://www.tokenpost.kr/rss', region: 'kr' },
    { name: '블록미디어', url: 'https://www.blockmedia.co.kr/feed', region: 'kr' }
  ];
  const NEWS_BACKSTOP_FEEDS = [
    {
      name: 'Google News US',
      url: 'https://news.google.com/rss/search?q=crypto%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
      region: 'us'
    },
    {
      name: 'Google News KR',
      url: 'https://news.google.com/rss/search?q=%EC%95%94%ED%98%B8%ED%99%94%ED%8F%90%20when%3A1d&hl=ko&gl=KR&ceid=KR%3Ako',
      region: 'kr'
    }
  ];
  const MACRO_FEEDS = [
    {
      name: 'Google News Macro',
      url: 'https://news.google.com/rss/search?q=(Federal%20Reserve%20OR%20inflation%20OR%20CPI%20OR%20Treasury%20yield%20OR%20dollar%20OR%20liquidity%20OR%20recession)%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
      region: 'macro'
    },
    {
      name: 'Google News Macro 2',
      url: 'https://news.google.com/rss/search?q=(payrolls%20OR%20GDP%20OR%20PCE%20OR%20rate%20cut%20OR%20rate%20hike%20OR%20soft%20landing)%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
      region: 'macro'
    }
  ];
  const GEO_FEEDS = [
    {
      name: 'Google News Geopolitics',
      url: 'https://news.google.com/rss/search?q=(war%20OR%20sanctions%20OR%20oil%20prices%20OR%20strait%20of%20hormuz%20OR%20red%20sea%20OR%20missile%20OR%20tariffs)%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
      region: 'geo'
    },
    {
      name: 'Google News Geopolitics 2',
      url: 'https://news.google.com/rss/search?q=(ceasefire%20OR%20shipping%20risk%20OR%20OPEC%20OR%20Taiwan%20tension%20OR%20energy%20shock)%20when%3A1d&hl=en-US&gl=US&ceid=US%3Aen',
      region: 'geo'
    }
  ];
  const CACHE_KEYS = {
    news: 'cryptopulse:news-cache:v2',
    macro: 'cryptopulse:macro-cache:v1',
    geo: 'cryptopulse:geo-cache:v1',
    x: 'cryptopulse:x-cache:v2'
  };
  const LEGACY_CACHE_KEYS = {
    x: 'cryptopulse:x-cache'
  };
  const CACHE_TTL_MS = {
    news: 30 * 60 * 1000,
    x: 30 * 60 * 1000
  };
  const RSS_TIMEOUT_MS = 2200;
  const X_FEED_TIMEOUT_MS = 5000;
  const API_TIMEOUT_MS = 8000;

  function readCacheEntry(key) {
    try {
      const raw = window.localStorage && window.localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.data ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function writeCacheEntry(key, data) {
    try {
      if (!window.localStorage) return;
      window.localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: data }));
    } catch (_) { /* ignore cache write failures */ }
  }

  function markCachedItems(items, cacheTs) {
    return (items || []).map((item) => Object.assign({}, item, { _cached: true, _cacheTs: cacheTs || null }));
  }

  function markSnapshotItems(items) {
    return (items || []).map((item) => Object.assign({}, item, { _snapshot: true }));
  }

  function isRssXml(payload) {
    return /<(rss|feed)\b/i.test(payload || '');
  }

  function extractAllOriginsContents(payload) {
    if (!payload) return '';
    if (isRssXml(payload)) return payload;
    try {
      const parsed = JSON.parse(payload);
      if (parsed && typeof parsed.contents === 'string') return parsed.contents;
    } catch (_) { /* not JSON */ }
    return '';
  }

  function titleFromUrl(url) {
    try {
      const clean = String(url || '').split('?')[0].replace(/\/+$/, '');
      const tail = clean.split('/').pop() || clean;
      return decodeURIComponent(tail).replace(/[-_]+/g, ' ').trim() || url;
    } catch (_) {
      return url || '';
    }
  }

  function deriveTitleFromDescription(description) {
    const clean = String(description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean === '') return '';
    return clean.slice(0, 120).trim();
  }

  function normalizeFeedItem(item, feed) {
    const meta = feed || {};
    const normalized = Object.assign({}, item || {});
    normalized.link = normalized.link || '';
    normalized.source = normalized.source || meta.name || 'feed';
    normalized.region = normalized.region || meta.region || 'us';
    normalized.pubDate = normalized.pubDate || new Date().toISOString();
    normalized.description = String(normalized.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 280);
    normalized.title = String(normalized.title || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const badTitle = normalized.title === '' || normalized.title.length < 3 || /^\d{5,}$/.test(normalized.title);
    if (badTitle) {
      const fallback = deriveTitleFromDescription(normalized.description) || titleFromUrl(normalized.link);
      normalized.title = fallback && /^\d{5,}$/.test(fallback) === false ? fallback : (normalized.source + ' update');
    }
    return normalized;
  }

  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout · ' + (label || ms + 'ms'))), ms);
      promise.then((v) => { clearTimeout(t); resolve(v); },
                   (e) => { clearTimeout(t); reject(e); });
    });
  }

  async function jsonFetch(url, timeoutMs) {
    const p = fetch(url, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' · ' + url);
      return r.json();
    });
    return timeoutMs ? withTimeout(p, timeoutMs, url) : p;
  }

  async function textFetch(url, timeoutMs) {
    const p = fetch(url, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status + ' · ' + url);
      return r.text();
    });
    return timeoutMs ? withTimeout(p, timeoutMs, url) : p;
  }

  async function getMarkets() {
    const ids = 'bitcoin,ethereum,solana,ripple,tether,binancecoin,dogecoin,cardano';
    const url = `${CG}/coins/markets?vs_currency=usd&ids=${ids}&order=market_cap_desc&sparkline=true&price_change_percentage=1h%2C24h%2C7d`;
    return jsonFetch(url, API_TIMEOUT_MS);
  }

  async function getGlobal() {
    return jsonFetch(`${CG}/global`, API_TIMEOUT_MS);
  }

  async function getTrending() {
    return jsonFetch(`${CG}/search/trending`, API_TIMEOUT_MS);
  }

  async function getKlines(symbol = 'BTCUSDT', interval = '4h', limit = 300) {
    // Binance interval mapping
    const map = { '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d', '1w': '1w' };
    const iv = map[interval] || '4h';
    const url = `${BINANCE}/klines?symbol=${symbol}&interval=${iv}&limit=${limit}`;
    const data = await jsonFetch(url, API_TIMEOUT_MS);
    return data.map((k) => ({
      time: Math.floor(k[0] / 1000),
      open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5]
    }));
  }

  async function getFng(limit = 30) {
    const d = await jsonFetch(`${FNG}?limit=${limit}`, API_TIMEOUT_MS);
    return (d.data || []).map((x) => ({
      value: +x.value,
      classification: x.value_classification,
      ts: +x.timestamp
    }));
  }

  // Parse an RSS XML string into a lightweight item list (fallback when rss2json fails)
  function parseRssXml(xml, feed) {
    try {
      const doc = new DOMParser().parseFromString(xml, 'text/xml');
      const items = Array.from(doc.querySelectorAll('item, entry')).slice(0, 30);
      return items.map((el) => normalizeFeedItem({
        title: (el.querySelector('title') || {}).textContent || '',
        description: (
          (el.querySelector('description') || {}).textContent ||
          (el.querySelector('content') || {}).textContent ||
          (el.querySelector('summary') || {}).textContent ||
          ''
        ).replace(/<[^>]+>/g, '').slice(0, 280),
        link: ((el.querySelector('link') || {}).textContent || (el.querySelector('link') || {}).getAttribute && (el.querySelector('link') || {}).getAttribute('href') || ''),
        pubDate: (
          (el.querySelector('pubDate') || {}).textContent ||
          (el.querySelector('published') || {}).textContent ||
          (el.querySelector('updated') || {}).textContent ||
          new Date().toISOString()
        ),
        source: ((el.querySelector('source') || {}).textContent || '').trim() || feed.name,
        region: feed.region
      }, feed));
    } catch (e) {
      return [];
    }
  }

  function parseJinaFeed(markdown, feed) {
    try {
      const body = String(markdown || '');
      const sections = body.split(/\n(?=### )/).filter((section) => section.indexOf('### ') === 0);
      return sections.slice(0, 24).map((section) => {
        const primary = section.match(/\[(.*?)\]\((https?:\/\/[^\s)]+)\)/);
        if (!primary) return null;
        const lines = section.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const linkLine = lines.find((line) => /^\[(https?:\/\/[^\s]+)\]\((https?:\/\/[^\s)]+)\)$/.test(line));
        const linkMatch = linkLine && linkLine.match(/^\[(https?:\/\/[^\s]+)\]\((https?:\/\/[^\s)]+)\)$/);
        const link = linkMatch ? linkMatch[2] : primary[2];
        const title = (primary[1] || '').trim() || titleFromUrl(link);
        const contentLines = lines.filter((line) =>
          line &&
          line.indexOf('### ') !== 0 &&
          line.indexOf('URL Source:') !== 0 &&
          line.indexOf('Published Time:') !== 0 &&
          !/^\[.*\]\(https?:\/\/[^\s)]+\)$/.test(line)
        );
        const pubLine = contentLines.find((line) =>
          /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),/.test(line) ||
          /\bGMT\b|\bUTC\b/.test(line) ||
          /\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(line)
        );
        const description = contentLines.filter((line) => line !== pubLine && line !== title).slice(0, 2).join(' ').slice(0, 280);
        return {
          title: title,
          description: description,
          link: link,
          pubDate: pubLine || new Date().toISOString(),
          source: feed.name,
          region: feed.region
        };
      }).filter(Boolean).map((item) => normalizeFeedItem(item, feed));
    } catch (_) {
      return [];
    }
  }

  async function getRss(feed) {
    let lastError = new Error('Failed to fetch');
    // Try rss2json first (clean JSON, CORS-enabled, free 10k/day)
    try {
      const d = await jsonFetch(RSS2JSON + encodeURIComponent(feed.url), RSS_TIMEOUT_MS);
      if (d.status === 'ok' && Array.isArray(d.items)) {
        return d.items.map((it) => normalizeFeedItem({
          title: it.title || '',
          description: (it.description || '').replace(/<[^>]+>/g, '').slice(0, 280),
          link: it.link,
          pubDate: it.pubDate,
          source: feed.name,
          region: feed.region
        }, feed));
      }
      if (d && d.message) throw new Error(d.message);
    } catch (e) {
      lastError = e;
    }

    // Fallback: AllOrigins JSON wrapper + XML parsing
    try {
      const payload = await textFetch(ALLORIGINS_GET + encodeURIComponent(feed.url), RSS_TIMEOUT_MS);
      const xml = extractAllOriginsContents(payload);
      if (isRssXml(xml)) {
        const items = parseRssXml(xml, feed);
        if (items.length) return items;
      }
    } catch (e) {
      lastError = e;
    }

    // Fallback: Jina public fetcher for feeds that still expose readable markdown
    try {
      const markdown = await textFetch(JINA_RSS + feed.url, RSS_TIMEOUT_MS);
      const items = parseJinaFeed(markdown, feed);
      if (items.length) return items;
    } catch (e) {
      lastError = e;
    }

    // Fallback: CORS proxy + XML parsing
    try {
      const xml = await textFetch(ALLORIGINS + encodeURIComponent(feed.url), RSS_TIMEOUT_MS);
      if (isRssXml(xml)) return parseRssXml(xml, feed);
    } catch (e) {
      lastError = e;
    }
    return [];
  }

  async function getAllNews() {
    const primaryFeeds = [...US_FEEDS, ...KR_FEEDS];
    const all = await Promise.all(primaryFeeds.map((feed) =>
      withTimeout(getRss(feed), 7000, 'news:' + feed.name).catch(() => [])
    ));
    let merged = all.flat().map((item) => normalizeFeedItem(item, item)).filter((x) => x && x.title);
    if (!merged.length) {
      const fallback = await Promise.all(NEWS_BACKSTOP_FEEDS.map((feed) =>
        withTimeout(getRss(feed), 7000, 'news_backstop:' + feed.name).catch(() => [])
      ));
      merged = fallback.flat().map((item) => normalizeFeedItem(item, item)).filter((x) => x && x.title);
    }
    merged.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    if (merged.length) {
      const trimmed = merged.slice(0, 140);
      writeCacheEntry(CACHE_KEYS.news, trimmed);
      return trimmed;
    }
    const cached = readCacheEntry(CACHE_KEYS.news);
    if (cached && Array.isArray(cached.data) && cached.data.length) {
      return markCachedItems(cached.data, cached.ts).map((item) => normalizeFeedItem(item, item));
    }
    try {
      const local = await jsonFetch(LOCAL_NEWS_BACKSTOP, 2500);
      if (Array.isArray(local) && local.length) return markSnapshotItems(local).map((item) => normalizeFeedItem(item, item));
    } catch (_) { /* ignore local snapshot failure */ }
    return [];
  }

  async function getThematicNews(feeds, cacheKey, localPath) {
    const primary = await Promise.all((feeds || []).map((feed) =>
      withTimeout(getRss(feed), 7000, 'theme:' + feed.name).catch(() => [])
    ));
    const merged = primary.flat().map((item) => normalizeFeedItem(item, item)).filter((x) => x && x.title);
    merged.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    if (merged.length) {
      const trimmed = merged.slice(0, 60);
      writeCacheEntry(cacheKey, trimmed);
      return trimmed;
    }
    const cached = readCacheEntry(cacheKey);
    if (cached && Array.isArray(cached.data) && cached.data.length) {
      return markCachedItems(cached.data, cached.ts).map((item) => normalizeFeedItem(item, item));
    }
    try {
      const local = await jsonFetch(localPath, 2500);
      if (Array.isArray(local) && local.length) return markSnapshotItems(local).map((item) => normalizeFeedItem(item, item));
    } catch (_) { /* ignore local snapshot failure */ }
    return [];
  }

  async function getMacroNews() {
    return getThematicNews(MACRO_FEEDS, CACHE_KEYS.macro, LOCAL_MACRO_BACKSTOP);
  }

  async function getGeoNews() {
    return getThematicNews(GEO_FEEDS, CACHE_KEYS.geo, LOCAL_GEO_BACKSTOP);
  }

  // ── X (Twitter) curated account fetching ──
  // Uses nitter RSS via rss2json with multi-instance fallback.
  // If all instances fail we return an empty array and the UI shows a clear offline state.
  const NITTER_INSTANCES = [
    'https://nitter.net',
    'https://nitter.privacydev.net',
    'https://nitter.poast.org',
    'https://nitter.1d4.us',
    'https://nitter.kavin.rocks',
    'https://nitter.moomoo.me',
    'https://nitter.projectsegfau.lt',
    'https://nitter.woodland.cafe'
  ];
  const XCANCEL_RSS = 'https://rss.xcancel.com';

  const X_ACCOUNTS = [
    { handle: 'WClementeIII',    name: 'Will Clemente',      weight: 0.92, tag: 'on-chain' },
    { handle: 'woonomic',        name: 'Willy Woo',          weight: 0.95, tag: 'on-chain forecaster' },
    { handle: 'intocryptoverse', name: 'Benjamin Cowen',     weight: 0.90, tag: 'cycle TA' },
    { handle: '100trillionUSD',  name: 'PlanB',              weight: 0.72, tag: 'S2F model' },
    { handle: 'RaoulGMI',        name: 'Raoul Pal',          weight: 0.88, tag: 'macro' },
    { handle: 'APompliano',      name: 'Anthony Pompliano',  weight: 0.70, tag: 'macro / BTC' },
    { handle: 'saylor',          name: 'Michael Saylor',     weight: 0.65, tag: 'BTC institutional' },
    { handle: 'balajis',         name: 'Balaji Srinivasan',  weight: 0.80, tag: 'macro / crypto' },
    { handle: 'glassnode',       name: 'Glassnode',          weight: 0.93, tag: 'on-chain data' },
    { handle: 'cryptoquant_com', name: 'CryptoQuant',        weight: 0.92, tag: 'on-chain data' },
    { handle: 'Santimentfeed',   name: 'Santiment',          weight: 0.85, tag: 'sentiment data' },
    { handle: 'VitalikButerin',  name: 'Vitalik Buterin',    weight: 0.82, tag: 'ETH' }
  ];
  const HOT_X_FALLBACK_ACCOUNTS = [
    { handle: 'WuBlockchain',    name: 'Wu Blockchain',      weight: 0.76, tag: 'hot newswire', fallback: true },
    { handle: 'lookonchain',     name: 'Lookonchain',        weight: 0.82, tag: 'whale flow', fallback: true },
    { handle: 'tier10k',         name: 'tier10k',            weight: 0.70, tag: 'breaking desk', fallback: true },
    { handle: 'EricBalchunas',   name: 'Eric Balchunas',     weight: 0.74, tag: 'ETF flow', fallback: true },
    { handle: 'TheBlock__',      name: 'The Block',          weight: 0.68, tag: 'industry desk', fallback: true },
    { handle: 'BitcoinMagazine', name: 'Bitcoin Magazine',   weight: 0.62, tag: 'BTC media', fallback: true }
  ];
  const MIN_CURATED_X_LIVE = 2;
  const MIN_CURATED_X_POSTS = 10;

  async function fetchFeedRss2Json(feedUrl, timeoutMs) {
    const url = RSS2JSON + encodeURIComponent(feedUrl);
    const d = await jsonFetch(url, timeoutMs || X_FEED_TIMEOUT_MS);
    if (d.status !== 'ok' || !Array.isArray(d.items)) throw new Error('rss2json status ' + d.status);
    return d.items;
  }

  async function fetchFeedXml(feedUrl, timeoutMs) {
    const proxyUrls = [
      ALLORIGINS_GET + encodeURIComponent(feedUrl),
      ALLORIGINS + encodeURIComponent(feedUrl)
    ];
    for (const proxyUrl of proxyUrls) {
      try {
        const payload = await textFetch(proxyUrl, timeoutMs || X_FEED_TIMEOUT_MS);
        const xml = extractAllOriginsContents(payload);
        if (!isRssXml(xml)) continue;
        return parseRssXml(xml, { name: 'x', region: 'x' }).map((it) => ({
          title: it.title || '',
          description: it.description || '',
          link: it.link || '',
          pubDate: it.pubDate || new Date().toISOString()
        }));
      } catch (_) { /* try next proxy */ }
    }
    throw new Error('proxy xml fetch failed');
  }

  function normalizePosts(items, account) {
    return (items || []).slice(0, 8).map((it) => ({
      text: (it.title || it.description || '').replace(/<[^>]+>/g, '').slice(0, 280),
      link: it.link,
      pubDate: it.pubDate,
      handle: account.handle,
      name: account.name,
      weight: account.weight
    })).filter((post) => post.text && !/RSS reader not yet whitelist/i.test(post.text));
  }

  async function getAccountPosts(account) {
    const feedUrls = NITTER_INSTANCES.map((instance) => instance + '/' + account.handle + '/rss')
      .concat(XCANCEL_RSS + '/' + account.handle + '/rss');
    for (const feedUrl of feedUrls) {
      try {
        const items = await fetchFeedRss2Json(feedUrl, X_FEED_TIMEOUT_MS);
        const posts = normalizePosts(items, account);
        if (!posts.length) throw new Error('empty feed');
        return {
          account: account,
          posts: posts,
          source: 'rss2json:' + feedUrl
        };
      } catch (_) { /* try next instance */ }
      try {
        const items = await fetchFeedXml(feedUrl, X_FEED_TIMEOUT_MS + 1000);
        const posts = normalizePosts(items, account);
        if (!posts.length) throw new Error('empty feed');
        return {
          account: account,
          posts: posts,
          source: 'proxy:' + feedUrl
        };
      } catch (_) { /* try next */ }
    }
    return { account: account, posts: [], source: 'offline' };
  }

  async function collectAccountFeeds(accounts, timeoutMs) {
    return Promise.all(
      (accounts || []).map((acc) =>
        withTimeout(getAccountPosts(acc), timeoutMs || 8000, acc.handle).catch(() => ({
          account: acc, posts: [], source: 'timeout'
        }))
      )
    );
  }

  async function getXFeed() {
    const currentCache = readCacheEntry(CACHE_KEYS.x);
    const legacyCache = readCacheEntry(LEGACY_CACHE_KEYS.x);
    const cached = currentCache || legacyCache;
    const curatedResults = await collectAccountFeeds(X_ACCOUNTS, 8000);
    const curatedLive = curatedResults.filter((r) => r.posts.length > 0);
    const curatedPosts = curatedLive.flatMap((r) => r.posts);
    let fallbackResults = [];
    const needsHotFallback = curatedLive.length < MIN_CURATED_X_LIVE || curatedPosts.length < MIN_CURATED_X_POSTS;
    if (needsHotFallback) {
      fallbackResults = await collectAccountFeeds(HOT_X_FALLBACK_ACCOUNTS, 6500);
    }
    const fallbackLive = fallbackResults.filter((r) => r.posts.length > 0);
    const visibleAccounts = curatedResults.concat(fallbackLive);
    const allPosts = visibleAccounts.flatMap((r) => r.posts).sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));
    const payload = {
      accounts: visibleAccounts,
      posts: allPosts,
      liveCount: curatedLive.length + fallbackLive.length,
      totalAccounts: visibleAccounts.length,
      curatedLiveCount: curatedLive.length,
      curatedTotal: X_ACCOUNTS.length,
      fallbackLiveCount: fallbackLive.length,
      fallbackTotal: HOT_X_FALLBACK_ACCOUNTS.length,
      fallbackMode: fallbackLive.length > 0,
      fallbackPool: HOT_X_FALLBACK_ACCOUNTS.map((acc) => acc.handle)
    };
    if (payload.liveCount > 0 && payload.posts.length) {
      writeCacheEntry(CACHE_KEYS.x, payload);
      return payload;
    }
    if (cached && Date.now() - cached.ts <= CACHE_TTL_MS.x && cached.data && Array.isArray(cached.data.accounts) && cached.data.posts && cached.data.posts.length) {
      if (!currentCache && legacyCache) writeCacheEntry(CACHE_KEYS.x, cached.data);
      return Object.assign({}, cached.data, { stale: true, cacheTs: cached.ts });
    }
    return payload;
  }

  window.API = {
    getMarkets,
    getGlobal,
    getTrending,
    getKlines,
    getFng,
    getAllNews,
    getMacroNews,
    getGeoNews,
    getXFeed,
    X_ACCOUNTS,
    HOT_X_FALLBACK_ACCOUNTS
  };
})();
