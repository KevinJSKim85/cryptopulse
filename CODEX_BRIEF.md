# CRYPTOPULSE — Codex Handoff Brief

> Paste this file's path to Codex (or the whole contents) and ask it to run a
> full debugging + improvement pass. This document is the single source of
> truth for the project's intent, architecture, feature list, and known
> limitations.

---

## 0. One-line summary

A single-page, zero-build crypto market-intelligence dashboard that fuses
live price data, bilingual (KR/EN) news sentiment, curated X (Twitter)
forecaster accounts, and a composite technical + sentiment + flow forecast —
all from free, public endpoints, running entirely in the browser.

---

## 1. Original user requirements (verbatim intent)

The user asked for a daily crypto-market "at-a-glance" dashboard with the
following non-negotiable requirements:

1. Track the most credible / highest-accuracy crypto forecasters and media.
2. Show **Korean vs U.S. news temperature** side-by-side (sentiment heat),
   because gap between the two leads/lags price moves.
3. Visualize **news sentiment impact on price** directly.
4. Show **top news keywords** via color + visual weight.
5. Use **free APIs** for charts (no paid keys).
6. Include **BTC, SOL, USDT, XRP** and other hot indicators.
7. **Most important:** show the **correlation between SNS sentiment and news
   sentiment**, over adjustable windows.
8. Include **forecast** functionality (probabilistic, transparent methodology).
9. Design must **NOT look AI-generated** — target is a Bloomberg / TradingView
   market terminal aesthetic, not a consumer app.
10. **Responsive** for tablet / laptop / desktop (mobile < 760px is explicitly
    out of scope).
11. **Times in the user's local timezone**, with TZ label.
12. **Adjustable data windows** per panel (6H / 12H / 24H / 48H / 7D / ALL for
    news-dependent panels, 24H / 7D / 14D / 30D for correlation panel).
13. **Per-panel methodology tooltip** on hover so any viewer can audit how
    each number was computed.
14. **Keyword click → popup** listing the exact articles feeding that chip,
    colored by sentiment. Popup must NOT move with the mouse (user needs to
    be able to scroll it); closes via `×`, outside-click, or ESC.
15. **Global refresh button** prominently in the header.
16. **Chart price must be legible** both in the chart itself (right price
    scale + crosshair labels) and in a static overlay on the chart (so the
    number is always readable even before hovering).

---

## 2. File layout

```
CryptoDashboard/
├── CODEX_BRIEF.md              ← this file
├── index.html                  ← single-page shell, all panels declared here
├── .claude/launch.json         ← preview server (python -m http.server 8765)
└── assets/
    ├── css/styles.css          ← all styling, ~750 lines, dark terminal theme
    └── js/
        ├── sentiment.js        ← bilingual lexicon, scoring, keyword extraction
        ├── api.js              ← CoinGecko / Binance / alternative.me / RSS / nitter
        ├── charts.js           ← lightweight-charts + Chart.js + SVG gauge
        └── app.js              ← state, renderers, event wiring, tooltips, orchestration
```

**No build step.** Scripts are loaded via `<script>` tags in order:
`sentiment.js` → `api.js` → `charts.js` → `app.js`. Vendors come from CDN:
`lightweight-charts@4.2.0` and `chart.js@4.4.1`. Fonts: `Inter` + `JetBrains Mono`
from Google Fonts.

Run locally: `python3 -m http.server 8765 --directory CryptoDashboard` then
open `http://localhost:8765`. Or use the preview configured in
`.claude/launch.json` (name: `crypto-dashboard`).

---

## 3. Architecture overview

### 3.1 Data flow

```
┌──────────────┐   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐
│  CoinGecko   │   │   Binance    │   │ alternative  │   │   RSS feeds  │
│ (markets,    │   │ (klines,     │   │ (Fear&Greed) │   │  (news, X)   │
│  trending)   │   │  volume)     │   │              │   │              │
└──────┬───────┘   └──────┬───────┘   └──────┬───────┘   └──────┬───────┘
       │                  │                  │                  │
       └──────────────────┴──────────────────┴──────────────────┘
                                  │
                          ┌───────▼────────┐
                          │     api.js     │  ← fetch + CORS fallback + timeout
                          └───────┬────────┘
                                  │
                          ┌───────▼────────┐
                          │   app.js       │  ← state machine
                          │ ┌────────────┐ │
                          │ │   state    │ │
                          │ └─────┬──────┘ │
                          └───────┼────────┘
                                  │
              ┌───────────────────┼───────────────────┐
              │                   │                   │
      ┌───────▼──────┐    ┌───────▼──────┐    ┌───────▼──────┐
      │ sentiment.js │    │   charts.js  │    │ DOM renders  │
      │  (scoring)   │    │  (render)    │    │  (panels)    │
      └──────────────┘    └──────────────┘    └──────────────┘
```

