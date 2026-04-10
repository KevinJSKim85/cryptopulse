# CRYPTOPULSE — Market Intelligence Terminal

A sentiment-driven crypto market dashboard. **Primary purpose:** infer and judge market direction from the synthesis of **press sentiment** and **social media (SNS) temperature**. Price and technical indicators are supporting context; sentiment is the lead signal.

## Features

- **Live market data** — BTC / ETH / SOL / XRP / USDT via CoinGecko + Binance public APIs
- **News Temperature** — bilingual (EN + KR) sentiment scoring of 9 curated RSS feeds with U.S. vs KR gap readout
- **SNS Pulse · X** — 12 credibility-weighted crypto accounts pulled via nitter RSS (multi-instance fallback) with per-account temperature, trending keywords, and latest posts
- **SNS × News × Price Correlation** — Pearson correlation over 24H / 7D / 14D / 30D rolling windows with lead/lag analysis
- **Keyword Heatmap** — entity-frequency cloud sized by mention count, colored by aggregate sentiment; click a keyword to see the underlying articles with individual sentiment coloring
- **Fear & Greed Index** — alternative.me live gauge with 14-day history strip
- **Forecast Engine** — composite signal (0.5 · technical + 0.3 · sentiment + 0.2 · flow) mapped to probability via logistic function
- **Per-panel methodology tooltips** — hover any panel label or `i` badge for the calculation rules and sources
- **Configurable news window** — master control on the Keyword Heatmap panel (6H / 12H / 24H / 48H / 7D / ALL) applies to Temperature, Keywords, Feed, and Forecast
- **Local timezone** — all timestamps formatted in the user's detected TZ with an abbreviation badge (KST / JST / ET / …)
- **Responsive layout** — tablet (≥ 860), small laptop (≥ 1100), laptop (≥ 1340), large laptop (≥ 1520), desktop

## Tech Stack

Vanilla HTML / CSS / JS. No build step. No package.json.

- [lightweight-charts](https://github.com/tradingview/lightweight-charts) v4 — candlestick chart
- [Chart.js](https://www.chartjs.org/) v4 — correlation multi-axis line chart
- Inter + JetBrains Mono via Google Fonts

## Data Sources (all free, no API key)

| Source | Used for |
|---|---|
| CoinGecko `/coins/markets` | Prices, market cap, sparklines, trending |
| Binance `/v3/klines` | OHLCV candles |
| alternative.me `/fng/` | Fear & Greed Index |
| rss2json.com + allorigins.win | RSS feed proxying (10k req/day free) |
| CoinDesk / Cointelegraph / Decrypt / Bitcoinist / CryptoSlate / NewsBTC | U.S. media RSS |
| 토큰포스트 / 블록미디어 / 디센터 | Korean media RSS |
| nitter.net + mirrors | X/Twitter feeds for curated analyst accounts |

## Running Locally

```bash
# From the project root, any static server works:
python3 -m http.server 8765
# Then open http://localhost:8765
```

## Deployment

Deployed on Vercel as a pure static site. `vercel.json` sets cache headers for assets.

## Disclaimer

Analytical signal only. **Not financial advice.**
