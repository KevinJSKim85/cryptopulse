/**
 * CryptoPulse — Extended Source Registry (Keyword Galaxy mode).
 * Exposes window.SourcesExtended with country feeds, SNS accounts,
 * institutions, tiers, and credibility weights. Consumed by galaxy-designer.
 * See _workspace/data-registrar-report.md for the exclusion list + tier taxonomy.
 * Shape: { countries, mediaTiers, snsTiers, institutions, credibility }
 * Feed: { id, name, url, tier:'direct'|'indirect', category, credibility, fallback? }
 * Sns:  { handle, tier:'direct'|'stakeholder', credibility, note? }
 */
(function () {
  'use strict';

  var countries = {
    US: {
      name: 'United States',
      flag: 'US',
      defaultOn: true,
      feeds: [
        { id: 'coindesk',     name: 'CoinDesk',     url: 'https://www.coindesk.com/arc/outboundfeeds/rss/', tier: 'direct',   category: 'crypto',   credibility: 0.90 },
        { id: 'cointelegraph',name: 'Cointelegraph',url: 'https://cointelegraph.com/rss',                   tier: 'direct',   category: 'crypto',   credibility: 0.80 },
        { id: 'decrypt',      name: 'Decrypt',      url: 'https://decrypt.co/feed',                         tier: 'direct',   category: 'crypto',   credibility: 0.82 },
        { id: 'bitcoinist',   name: 'Bitcoinist',   url: 'https://bitcoinist.com/feed/',                    tier: 'direct',   category: 'crypto',   credibility: 0.65 },
        { id: 'cryptoslate',  name: 'CryptoSlate',  url: 'https://cryptoslate.com/feed/',                   tier: 'direct',   category: 'crypto',   credibility: 0.74 },
        { id: 'newsbtc',      name: 'NewsBTC',      url: 'https://www.newsbtc.com/feed/',                   tier: 'direct',   category: 'crypto',   credibility: 0.62 },
        { id: 'theblock',     name: 'The Block',    url: 'https://www.theblock.co/rss.xml',                 tier: 'direct',   category: 'crypto',   credibility: 0.88, fallback: true },
        { id: 'blockworks',   name: 'Blockworks',   url: 'https://blockworks.co/feed/',                     tier: 'direct',   category: 'crypto',   credibility: 0.84, fallback: true },
        { id: 'defiant',      name: 'The Defiant',  url: 'https://thedefiant.io/feed',                      tier: 'direct',   category: 'crypto',   credibility: 0.80, fallback: true },
        { id: 'dlnews',       name: 'DL News',      url: 'https://www.dlnews.com/arc/outboundfeeds/rss/',   tier: 'direct',   category: 'crypto',   credibility: 0.82, fallback: true },
        { id: 'sec-press',    name: 'SEC Press Releases', url: 'https://www.sec.gov/news/pressreleases.rss',tier: 'indirect', category: 'institution', credibility: 0.96 }
      ],
      snsAccounts: [
        { handle: 'WClementeIII',    tier: 'direct',      credibility: 0.92, note: 'On-chain analyst' },
        { handle: 'woonomic',        tier: 'direct',      credibility: 0.90, note: 'Willy Woo' },
        { handle: 'intocryptoverse', tier: 'direct',      credibility: 0.86, note: 'Benjamin Cowen' },
        { handle: '100trillionUSD',  tier: 'direct',      credibility: 0.78, note: 'PlanB / S2F' },
        { handle: 'glassnode',       tier: 'direct',      credibility: 0.93 },
        { handle: 'cryptoquant_com', tier: 'direct',      credibility: 0.90 },
        { handle: 'Santimentfeed',   tier: 'direct',      credibility: 0.86 },
        { handle: 'VitalikButerin',  tier: 'direct',      credibility: 0.95 },
        { handle: 'APompliano',      tier: 'stakeholder', credibility: 0.68 },
        { handle: 'saylor',          tier: 'stakeholder', credibility: 0.72, note: 'Michael Saylor / MSTR' },
        { handle: 'RaoulGMI',        tier: 'stakeholder', credibility: 0.78, note: 'Raoul Pal' },
        { handle: 'balajis',         tier: 'stakeholder', credibility: 0.74 },
        { handle: 'federalreserve',  tier: 'stakeholder', credibility: 0.98 },
        { handle: 'SECGov',          tier: 'stakeholder', credibility: 0.98 },
        { handle: 'CFTC',            tier: 'stakeholder', credibility: 0.96 }
      ]
    },

    KR: {
      name: 'South Korea',
      flag: 'KR',
      defaultOn: true,
      feeds: [
        { id: 'tokenpost',    name: '토큰포스트',         url: 'https://www.tokenpost.kr/rss',                 tier: 'direct',   category: 'crypto', credibility: 0.78 },
        { id: 'blockmedia',   name: '블록미디어',         url: 'https://www.blockmedia.co.kr/feed',            tier: 'direct',   category: 'crypto', credibility: 0.76 },
        { id: 'decenter',     name: '디센터',             url: 'https://www.decenter.kr/rss.xml',              tier: 'direct',   category: 'crypto', credibility: 0.80, fallback: true },
        { id: 'coindeskkorea',name: '코인데스크코리아',   url: 'https://www.coindeskkorea.com/rss/allArticle.xml', tier: 'direct', category: 'crypto', credibility: 0.82, fallback: true },
        { id: 'yonhap-econ',  name: '연합뉴스 경제',      url: 'https://www.yna.co.kr/rss/economy.xml',        tier: 'indirect', category: 'business', credibility: 0.92, fallback: true }
      ],
      snsAccounts: [
        { handle: 'FSC_Korea', tier: 'stakeholder', credibility: 0.96, note: '금융위원회' },
        { handle: 'BOK_Kr',    tier: 'stakeholder', credibility: 0.96, note: '한국은행' }
      ]
    },

    GLOBAL: {
      name: 'Global (English wire services)',
      flag: 'GL',
      defaultOn: true,
      feeds: [
        { id: 'bbc-biz',   name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', tier: 'indirect', category: 'business', credibility: 0.92 },
        { id: 'aljazeera', name: 'Al Jazeera',   url: 'https://www.aljazeera.com/xml/rss/all.xml',      tier: 'indirect', category: 'general',  credibility: 0.84 },
        { id: 'ap-top',    name: 'AP Top News',  url: 'https://feeds.apnews.com/apf-topnews',           tier: 'indirect', category: 'general',  credibility: 0.94, fallback: true }
      ],
      snsAccounts: [
        { handle: 'IMFNews',  tier: 'stakeholder', credibility: 0.96 },
        { handle: 'WorldBank',tier: 'stakeholder', credibility: 0.94 },
        { handle: 'BIS_org',  tier: 'stakeholder', credibility: 0.96 }
      ]
    },

    JP: {
      name: 'Japan',
      flag: 'JP',
      defaultOn: false,
      feeds: [
        { id: 'japantimes', name: 'Japan Times',    url: 'https://www.japantimes.co.jp/feed/',                                tier: 'indirect', category: 'general',  credibility: 0.86, fallback: true },
        { id: 'nhk-en',     name: 'NHK World',      url: 'https://www3.nhk.or.jp/nhkworld/en/news/feeds/nhkworld_en_all.xml', tier: 'indirect', category: 'general',  credibility: 0.90, fallback: true },
        { id: 'mainichi-en',name: 'Mainichi English', url: 'https://mainichi.jp/rss/etc/english.rss',                         tier: 'indirect', category: 'general',  credibility: 0.86, fallback: true }
      ],
      snsAccounts: [
        { handle: 'Bank_of_Japan_e', tier: 'stakeholder', credibility: 0.96 },
        { handle: 'fsa_JAPAN',       tier: 'stakeholder', credibility: 0.94 }
      ]
    },

    SG: {
      name: 'Singapore',
      flag: 'SG',
      defaultOn: false,
      feeds: [
        { id: 'cna-biz',      name: 'Channel News Asia Business', url: 'https://www.channelnewsasia.com/rssfeeds/8395744', tier: 'indirect', category: 'business', credibility: 0.86, fallback: true },
        { id: 'straits-biz',  name: 'Straits Times Business',     url: 'https://www.straitstimes.com/news/business/rss.xml', tier: 'indirect', category: 'business', credibility: 0.86, fallback: true }
      ],
      snsAccounts: [
        { handle: 'MAS_sg', tier: 'stakeholder', credibility: 0.96 }
      ]
    },

    UK: {
      name: 'United Kingdom',
      flag: 'UK',
      defaultOn: false,
      feeds: [
        { id: 'guardian-biz', name: 'Guardian Business', url: 'https://www.theguardian.com/uk/business/rss',   tier: 'indirect', category: 'business', credibility: 0.90 },
        { id: 'bbc-biz-uk',   name: 'BBC UK Business',   url: 'https://feeds.bbci.co.uk/news/business/rss.xml',tier: 'indirect', category: 'business', credibility: 0.92 }
      ],
      snsAccounts: [
        { handle: 'bankofengland', tier: 'stakeholder', credibility: 0.98 },
        { handle: 'TheFCA',        tier: 'stakeholder', credibility: 0.96 }
      ]
    },

    DE: {
      name: 'Germany',
      flag: 'DE',
      defaultOn: false,
      feeds: [
        { id: 'handelsblatt',   name: 'Handelsblatt Top',    url: 'https://www.handelsblatt.com/contentexport/feed/top-themen', tier: 'indirect', category: 'business', credibility: 0.88, fallback: true },
        { id: 'sueddeutsche',   name: 'Süddeutsche Wirtschaft', url: 'https://rss.sueddeutsche.de/rss/Wirtschaft',              tier: 'indirect', category: 'business', credibility: 0.86, fallback: true }
      ],
      snsAccounts: [
        { handle: 'bundesbank', tier: 'stakeholder', credibility: 0.97 },
        { handle: 'BaFin_Bund', tier: 'stakeholder', credibility: 0.95 }
      ]
    },

    CH: {
      name: 'Switzerland',
      flag: 'CH',
      defaultOn: false,
      feeds: []
    },

    NL: {
      name: 'Netherlands',
      flag: 'NL',
      defaultOn: false,
      feeds: []
    },

    UAE: {
      name: 'United Arab Emirates',
      flag: 'AE',
      defaultOn: false,
      feeds: []
    },

    IN: {
      name: 'India',
      flag: 'IN',
      defaultOn: false,
      feeds: [
        { id: 'livemint-money', name: 'LiveMint Money',     url: 'https://www.livemint.com/rss/money',           tier: 'indirect', category: 'business', credibility: 0.84, fallback: true },
        { id: 'bs-latest',      name: 'Business Standard',  url: 'https://www.business-standard.com/rss/latest.rss', tier: 'indirect', category: 'business', credibility: 0.84, fallback: true }
      ]
    },

    HK: {
      name: 'Hong Kong',
      flag: 'HK',
      defaultOn: false,
      feeds: [
        { id: 'scmp-biz',    name: 'SCMP Business',    url: 'https://www.scmp.com/rss/92/feed',     tier: 'indirect', category: 'business', credibility: 0.88, fallback: true },
        { id: 'scmp-hk',     name: 'SCMP Hong Kong',   url: 'https://www.scmp.com/rss/3/feed',      tier: 'indirect', category: 'general',  credibility: 0.88, fallback: true }
      ],
      snsAccounts: [
        { handle: 'HongKongSFC', tier: 'stakeholder', credibility: 0.94 },
        { handle: 'hkmagovhk',   tier: 'stakeholder', credibility: 0.95 }
      ]
    },

    CA: {
      name: 'Canada',
      flag: 'CA',
      defaultOn: false,
      feeds: [
        { id: 'globeandmail-biz', name: 'Globe and Mail Business', url: 'https://www.theglobeandmail.com/business/rss/', tier: 'indirect', category: 'business', credibility: 0.88, fallback: true },
        { id: 'finpost-investing',name: 'Financial Post Investing', url: 'https://financialpost.com/category/investing/feed', tier: 'indirect', category: 'business', credibility: 0.84, fallback: true }
      ]
    },

    AU: {
      name: 'Australia',
      flag: 'AU',
      defaultOn: false,
      feeds: [
        { id: 'abc-business', name: 'ABC Business', url: 'https://www.abc.net.au/news/feed/45910/rss.xml', tier: 'indirect', category: 'business', credibility: 0.88, fallback: true },
        { id: 'smh-biz',      name: 'SMH Business', url: 'https://www.smh.com.au/rss/business.xml',        tier: 'indirect', category: 'business', credibility: 0.86, fallback: true }
      ]
    },

    FR: {
      name: 'France',
      flag: 'FR',
      defaultOn: false,
      feeds: [
        { id: 'lesechos-marches', name: 'Les Echos Marchés', url: 'https://www.lesechos.fr/finance-marches/marches-financiers/rss.xml', tier: 'indirect', category: 'business', credibility: 0.88, fallback: true },
        { id: 'lemonde-econ',     name: 'Le Monde Économie', url: 'https://www.lemonde.fr/economie/rss_full.xml',                     tier: 'indirect', category: 'business', credibility: 0.88, fallback: true }
      ]
    },

    CN: {
      name: 'China',
      flag: 'CN',
      defaultOn: false,
      feeds: [
        { id: 'scmp-china', name: 'SCMP China', url: 'https://www.scmp.com/rss/321663/feed', tier: 'indirect', category: 'general', credibility: 0.82, fallback: true }
      ]
    },

    TR: {
      name: 'Turkey',
      flag: 'TR',
      defaultOn: false,
      feeds: [
        { id: 'hurriyet-eko', name: 'Hürriyet Ekonomi', url: 'https://www.hurriyet.com.tr/rss/ekonomi', tier: 'indirect', category: 'business', credibility: 0.72, fallback: true }
      ]
    },

    BR: {
      name: 'Brazil',
      flag: 'BR',
      defaultOn: false,
      feeds: [
        { id: 'valor-last', name: 'Valor Econômico', url: 'https://valor.globo.com/rss/last-news/feed.xml', tier: 'indirect', category: 'business', credibility: 0.84, fallback: true }
      ]
    }
  };

  var mediaTiers = {
    direct: [
      'coindesk','cointelegraph','decrypt','bitcoinist','cryptoslate','newsbtc',
      'theblock','blockworks','defiant','dlnews',
      'tokenpost','blockmedia','decenter','coindeskkorea'
    ],
    indirect: [
      'bbc-biz','bbc-biz-uk','aljazeera','ap-top','guardian-biz',
      'japantimes','nhk-en','mainichi-en',
      'cna-biz','straits-biz',
      'handelsblatt','sueddeutsche',
      'livemint-money','bs-latest',
      'scmp-biz','scmp-hk','scmp-china',
      'globeandmail-biz','finpost-investing',
      'abc-business','smh-biz',
      'lesechos-marches','lemonde-econ',
      'hurriyet-eko','valor-last',
      'yonhap-econ','sec-press'
    ]
  };

  var snsTiers = {
    direct: [
      'WClementeIII','woonomic','intocryptoverse','100trillionUSD',
      'glassnode','cryptoquant_com','Santimentfeed','VitalikButerin'
    ],
    stakeholder: [
      'RaoulGMI','APompliano','saylor','balajis',
      'federalreserve','SECGov','CFTC',
      'bankofengland','TheFCA',
      'bundesbank','BaFin_Bund',
      'Bank_of_Japan_e','fsa_JAPAN',
      'MAS_sg','HongKongSFC','hkmagovhk',
      'FSC_Korea','BOK_Kr',
      'IMFNews','WorldBank','BIS_org'
    ]
  };

  var institutions = [
    { id: 'sec',       abbrev: 'SEC',       fullName: 'U.S. Securities and Exchange Commission', country: 'US', feedUrl: 'https://www.sec.gov/news/pressreleases.rss' },
    { id: 'cftc',      abbrev: 'CFTC',      fullName: 'Commodity Futures Trading Commission',   country: 'US' },
    { id: 'treasury',  abbrev: 'US Treasury', fullName: 'U.S. Department of the Treasury',      country: 'US' },
    { id: 'fed',       abbrev: 'Fed',       fullName: 'Federal Reserve System',                  country: 'US' },
    { id: 'ofac',      abbrev: 'OFAC',      fullName: 'Office of Foreign Assets Control',        country: 'US' },
    { id: 'fincen',    abbrev: 'FinCEN',    fullName: 'Financial Crimes Enforcement Network',    country: 'US' },
    { id: 'doj',       abbrev: 'DOJ',       fullName: 'U.S. Department of Justice',              country: 'US' },
    { id: 'imf',       abbrev: 'IMF',       fullName: 'International Monetary Fund',             country: 'GLOBAL' },
    { id: 'worldbank', abbrev: 'World Bank',fullName: 'World Bank Group',                        country: 'GLOBAL' },
    { id: 'bis',       abbrev: 'BIS',       fullName: 'Bank for International Settlements',      country: 'GLOBAL' },
    { id: 'fsb',       abbrev: 'FSB',       fullName: 'Financial Stability Board',               country: 'GLOBAL' },
    { id: 'fatf',      abbrev: 'FATF',      fullName: 'Financial Action Task Force',             country: 'GLOBAL' },
    { id: 'fsc_kr',    abbrev: 'FSC',       fullName: '금융위원회 · Financial Services Commission (Korea)', country: 'KR' },
    { id: 'fss_kr',    abbrev: 'FSS',       fullName: '금융감독원 · Financial Supervisory Service (Korea)', country: 'KR' },
    { id: 'bok',       abbrev: 'BOK',       fullName: '한국은행 · Bank of Korea',                  country: 'KR' },
    { id: 'fsa_jp',    abbrev: 'FSA',       fullName: 'Financial Services Agency (Japan)',       country: 'JP' },
    { id: 'boj',       abbrev: 'BoJ',       fullName: 'Bank of Japan',                           country: 'JP' },
    { id: 'mas',       abbrev: 'MAS',       fullName: 'Monetary Authority of Singapore',         country: 'SG' },
    { id: 'fca',       abbrev: 'FCA',       fullName: 'Financial Conduct Authority (UK)',        country: 'UK' },
    { id: 'boe',       abbrev: 'BoE',       fullName: 'Bank of England',                         country: 'UK' },
    { id: 'ecb',       abbrev: 'ECB',       fullName: 'European Central Bank',                   country: 'EU' },
    { id: 'esma',      abbrev: 'ESMA',      fullName: 'European Securities and Markets Authority', country: 'EU' },
    { id: 'bafin',     abbrev: 'BaFin',     fullName: 'Federal Financial Supervisory Authority (Germany)', country: 'DE' },
    { id: 'pboc',      abbrev: 'PBoC',      fullName: "People's Bank of China",                  country: 'CN' },
    { id: 'sfc_hk',    abbrev: 'SFC',       fullName: 'Securities and Futures Commission (Hong Kong)', country: 'HK' },
    { id: 'hkma',      abbrev: 'HKMA',      fullName: 'Hong Kong Monetary Authority',            country: 'HK' },
    { id: 'vara',      abbrev: 'VARA',      fullName: 'Virtual Assets Regulatory Authority (Dubai)', country: 'UAE' }
  ];

  // Flat credibility map keyed by feed id or SNS handle.
  var credibility = {
    // Wire services / mainstream
    'ap-top': 0.94, 'bbc-biz': 0.92, 'bbc-biz-uk': 0.92,
    'aljazeera': 0.84, 'guardian-biz': 0.90,
    'japantimes': 0.86, 'nhk-en': 0.90, 'mainichi-en': 0.86,
    'handelsblatt': 0.88, 'sueddeutsche': 0.86,
    'cna-biz': 0.86, 'straits-biz': 0.86,
    'scmp-biz': 0.88, 'scmp-hk': 0.88, 'scmp-china': 0.82,
    'globeandmail-biz': 0.88, 'finpost-investing': 0.84,
    'abc-business': 0.88, 'smh-biz': 0.86,
    'lesechos-marches': 0.88, 'lemonde-econ': 0.88,
    'livemint-money': 0.84, 'bs-latest': 0.84,
    'hurriyet-eko': 0.72, 'valor-last': 0.84,
    'yonhap-econ': 0.92,

    // Crypto-native
    'coindesk': 0.90, 'cointelegraph': 0.80, 'decrypt': 0.82,
    'bitcoinist': 0.65, 'cryptoslate': 0.74, 'newsbtc': 0.62,
    'theblock': 0.88, 'blockworks': 0.84, 'defiant': 0.80, 'dlnews': 0.82,
    'tokenpost': 0.78, 'blockmedia': 0.76, 'decenter': 0.80, 'coindeskkorea': 0.82,

    // Institutions
    'sec-press': 0.96,

    // SNS — direct
    'WClementeIII': 0.92, 'woonomic': 0.90, 'intocryptoverse': 0.86,
    '100trillionUSD': 0.78, 'glassnode': 0.93, 'cryptoquant_com': 0.90,
    'Santimentfeed': 0.86, 'VitalikButerin': 0.95,

    // SNS — stakeholder
    'RaoulGMI': 0.78, 'APompliano': 0.68, 'saylor': 0.72, 'balajis': 0.74,
    'federalreserve': 0.98, 'SECGov': 0.98, 'CFTC': 0.96,
    'bankofengland': 0.98, 'TheFCA': 0.96,
    'bundesbank': 0.97, 'BaFin_Bund': 0.95,
    'Bank_of_Japan_e': 0.96, 'fsa_JAPAN': 0.94,
    'MAS_sg': 0.96, 'HongKongSFC': 0.94, 'hkmagovhk': 0.95,
    'FSC_Korea': 0.96, 'BOK_Kr': 0.96,
    'IMFNews': 0.96, 'WorldBank': 0.94, 'BIS_org': 0.96
  };

  window.SourcesExtended = {
    countries: countries,
    mediaTiers: mediaTiers,
    snsTiers: snsTiers,
    institutions: institutions,
    credibility: credibility
  };
})();