### 3.2 State shape (`app.js`)

```js
state = {
  markets: [],        // CoinGecko markets for 8 coins with sparkline
  klines: [],         // Binance klines for main chart (current symbol + tf)
  corrKlines: [],     // Binance klines cached per correlation window
  _corrCacheKey,      // invalidates corrKlines when window changes
  news: [],           // merged US+KR news, scored in-place with _sentiment
  fng: [],            // Fear & Greed 30-day history
  global: null,       // CoinGecko global metrics
  trending: null,     // CoinGecko trending (7 coins)
  xFeed: null,        // { accounts: [{account,posts,source}], posts, liveCount, totalAccounts }
  symbol: 'BTCUSDT',
  tf: '4h',
  corrWindow: '14d',  // '24h'|'7d'|'14d'|'30d'
  newsWindowH: 24,    // 0|6|12|24|48|168 (hours); 0 = all
  usAgg: null,        // aggregated US sentiment
  krAgg: null,        // aggregated KR sentiment
  snsAgg: null,       // aggregated X sentiment (weighted by account credibility)
  kwMap: new Map()    // keyword → matching articles, for the click popup
}
```

### 3.3 Refresh cadence

| Loader      | Cadence     | Notes                                          |
|-------------|-------------|------------------------------------------------|
| `loadAll`   | 2 min       | markets, global, trending, FnG, news           |
| `loadChart` | 1 min       | BTCUSDT klines at current TF                   |
| `loadSns`   | 5 min       | X posts (nitter mirrors are flaky, keep slow)  |
| Clock       | 1 s         | local display only, no network                 |

Global REFRESH button in header runs all three concurrently with a spin
animation.

---

## 4. Panel-by-panel feature list

> Every bullet here is user-requested intent. **Do not remove features** —
> if something looks redundant, it is probably redundant *on purpose* because
> the user asked for belt-and-braces redundancy.

### 4.1 Header

- Brand mark (animated conic gradient ring), title `CRYPTO**PULSE**`, tagline.
- **LIVE status pill** with pulsing dot (not decorative — should reflect
  actual loader health; currently always green — improvement opportunity).
- **Dual clock**: user's local TZ + UTC, both with `tz-badge` labels. TZ is
  auto-detected via `Intl.DateTimeFormat().resolvedOptions().timeZone` and
  mapped to friendly abbreviations (KST / JST / ET / PT / CET / …) via a
  lookup table in `app.js` → `TZ_ABBR_OVERRIDE`.
- **REFRESH button**: green, explicit, top-center. Intent: "I want to re-pull
  everything right now without waiting for the interval."
- **Global metrics inline**: Global MCAP, 24H VOL, BTC dominance. Sourced
  from CoinGecko `/global`.

### 4.2 Ticker row (5 cards)

- BTC / ETH / SOL / XRP / USDT — hardcoded order (user explicitly asked
  for these five).
- Each card: symbol, name, current price, 24h change %, market cap, 7d
  sparkline. Up/down color on left border, change text, and sparkline stroke.
- Sparklines are SVG paths generated in `charts.renderSparkline` with a
  linear gradient fill.

### 4.3 PRICE CHART panel

- Symbol dropdown (BTC / ETH / SOL / XRP / BNB).
- **Timeframe switch**: 15m / 1H / 4H / 1D / 1W (default 4H).
- `lightweight-charts` candlestick + volume histogram.
- **Right price scale** — must be visible and legible. Custom
  `localization.priceFormatter` so prices show as `$72,873` instead of
  `72873.00`.
- **Crosshair labels** on both axes — `labelVisible: true`, dark background.
- **Chart overlay** (top-left of chart area): shows symbol, current price
  in 26px mono, 24h change (▲/▼ with abs and %), and `H xx / L yy` 24h range.
  **This overlay is critical** — the user explicitly said "the most
  important price must be visible both in the table and on hover". The
  overlay guarantees price visibility even if the library's price scale
  fails to render.
