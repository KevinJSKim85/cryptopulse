(function () {
  'use strict';

  // English lexicon
  const POS_EN = [
    'surge','surges','surged','rally','rallies','rallied','bull','bullish','breakout','breakthrough',
    'adoption','approve','approval','approved','etf','inflow','inflows','accumulate','accumulation',
    'soar','soared','jump','jumps','gain','gains','rise','rises','rising','pump','milestone','launch',
    'upgrade','institutional','record','high','boom','outperform','beat','beats','green','up','upward',
    'positive','optimistic','optimism','confidence','strong','strength','recover','recovery','support',
    'bottomed','reversal','integration','partnership','expansion','moon','mooning','bull run','bullrun',
    'higher high','higher low','squeeze','short squeeze','reclaim','reclaimed','bid','uptrend','uptrend',
    'diamond hands','rotation','follow-through','follow through','break above','oversold bounce','bounce',
    'upside','capitulation low','risk-on','risk on','fresh highs','fresh high','trend reversal'
  ];
  const NEG_EN = [
    'crash','crashed','dump','dumped','bear','bearish','fall','fallen','decline','declined','drop','dropped',
    'plunge','plunged','reject','rejected','rejection','fud','hack','hacked','exploit','exploited','fraud',
    'lawsuit','ban','banned','outflow','outflows','liquidation','liquidate','sell-off','selloff','plummet',
    'fear','panic','collapse','red','down','downward','negative','pessimistic','weakness','weak','loss','losses',
    'warning','warn','risk','concerns','concern','crackdown','suspend','suspended','delist','delisted','bankrupt',
    'paper hands','rekt','rug','rug pull','rugpull','depeg','depegged','breakdown','lower low','top signal',
    'topsignal','capitulation','capitulate','washout','sell pressure','distribution','unwind','slump','tumble',
    'bloodbath','dead cat bounce','overhang','stress','insolvency','margin call','liquidity crunch'
  ];
  // Korean lexicon
  const POS_KR = [
    '상승','급등','반등','돌파','강세','호재','승인','매수','상향','폭등','최고가','신고가','낙관','호조','상한',
    '회복','확대','기대','수용','채택','투자','유입','긍정','강한','돌입','진입','목표가','신규상장','상장',
    '활성','성장','급증','도입','출시','제휴','협력','파트너십','상향조정','강세장','랠리','급반등','숏커버',
    '익절','저가매수','추세전환','상방','상방돌파','지지선','돌파매수','매집','매수세','기관매수','신고점',
    '강반등','반전','회복세','급매수','숏스퀴즈'
  ];
  const NEG_KR = [
    '하락','급락','폭락','약세','악재','거부','매도','하향','반락','저점','최저','비관','부진','충격','규제',
    '해킹','사기','소송','제재','파산','경고','우려','공포','손실','패닉','매물','감소','유출','위기','부담',
    '불안','취약','철회','지연','중단','정지','제한','하향조정','약세장','디레버리지','청산','공포장',
    '패닉셀','손절','저항선','상투','상투신호','폭락장','투매','매도세','급매도','추락','무너짐','하방',
    '하방이탈','추세하락','역배열','약세전환','급락세','리스크오프','부도','디페그'
  ];
  const NEGATION_EN = [
    'not','no','never','without','hardly',"isn't","aren't","wasn't","weren't","dont","don't","cannot","can't"
  ];
  const THEME_LEXICONS = {
    macro: {
      pos: [
        'rate cut','cuts rates','dovish','disinflation','cooling inflation','soft landing','liquidity','stimulus',
        'yield falls','yields fall','weaker dollar','risk-on','lower rates','easing','qe','supportive policy',
        'lower treasury yields','cooler cpi','cooler pce','growth surprise','better payrolls'
      ],
      neg: [
        'hawkish','hot cpi','sticky inflation','higher yields','yield spike','tightening','quantitative tightening',
        'strong dollar','recession','stagflation','rate hike','higher for longer','hard landing','liquidity drain',
        'bond selloff','treasury selloff','rising real yields','payroll shock','inflation surges'
      ]
    },
    geo: {
      pos: [
        'ceasefire','truce','peace talks','de-escalation','diplomatic breakthrough','shipping resumes',
        'supply normalizes','sanctions relief','talks resume','risk easing'
      ],
      neg: [
        'war','missile','airstrike','strike','escalation','sanctions','oil shock','shipping attack','blockade',
        'strait of hormuz','red sea','taiwan tension','troops','retaliation','conflict widens','drone attack',
        'tariff escalation','energy shock'
      ]
    }
  };
  const DRIVER_TERMS = {
    macro: [
      { key: 'rates', terms: ['rate cut','rate hike','higher rates','lower rates','fed','fomc','hawkish','dovish'] },
      { key: 'inflation', terms: ['inflation','cpi','pce','disinflation','sticky inflation'] },
      { key: 'yields', terms: ['yield','yields','treasury','bond selloff','real yields'] },
      { key: 'dollar', terms: ['dollar','dxy','weaker dollar','strong dollar'] },
      { key: 'growth', terms: ['gdp','recession','soft landing','hard landing','payroll','jobs'] },
      { key: 'liquidity', terms: ['liquidity','stimulus','qe','tightening','qt'] }
    ],
    geo: [
      { key: 'oil', terms: ['oil','brent','crude','energy shock'] },
      { key: 'war', terms: ['war','missile','airstrike','troops','retaliation'] },
      { key: 'shipping', terms: ['shipping','red sea','strait of hormuz','blockade'] },
      { key: 'sanctions', terms: ['sanctions','tariff','export controls','sanctions relief'] },
      { key: 'asia risk', terms: ['taiwan','south china sea','china tension'] },
      { key: 'de-escalation', terms: ['ceasefire','truce','peace talks','de-escalation'] }
    ]
  };

  // Entity / keyword targets (deduped, case-insensitive for EN)
  const ENTITIES = [
    'bitcoin','btc','ethereum','eth','solana','sol','xrp','ripple','usdt','tether','usdc','binance','coinbase',
    'etf','sec','fed','powell','halving','defi','nft','cbdc','stablecoin','layer 2','l2','altcoin','memecoin',
    'trump','blackrock','grayscale','mining','miner','whale','on-chain','futures','options','liquidation',
    '비트코인','이더리움','솔라나','리플','테더','거래소','업비트','빗썸','달러','금리','연준','현물','채굴',
    '알트코인','김치프리미엄','에어드랍','스테이블코인','메이저코인','상장','디파이'
  ];

  function escapeRegex(str) {
    return str.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
  }

  function normalizedLower(text) {
    return String(text || '').toLowerCase().replace(/[’']/g, '\'');
  }

  function hasNegation(prefix) {
    const tail = prefix.trim().split(/\s+/).slice(-3).join(' ');
    return NEGATION_EN.some((term) => new RegExp('\\b' + escapeRegex(term) + '\\b').test(tail));
  }

  function countEnglishTerms(lower, words, polarity) {
    let pos = 0;
    let neg = 0;
    words.forEach((w) => {
      const re = new RegExp('\\b' + escapeRegex(w) + '\\b', 'g');
      let match;
      while ((match = re.exec(lower))) {
        const negated = hasNegation(lower.slice(Math.max(0, match.index - 32), match.index));
        if (polarity === 'pos') {
          if (negated) neg++;
          else pos++;
        } else {
          if (negated) pos++;
          else neg++;
        }
      }
    });
    return { pos, neg };
  }

  function countKoreanTerms(text, words) {
    let count = 0;
    words.forEach((w) => {
      const m = text.match(new RegExp(escapeRegex(w), 'g'));
      if (m) count += m.length;
    });
    return count;
  }

  function scoreText(text) {
    if (!text) return { score: 0, pos: 0, neg: 0, total: 0 };
    const lower = normalizedLower(text);
    let pos = 0, neg = 0;
    const englishPos = countEnglishTerms(lower, POS_EN, 'pos');
    const englishNeg = countEnglishTerms(lower, NEG_EN, 'neg');
    pos += englishPos.pos + englishNeg.pos;
    neg += englishPos.neg + englishNeg.neg;
    pos += countKoreanTerms(text, POS_KR);
    neg += countKoreanTerms(text, NEG_KR);
    const total = pos + neg;
    const score = total ? (pos - neg) / total : 0;
    return { score, pos, neg, total };
  }

  function scoreThemeText(text, theme) {
    const lexicon = THEME_LEXICONS[theme];
    if (!lexicon || !text) return { score: 0, pos: 0, neg: 0, total: 0 };
    const lower = normalizedLower(text);
    const posHits = countEnglishTerms(lower, lexicon.pos, 'pos');
    const negHits = countEnglishTerms(lower, lexicon.neg, 'neg');
    const pos = posHits.pos + negHits.pos;
    const neg = posHits.neg + negHits.neg;
    const total = pos + neg;
    const score = total ? (pos - neg) / total : 0;
    return { score, pos, neg, total };
  }

  function aggregate(items) {
    if (!items || !items.length) return { score: 0, pos: 0, neg: 0, temp: 50, items: [] };
    let pos = 0, neg = 0, totalScore = 0, scored = 0;
    items.forEach((it) => {
      const s = scoreText((it.title || '') + ' ' + (it.description || ''));
      pos += s.pos; neg += s.neg;
      if (s.total > 0) { totalScore += s.score; scored++; }
      it._sentiment = s.score;
    });
    const avg = scored ? totalScore / scored : 0;
    // Map [-1..1] -> [0..100] with a mild flattening so readings aren't binary
    const temp = Math.max(0, Math.min(100, Math.round(50 + avg * 45)));
    return { score: avg, pos, neg, temp, items };
  }

  function extractKeywords(items, top = 28) {
    const freq = new Map();
    items.forEach((it) => {
      const text = ((it.title || '') + ' ' + (it.description || ''));
      const lower = text.toLowerCase();
      ENTITIES.forEach((e) => {
        const isAscii = /^[\x00-\x7f\s]+$/.test(e);
        let count;
        if (isAscii) {
          const re = new RegExp('\\b' + escapeRegex(e.toLowerCase()) + '\\b', 'g');
          const m = lower.match(re);
          count = m ? m.length : 0;
        } else {
          const m = text.match(new RegExp(escapeRegex(e), 'g'));
          count = m ? m.length : 0;
        }
        if (count > 0) {
          const cur = freq.get(e) || { count: 0, pos: 0, neg: 0 };
          cur.count += count;
          const s = it._sentiment || 0;
          if (s > 0.08) cur.pos += count;
          else if (s < -0.08) cur.neg += count;
          freq.set(e, cur);
        }
      });
    });
    return Array.from(freq.entries())
      .map(([w, v]) => ({ word: w, ...v, sentiment: v.pos - v.neg }))
      .sort((a, b) => b.count - a.count)
      .slice(0, top);
  }

  function extractThemeDrivers(items, theme, top = 6) {
    const groups = DRIVER_TERMS[theme] || [];
    const ranked = groups.map((group) => {
      let count = 0;
      let pos = 0;
      let neg = 0;
      (items || []).forEach((it) => {
        const text = normalizedLower((it.title || '') + ' ' + (it.description || ''));
        let matches = 0;
        group.terms.forEach((term) => {
          const re = new RegExp('\\b' + escapeRegex(normalizedLower(term)) + '\\b', 'g');
          const found = text.match(re);
          if (found) matches += found.length;
        });
        if (!matches) return;
        count += matches;
        const score = it._themeScore != null
          ? it._themeScore
          : (it._sentiment != null
            ? it._sentiment
            : scoreThemeText((it.title || '') + ' ' + (it.description || ''), theme).score);
        if (score > 0.08) pos += matches;
        else if (score < -0.08) neg += matches;
      });
      return { key: group.key, count, pos, neg, sentiment: pos - neg };
    }).filter((entry) => entry.count > 0);
    return ranked.sort((a, b) => b.count - a.count).slice(0, top);
  }

  window.Sentiment = { scoreText, scoreThemeText, aggregate, extractKeywords, extractThemeDrivers };
})();
