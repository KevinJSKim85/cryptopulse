# CRYPTOPULSE — Project Instructions

## North Star

**This dashboard's primary purpose is to infer and judge market direction from the synthesis of press sentiment and social media (SNS) temperature.** Price and technical indicators are supporting context; sentiment is the lead signal. Every feature must serve this goal.

## Stack

Vanilla HTML / CSS / JS. No build step. No package.json. Free public APIs only (CoinGecko, Binance, alternative.me, rss2json, allorigins, nitter mirrors).

Files: `index.html` · `assets/css/styles.css` · `assets/js/{app,api,charts,sentiment}.js` · preview via `.claude/launch.json` port 8765.

## 하네스: CryptoPulse Market Intelligence

**목표:** 센티먼트 기반 크립토 시장 인텔리전스 대시보드의 기능 확장·디버깅·UI 작업을 전문 에이전트 팀으로 수행.

**트리거:** CryptoDashboard 기능 추가/수정/디버깅/검증 요청 시 `cryptopulse-orchestrator` 스킬을 사용하라. 단순 질문·설명은 직접 응답.

**변경 이력:**

| 날짜 | 변경 내용 | 대상 | 사유 |
|------|----------|------|------|
| 2026-04-11 | 초기 구성 + Keyword Galaxy 모드 | agents/, skills/cryptopulse-orchestrator | 언론·SNS 담론 지형도 확장 요구 |