- **Indicator strip** below the chart: RSI(14) / MA50 / MA200 / VOL(24h) /
  Volatility. RSI colored by zone (>70 red, <30 green). MA50/MA200 colored
  green if price is above, red if below.

### 4.4 FEAR & GREED panel

- Source: `alternative.me/fng` (free, no key, 30-day history).
- Half-circle SVG gauge hand-drawn in `charts.renderFngGauge` with 4
  colored arcs + ticks + needle.
- Value in big mono below the gauge.
- Classification text in panel-sub with the data date (e.g. `EXTREME FEAR · 10/04`).
- 14-day history bar strip below the gauge.
- **Hover**: the entire `.fng-wrap` is bound to show the methodology tooltip
  (in addition to the `i` button on the label).

### 4.5 NEWS TEMPERATURE panel

- US / KR "temperature" bars on a gradient (red → yellow → green).
- Each row: region flag badge, region label, temperature in degrees, filled
  bar, `N bullish · M bearish · K articles` meta line.
- **GAP** indicator at the bottom: `KR − US` temperature, colored green if
  KR > US by 8+°, red if the other way, yellow otherwise.
- **Windowed**: obeys the global `newsWindowH` state set from the KEYWORD
  HEATMAP panel head.
- Panel sub updates in real time: `last 24h · 65 articles · 23:58 KST`.

### 4.6 SNS × NEWS × PRICE CORRELATION panel

