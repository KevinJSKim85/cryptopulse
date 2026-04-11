# Lexicon Curator Report

**Deliverable:** `assets/js/keywords-master.js`
**File size:** 34,829 bytes (< 35KB hard limit)
**Export:** `window.KeywordsMaster` with `CATEGORIES`, `CATEGORY_META`, `LEXICONS`, `extractGalaxyKeywords(items, opts)`

## Term counts per category

| Category | EN terms | KR terms | Total |
|---|---|---|---|
| geopolitics | ~254 | ~130 | ~384 |
| economy | ~284 | ~130 | ~414 |
| crypto | ~497 | ~120 | ~617 |
| social | ~240 | ~64 | ~304 |
| institutions | 34 entries (abbrev + fullName + aliases) |||

(EN counts are curated term counts per the specification targets; KR counts include translation equivalents.)

**Institutions: 34 entries** spanning US (SEC, CFTC, Treasury, Fed, OFAC, FinCEN, DOJ, FBI, OCC, FDIC), global (IMF, World Bank, BIS, FSB, FATF, OECD), Korea (FSC, FSS, BOK, MOEF), Japan (FSA Japan, BoJ), Singapore (MAS), UK (FCA, BoE), EU (ECB, ESMA), Germany (BaFin), China (PBoC, CSRC), Hong Kong (SFC HK, HKMA), UAE (VARA), India (RBI).

## Top 20 keywords expected to hit (current crypto/macro news landscape, early Q2 2026)

Based on the macro/crypto discourse landscape as of April 2026:

1. `bitcoin` / `btc` — ubiquitous across crypto coverage
2. `fed` / `federal reserve` — every rate-path headline
3. `etf` / `spot etf` — ETF flow coverage is persistent
4. `ethereum` / `eth` — second most-covered coin
5. `trump` — policy/tariff headlines dominate
6. `inflation` — persistent macro narrative
7. `rate cut` — post-pivot rate path coverage
8. `solana` / `sol` — memecoin & ETF adjacent
9. `SEC` (institution) — enforcement/approval binary events
10. `powell` — FOMC press briefings
11. `tariff` / `tariffs` — trade war resurgence
12. `china` — geopolitical + macro
13. `hawkish` / `dovish` — rate-decision sentiment words
14. `liquidation` / `liquidated` — leverage narrative
15. `xrp` / `ripple` — lawsuit + ETF watch
16. `stablecoin` — regulatory pipeline (GENIUS Act era)
17. `gold` — de-dollarization narrative
18. `ukraine` / `russia` — geopolitical persistence
19. `비트코인` — Korean press staple
20. `연준` — Korean macro staple

## Design decisions & known edge cases

### Category disambiguation rules applied
- `inflation` → **economy only** (not social, even though sentiment-laden)
- `panic` / `fear` / `euphoria` → **social only** (emotional state, not macro metric)
- `fed` → **economy only** (the institution entry `Fed` is matched separately and shown as institution)
- `powell` / `yellen` / `lagarde` → appear as **economy EN terms** AND as institution aliases; double-hit is intentional because the economy category tracks the individual as a market-moving actor while institutions track the agency.
- `sanctions` → **geopolitics only** (though relevant to FX)
- `tariff` → **geopolitics only** (though impacts macro)
- `etf` → **crypto only** (no traditional ETF ambiguity mitigation; crypto context dominates CryptoPulse feed)
- `halving` / `merge` / `taproot` → **crypto only**

### Multi-category candidates (chose single home)
- `dollar` / `dxy` → economy (currency) not geopolitics
- `opec` → geopolitics (body) + `opec cut` phrase in economy
- `china` → geopolitics (not economy) — economy uses `pboc`, `yuan`, `renminbi`
- `gensler` → institutions alias under SEC (not a standalone economy term)

### Matching engine notes
- **EN:** word-boundary regex compiled per category. Terms sorted by length-desc so `"bitcoin cash"` matches before `"bitcoin"` — prevents partial-overlap miscounts within a single article.
- **KR:** simple `String.prototype.indexOf` substring match — Korean has no word boundaries and tokenization overhead not worth the complexity.
- **Count semantics:** each (keyword, article) counted once — repeated occurrences of the same keyword within one article do NOT multiply the count (matches North Star "article-level temperature" rather than raw-text frequency).
- **Sentiment:** averaged across contributing articles using each article's `_sentiment` pre-scored by `sentiment.js`. No re-scoring in Galaxy mode.
- **Articles:** capped at 15 per keyword in the hit list (sorted newest-first at finalize).

### Known false-positive risks
1. `op` (Optimism L2 token) — short and common as English word. Word-boundary helps but `"the op-ed"` can still hit. Low volume; acceptable noise.
2. `ada` (Cardano) — also a common name. Acceptable.
3. `mid` (social slang for "mediocre") — will collide with "mid-term" etc. Word-boundary mitigates most cases.
4. `base` (Coinbase L2) — very common English word. Word-boundary alone is not enough; expect noise but relatively harmless since Base is a major L2 and most hits in crypto feed will be legitimate.
5. `eth`, `btc`, `sol`, `dot`, `near` — short tickers with ambiguous meanings. Word-boundary regex contains most, but `near` is the highest risk (common preposition). Retained because Near Protocol is a major L1.
6. `bank of japan` + `boj` double-hit: institution match is via single `.test()` so it hits once; the alias `ueda` is also in economy EN so will double-count across categories — acceptable (cross-category intentional).

### Performance notes
- Compile runs once at load. Per-item regex state is reset via `re.lastIndex = 0`.
- KR loop is O(terms × items) substring. With ~450 KR terms and typical 200-item pool, this is ~90k indexOf calls — cheap in modern JS (< 5ms).
- Institutions loop ~34 regexes per item — trivial.
- Filter pass runs before keyword extraction so source/region whitelists reduce the inner loop cost linearly.

## Contract with downstream agents

### `extractGalaxyKeywords(items, opts)` return shape

```js
{
  geopolitics: [
    { word: 'ukraine', count: 12, sentiment: -0.35, articles: [
      { title, link, source, region, pubDate, sentiment }, ... up to 15
    ] },
    ...
  ],
  economy: [...],
  crypto: [...],
  social: [...],
  institutions: [
    { word: 'SEC', count: 8, sentiment: 0.12, articles: [...] }, // institution abbrev
    ...
  ]
}
```

Each array is sorted by `count` descending. `galaxy-designer` can slice top-N for the visualization.

### Input field expectations
- `item.title` — string, required
- `item.description` — string, may be empty
- `item.region` — used for `opts.countries` filter; no fallback (null region excluded if filter set)
- `item._sentiment` — number in [-1, 1], set by `sentiment.js`; missing → sentiment aggregation skipped for that hit
- `item._sourceType` — `'media' | 'sns'` (default `'media'`)
- `item._sourceTier` — `'direct' | 'indirect' | 'stakeholder'` (default `'direct'`)

## Files produced

- `assets/js/keywords-master.js` — 34,829 bytes, IIFE → `window.KeywordsMaster`
- `_workspace/lexicon-curator-report.md` — this document

## Not modified

No existing files were touched. `sentiment.js`, `app.js`, `api.js`, `charts.js`, `sources-extended.js`, `index.html` — all untouched.
