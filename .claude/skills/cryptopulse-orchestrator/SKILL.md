---
name: cryptopulse-orchestrator
description: CryptoPulse 크립토 센티먼트 대시보드의 기능 추가·수정·디버깅·검증을 전문 에이전트 팀으로 수행. Keyword Galaxy 모드 구축/수정, 센티먼트 렉시콘 확장, 새 데이터 소스 통합, UI/UX 개선, QA 검증 작업. 트리거 키워드 "CryptoPulse", "Galaxy 모드", "키워드 갤럭시", "센티먼트", "크립토 대시보드", "news feed", "SNS 패널", "Fear & Greed", "correlation 패널", "lexicon", "데이터 소스 추가", "나라 필터", "카테고리 필터", "다시 실행", "재실행", "업데이트", "수정", "보완", "재구성", "언론과 SNS 온도". 단순 설명 질문은 직접 응답 가능.
---

# CryptoPulse Orchestrator

CryptoPulse 대시보드의 모든 기능 작업을 전문 에이전트 팀으로 분배한다.

## 북극성

**"언론과 SNS 온도로 지표를 추측하고 판단한다."** 가격은 보조 컨텍스트, 센티먼트가 lead signal. 모든 구현 결정은 이 기준에 수렴해야 한다.

## Phase 0: 컨텍스트 확인

작업 시작 전 `_workspace/` 디렉토리를 확인:
- **`_workspace/` 미존재** → 초기 실행 (Phase 1부터 전체)
- **`_workspace/` 존재 + 사용자가 부분 수정 요청** ("렉시콘만 다시", "UI만 수정") → 해당 에이전트만 재호출
- **`_workspace/` 존재 + 사용자가 새 입력 제공** → 기존 `_workspace/`를 `_workspace_prev/`로 이동 후 새 실행

## 실행 모드: 하이브리드 (sub-agent 파이프라인)

팀 통신이 구조적으로 불필요한 파이프라인이므로 서브 에이전트 패턴 + 병렬 A 페이즈.

| Phase | 모드 | 에이전트 | 병렬? |
|---|---|---|---|
| A · 데이터 준비 | 서브 + 병렬 | data-registrar, lexicon-curator | ✓ (`run_in_background: true`) |
| B · UI 구현 | 서브 + 순차 | galaxy-designer | — (A 완료 후) |
| C · 검증 | 서브 + 순차 | qa-integrator | — (B 완료 후) |

## Phase 1: 데이터 준비 (병렬)

2개 에이전트를 동시 백그라운드 디스패치. 각자 독립 산출물 생성.

```
Agent(subagent_type="general-purpose", model="opus",
      run_in_background=true,
      prompt="[data-registrar .md 전체 역할 + 구체 작업 + 파일 경로]")

Agent(subagent_type="general-purpose", model="opus",
      run_in_background=true,
      prompt="[lexicon-curator .md 전체 역할 + 구체 작업 + 파일 경로]")
```

둘 다 완료될 때까지 대기. `_workspace/data-registrar-report.md`와 `_workspace/lexicon-curator-report.md` 존재 확인 후 진행.

## Phase 2: UI 구현 (순차)

Phase A의 두 산출물(`sources-extended.js`, `keywords-master.js`)이 준비되었는지 확인 후 galaxy-designer 디스패치.

```
Agent(subagent_type="general-purpose", model="opus",
      prompt="[galaxy-designer .md 전체 역할 + 구체 작업 + Phase A 산출물 경로]")
```

## Phase 3: 검증 + 치명적 버그 수정 (순차)

qa-integrator가 `preview_*` 도구로 실측 검증. 치명적 버그는 직접 수정.

```
Agent(subagent_type="general-purpose", model="opus",
      prompt="[qa-integrator .md 전체 역할 + Phase A+B 산출물 경로 + 검증 시나리오]")
```

## 데이터 전달 프로토콜

**파일 기반 + 반환값 기반 혼합**:
- 에이전트 간: 약속된 경로의 파일 (`assets/js/*.js`, `_workspace/*.md`)
- 오케스트레이터 ↔ 에이전트: Agent 도구 반환값 (요약 + 이슈)
- `_workspace/` 구조:
  ```
  _workspace/
  ├── data-registrar-report.md
  ├── lexicon-curator-report.md
  ├── galaxy-designer-report.md
  └── qa-integrator-report.md
  ```

## 에러 핸들링

| 상황 | 전략 |
|---|---|
| Phase A 에이전트 1개 실패 | 나머지 1개는 진행. 실패한 에이전트 1회 재시도. 재실패 시 `_workspace/`에 "MISSING" 기록 후 진행 |
| Phase B 에이전트 실패 | 중단. 사용자에게 보고 (갤럭시 UI는 데이터 준비 없이 진행 불가) |
| Phase C QA 검증 실패 (치명적) | qa-integrator가 직접 수정 시도 → 실패 시 해당 Phase 에이전트 재호출 |
| Phase C QA 검증 실패 (경고) | 보고만 하고 진행. 사용자에게 후속 작업 제안 |
| preview 서버 다운 | qa-integrator가 `preview_start`로 기동 |

## 테스트 시나리오

### 정상 흐름: Keyword Galaxy 초기 구축
1. Phase A 병렬 완료 → `sources-extended.js` (17 countries, 45 feeds) + `keywords-master.js` (5 categories, ~1800 terms)
2. Phase B 완료 → `galaxy.css` (우주 테마) + `galaxy.js` (라우팅/물리/팝오버) + `index.html` patch
3. Phase C 검증 → 모든 체크 PASS 또는 치명적 오류 없음
4. 오케스트레이터가 git commit + preview 스크린샷 첨부 최종 보고

### 에러 흐름: 데이터 소스 접근 불가
1. Phase A에서 data-registrar가 nitter 미러 전체 죽음 감지
2. 레지스트리에 sns 섹션 비워두고 media만 생성, report에 상세 기록
3. Phase B는 계속 진행 (galaxy.js가 offline SNS 소스를 graceful degradation)
4. Phase C는 sns 필터 토글이 "no posts available" 표시하는지 검증
5. 최종 보고: Galaxy 작동, sns 영역 제한 명시

## 후속 작업 지원

사용자가 "갤럭시 수정", "키워드 추가", "필터 추가", "새 국가 추가" 등 부분 작업 요청 시:
- 렉시콘만 변경 → lexicon-curator 단독 재호출
- 소스만 변경 → data-registrar 단독 재호출
- UI/물리만 변경 → galaxy-designer 단독 재호출
- 새 검증 요청 → qa-integrator 단독 재호출

각 에이전트 정의 파일의 "재호출 지침" 섹션에 기존 산출물 읽는 방법 명시됨.