- **Adjustable window switch**: 24H / 7D / 14D / 30D (default 14D).
- For `24H`: 24 hourly buckets, social = **news-volume z-score** (because
  FnG is daily so it's flat in hourly mode).
- For `7D/14D/30D`: daily buckets, social = Fear & Greed normalized to
  `[-1, 1]`.
- Chart.js line chart with 3 datasets: news (cyan), social (purple dashed),
  BTC price (yellow on secondary y-axis).
- Below the chart: `CORR(News, Price)`, `CORR(Social, Price)`,
  `CORR(News, Social)`, and `LEAD/LAG` (±3 bucket cross-correlation,
  reports `NEWS LEADS n` / `PRICE LEADS n` / `SYNC`).
- `corrKlines` are fetched separately from `state.klines` and cached by
  window key so switching timeframes on the main chart doesn't corrupt
  the correlation.

### 4.7 SNS PULSE · X panel

- **12 curated accounts** in `api.js → X_ACCOUNTS`, weighted by forecast
  credibility (0.65 – 0.95). Selection: @woonomic, @WClementeIII,
  @intocryptoverse, @100trillionUSD, @RaoulGMI, @APompliano, @saylor,
  @balajis, @glassnode, @cryptoquant_com, @Santimentfeed, @VitalikButerin.
- **Data source**: nitter RSS via `rss2json` → `allorigins` fallback
  chain, across 5 nitter mirrors (`nitter.net`, `nitter.privacydev.net`,
  `nitter.poast.org`, `nitter.1d4.us`, `nitter.kavin.rocks`). Each account
  has a hard 8-second timeout so the panel never blocks.
- **Header metrics**: aggregate temperature °, total posts, `n/12 LIVE`
  status badge (green if all live, yellow if partial, red if offline).
- **Tracked accounts column**: per-account handle, name + tag, temperature
  in mono. Offline accounts show `—` and are dimmed.
- **Trending X keywords column**: same chip style as news heatmap,
  extracted from post text via the bilingual lexicon.
- **Latest posts column**: up to 24 posts with per-post sentiment coloring
  (green/red/neutral left border + gradient background).
- **SNS aggregate feeds into the forecast**: the sentiment component is
  `0.45·news + 0.35·FnG + 0.20·SNS` (see §4.9).
- **Known limitation**: nitter mirrors are volunteer-run and frequently
  rate-limited or down. The panel degrades gracefully to an "offline
  watchlist" view. If Codex can find a more reliable free auth-less path
  to X data that's an improvement opportunity — but do NOT add a paid API
  without asking.

### 4.8 KEYWORD HEATMAP panel

- Extracted entities (coins, people, events, KR tickers) counted across
  the most recent news items in the current news window.
- **Chip size** = frequency (`11px + freq/max × 11px`).
- **Chip color** = aggregated sentiment of articles containing that keyword
  (green / red / neutral).
- **Master news-window switch** lives in this panel's header:
  `6H / 12H / 24H / 48H / 7D / ALL`. Default 24H. This switch controls
  the `newsWindowH` state which is consumed by NEWS TEMPERATURE, KEYWORD
  HEATMAP, NEWS FEED, and FORECAST ENGINE (all news-dependent panels stay
  in sync).
- **Keyword click** opens a popup (not hover — intentional, because the
  user needs to scroll through the list):
  - Shows `keyword` + `n↑ / m↓ / total` stats.
  - Lists up to 12 matching articles with strong sentiment coloring
    (3px left border + translucent tinted background).
  - Close via `×` button, outside-click, or ESC key.
  - Does **not** follow the mouse; positioned once at click location,
    flipped to stay on-screen.

### 4.9 NEWS FEED panel

- **Two columns always visible** — no tabs. US on the left, KR on the right.
  User explicitly requested the 2-column layout because tabs hid one side.
- Each column header: region flag, region label, `N · p↑ q↓` stats.
- Each news item:
  - 3px left border (strong, not subtle) in the sentiment color.
  - Gradient background tint in the sentiment color.
  - Title, source, absolute time with TZ badge (`14:37 KST`), relative
    time (`9h`).
  - Hover: `translateX(2px)` + brighter background.
  - Click: open in new tab (`noopener`).
- **Windowed**: obeys `newsWindowH`.

### 4.10 FORECAST ENGINE panel

- 4 cards: BTC / ETH / SOL / XRP.
- Composite probability signal:
  ```
  composite = 0.50·technical + 0.30·sentiment + 0.20·flow
  technical = 0.5·(24h%/8) + 0.5·(7d%/15) + (RSI-50)/80  [BTC only for RSI]
  sentiment = 0.45·newsAvg(US,KR) + 0.35·(FnG-50)/50 + 0.20·snsAgg.score
  flow      = 0.5·trendingHit + 0.5·clamp((vol/mcap × 8 − 0.6), −1, 1)
  probBull  = σ(3 × composite)
  signal    = BULL (>58%) | BEAR (<42%) | NEUT
  ```
- Each card: signal badge colored by signal, probability bar, TECH/SENT/
  FLOW/24H numbers in mono.
- Methodology `<details>` at the bottom of the panel for the long-form
  formula explanation.
- **Panel sub** includes the active news window so it's clear which
  sentiment horizon is feeding the composite.

### 4.11 TRACKED SOURCES panel

- Three columns: ON-CHAIN & ANALYSTS / U.S. MEDIA / KR MEDIA.
- Pure label list — no live data, just shows what the dashboard watches.

### 4.12 Info tooltip system (all panels)

- Every panel label in `PANEL_INFO` (`app.js`) has a rich methodology tooltip.
- `injectPanelInfoButtons()` binds the hover tooltip to **both** the panel
  label text and an injected `i` button after the label. Users can discover
  it via either.
- Special case: FEAR & GREED panel also binds the hover to `.fng-wrap` so
  hovering the gauge itself shows the tooltip (because the `i` button is
  small).
- Tooltip positioning follows the cursor via `mousemove`; flips off-screen
  edges. Keyword popup is the only one that does **not** follow the mouse
  (user explicitly asked for this — see §4.8).

---

## 5. API endpoints (all free, public, no key)

| Endpoint | Purpose | CORS | Rate limit |
|---|---|---|---|
| `api.coingecko.com/api/v3/coins/markets` | ticker prices, sparklines | Yes | ~30 req/min |
| `api.coingecko.com/api/v3/global` | global MCAP / BTC.D | Yes | ~30 req/min |
| `api.coingecko.com/api/v3/search/trending` | trending coins (flow input) | Yes | ~30 req/min |
| `api.binance.com/api/v3/klines` | OHLCV for chart + correlation | Yes | 1200/min weight |
| `api.alternative.me/fng/` | Fear & Greed 30-day | Yes | unlimited |
| `api.rss2json.com/v1/api.json?rss_url=…` | News + X RSS parsing | Yes | 10k/day free |
| `api.allorigins.win/raw?url=…` | CORS proxy fallback | Yes | best-effort |

News RSS sources:
- US: CoinDesk · Cointelegraph · Decrypt · Bitcoinist · CryptoSlate · NewsBTC
- KR: 토큰포스트 · 블록미디어 · 디센터

X (via nitter): 12 accounts, 5 mirrors. See §4.7.

All network calls go through `jsonFetch` / `textFetch` in `api.js` which
accept an optional timeout (`withTimeout` wrapper). **Nitter-bound calls
always have a 5–6s per-request timeout and an 8s per-account cap** so the
SNS panel never blocks the other loaders.

---

## 6. Design language (the "not Claude-looking" brief)

- **Background**: near-black `#070810` with very subtle radial gradients
  in `rgba(0,217,163,0.05)` and `rgba(76,201,240,0.04)`.
- **Panels**: `#10141f` with 1px `#1c2230` borders. Dense information,
  little padding, no rounded corners beyond 2px.
- **Typography**: Inter for labels, JetBrains Mono for numbers. Font
  feature settings: `tnum, cv11, ss01` (tabular numerals).
- **Colors**: green `#00d9a3`, red `#ff4d6d`, cyan `#4cc9f0`, yellow
  `#ffb547`, purple `#9d6dfa`, pink `#ff5e9c`.
- **Numeric labels** are ALWAYS uppercase with `letter-spacing` in the
  `0.12em – 0.20em` range — this is load-bearing for the terminal look.
- **No emojis** anywhere in the UI. Region tags are text badges (`US`, `KR`)
  with colored borders, not flag emojis.
- **No large rounded cards**, no pastel shadows, no soft gradients. Sharp
  lines, thin borders, heavy monospace numbers.

---

## 7. Responsive breakpoints

```
> 1520px     Desktop          Full 3-col SNS, 2.1/1 main grid, 5-col ticker
≤ 1520px     Large laptop     Tighter padding, 1.9/1 main grid
≤ 1340px     Laptop           Main grid 1-col, side-col 2-col, chart 380px
≤ 1100px     Tablet landscape Header wraps, SNS 2-col (feed full-width), chart 360px
≤ 860px      Tablet portrait  Everything stacks, ticker 2-col, chart 320px
< 760px      Mobile           OUT OF SCOPE (user explicit)
```

Verify by using `preview_resize` to each width.

---

## 8. Known limitations / bugs for Codex to investigate

### 8.1 Nitter reliability (HIGH)

Only 2/12 accounts typically come back live. Nitter is volunteer-run and
most mirrors are rate-limited or dead. The panel degrades gracefully but
the actual SNS signal is very sparse. **Investigate**:

- Are there currently-working nitter instances not in the list? (search
  `status.d420.de` or `xcancel.com`.)
- Is `syndication.twitter.com/srv/timeline-profile/screen-name/X` still
  callable via allorigins? (was working in late 2024.)
- Would `xcancel.com/{handle}/rss` work as a drop-in nitter replacement?
- Should we cache last-known-good post data in `localStorage` with TTL so
  a temporary nitter outage doesn't wipe the panel?

**Constraint**: no paid API keys, no OAuth. Public endpoints only. If truly
impossible, add a clear "X live feed offline — showing curated watchlist"
explanation in the empty-state UI (some of this is already there — verify).

### 8.2 LIVE pill always green (LOW)

The header status pill is a static decoration. It should reflect the
health of the last `loadAll` / `loadChart` / `loadSns` call (red if any
failed, yellow if partial, green if all OK). Data is in `results` from
`Promise.allSettled` but is not surfaced.

### 8.3 `decenter.kr` RSS feed is dead (LOW)

Returns 500 from rss2json, allorigins also blocked. Remove from `KR_FEEDS`
in `api.js` OR find a working alternative (e.g. `digitaltoday.co.kr` blockchain
section, `zdnet.co.kr` blockchain RSS).

### 8.4 Keyword popup close behavior (VERIFY)

Verify all three close paths still work after any edits:
1. `×` button in the popup head
2. Click outside the popup (but not on another `.kw`)
3. `Escape` key

### 8.5 Correlation chart hourly mode (VERIFY)

In 24H mode, social buzz is a news-volume z-score. If there are fewer than
~8 articles in the last 24h the z-score collapses to zero and the "social"
line goes flat. Consider a minimum-articles threshold + a visible "LOW
DATA" annotation on the correlation panel.

### 8.6 Sentiment lexicon coverage (MEDIUM)

The bilingual lexicon in `sentiment.js` has ~50 EN + ~40 KR terms per
polarity. Known gaps:
- No handling of negation (`not bullish` → scores as positive).
- Crypto jargon like "paper hands", "diamond hands", "rekt", "moon",
  "top-signal", "capitulation" are missing.
- KR terms like "공포장", "패닉셀", "숏커버", "손절", "익절" are missing.

Improvement: add ~30 more terms per language, or integrate a tiny
transformer model (VADER port, `compromise.js`).

### 8.7 FnG is daily but shown as "live" (LOW)

The Fear & Greed value only updates once a day. Panel sub now shows the
date of the reading, but the "LIVE" pill is global — consider adding a
per-panel "daily cadence" badge.

### 8.8 Forecast confidence is not surfaced (MEDIUM)

The composite probability is computed but no confidence interval is shown.
If sentiment inputs are thin (few articles) the forecast becomes
over-confident in whatever signal it has. Consider scaling the sigmoid
steepness by an effective sample size.

### 8.9 Chart overlay doesn't follow the crosshair (LOW/improvement)

The `chart-overlay` shows the latest price by default. On crosshair move,
it could update to the hovered bar's OHLC. Subscribe to
`mainChart.subscribeCrosshairMove` and update the overlay in the handler.

### 8.10 No dark/light toggle

The user specifically asked for the terminal aesthetic (dark). Do **not**
add a light theme without asking.

---

## 9. Debugging checklist for Codex

Work through these in order. For each item, verify via `preview_eval` /
`preview_screenshot` / `preview_network` in the preview tool chain.

### 9.1 Smoke test

- [ ] `preview_start crypto-dashboard` → server on `:8765`, no errors in
      `preview_logs`.
- [ ] Open page, wait 15s, run `preview_console_logs` — should be empty
      (any warnings/errors are bugs).
- [ ] `preview_network` filter `failed` — should only show `decenter.kr`
      if it's still dead, nothing else.

### 9.2 Panel-level verification

For each panel below, open the panel's methodology tooltip (hover the
label) and verify the claim matches the code:

- [ ] PRICE CHART: right price scale visible, labels formatted `$72,873`
      style, chart-overlay shows current price + 24h change + H/L range.
- [ ] FEAR & GREED: gauge needle points at correct value, history strip
      has 14 bars, classification + date in panel sub, hover on gauge
      wrap shows tooltip.
- [ ] NEWS TEMPERATURE: US and KR bars fill correctly, GAP colored
      correctly, panel sub shows current window + article count + stamp.
- [ ] CORRELATION: 4 window buttons clickable, each one swaps buckets +
      updates corr stats + Lead/Lag unit (H for 24H mode, D otherwise).
- [ ] SNS PULSE: aggregate temp rendered, status badge matches live
      account count, posts feed shows at least the live ones, empty
      state shows hint if liveCount == 0.
- [ ] KEYWORD HEATMAP: 6 window buttons (`6H/12H/24H/48H/7D/ALL`), each
      one updates keyword list + article count + propagates to
      Temperature / News / Forecast panels.
- [ ] KEYWORD HEATMAP: click any chip → popup opens, does NOT move with
      mouse, scrolls inside, closes via `×` / outside-click / ESC.
- [ ] NEWS FEED: 2 columns visible simultaneously, strong colored left
      borders, times in local TZ with TZ badge.
- [ ] FORECAST: 4 cards rendered, TECH/SENT/FLOW numbers within `[-1, 1]`,
      probability bar width matches the shown percentage.
- [ ] TRACKED SOURCES: static list, tooltip on label explains purpose.

### 9.3 Window interaction

- [ ] Change KEYWORD HEATMAP window to `6H`. Verify Temperature article
      count drops, News Feed count drops, Forecast sub says `last 6h`.
- [ ] Change KEYWORD HEATMAP window to `ALL`. Verify counts jump to the
      full news pool.
- [ ] Change CORRELATION window to `24H`. Verify chart re-labels with
      hourly timestamps, social line is volume z-score (not flat), stats
      change, Lead/Lag unit becomes `H`.
- [ ] Change CHART symbol to `ETHUSDT`. Verify chart + overlay update,
      forecast cards remain stable (they're driven by CoinGecko markets,
      not Binance klines).

### 9.4 Refresh button

- [ ] Click REFRESH. Verify SVG spin animation, all three loaders run,
      `last-update` footer text updates.

### 9.5 Responsive

- [ ] `preview_resize preset=desktop` → full layout, 5-col ticker.
- [ ] `preview_resize width=1200 height=2400` → laptop, main grid stacks,
      SNS grid 2-col with feed full-width.
- [ ] `preview_resize preset=tablet` → side-col 1-col, ticker 2-col,
      chart shrinks.
- [ ] Verify info tooltips don't overflow viewport at any width.

### 9.6 Timezone

- [ ] Set browser TZ override to `America/New_York` (DevTools sensors).
      Reload. Clock should show `ET`, news timestamps should show `ET`.
      Re-run, set to `Asia/Seoul` → `KST`.

---

## 10. Improvement backlog (in priority order)

1. **Health-aware LIVE pill** — see §8.2.
2. **Crosshair-synced chart overlay** — §8.9.
3. **Sentiment lexicon expansion** — §8.6 (+30 terms per language).
4. **Nitter resilience** — §8.1. Try `xcancel.com`, cache good data in
   `localStorage` with TTL 30 min.
5. **Low-data annotation on correlation 24H** — §8.5.
6. **Forecast confidence band** — §8.8.
7. **Keyboard nav** — Tab through panels, `/` to focus chart symbol
   dropdown, `R` for refresh, `Esc` closes any open popup.
8. **Per-symbol forecast klines** — currently only BTC contributes RSI to
   the forecast. Fetching 1D klines for ETH/SOL/XRP once would make the
   forecast symmetric.
9. **localStorage persistence** — remember last selected chart symbol /
   TF / news window / correlation window across reloads.
10. **Export button** — let the user copy a snapshot of the current
    numbers as JSON or CSV for logging.
11. **Price alerts** — browser Notification API, threshold set on hover
    over a ticker card. Purely client-side.

---

## 11. What NOT to do

- **Do not** add a build step (no Vite, no bundlers). The point is zero-install.
- **Do not** add paid APIs. Everything must keep working without keys.
- **Do not** add emojis to the UI.
- **Do not** add a light theme.
- **Do not** break the two-column news layout.
- **Do not** make the keyword popup follow the mouse again.
- **Do not** target mobile (< 760px). Tablet+ only.
- **Do not** remove the methodology tooltips or simplify the forecast
  formula — the user wants transparency over simplicity.

---

## 12. Quick commands for Codex

```bash
# Serve the dashboard
cd /Users/kevinmacbookpro/Documents/CryptoDashboard
python3 -m http.server 8765

# Open
open http://localhost:8765

# Lint (if you add ESLint later)
npx eslint assets/js/*.js

# Manual sanity check via curl (all should return 200 with valid JSON)
curl -s 'https://api.coingecko.com/api/v3/global' | jq .data.market_cap_percentage.btc
curl -s 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=4h&limit=5' | jq length
curl -s 'https://api.alternative.me/fng/?limit=1' | jq .data[0]
```

---

## 13. Prompt template for Codex

Paste this into Codex as the task prompt:

> You are taking over CRYPTOPULSE, a single-page crypto market-intelligence
> dashboard. Read `CODEX_BRIEF.md` in the project root — it contains the
> complete requirements, architecture, and a debugging checklist. Then:
>
> 1. Run the smoke test in §9.1. Report any failures.
> 2. Work through the panel-level verification in §9.2 one by one, fixing
>    any regressions you find along the way.
> 3. After §9.2 passes, tackle the known issues in §8 in priority order
>    (HIGH first). For each fix, add a one-line entry to a new `CHANGELOG.md`.
> 4. Respect every item in §11 ("what NOT to do"). If you're unsure
>    whether a change violates the intent, ask before implementing.
> 5. When debugging is done, pick the top 2–3 improvements from §10 that
>    are safest and implement them with tests via `preview_eval`.
>
> The project has no build step. Edit files in place and verify via
> the preview server (`.claude/launch.json` → `crypto-dashboard`). Keep
> the terminal aesthetic described in §6 — no rounded corners, no
> emojis, no pastel colors.

---

*Document version: 1.0 · Last updated by the original Claude implementation.*
