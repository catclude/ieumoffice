# 열린 Markdown·한글 MCP 편집 검증

2026-12-26, Windows 로컬 개발 작업공간, `mcp/open-markdown-edit`, 이음오피스 0.14.4 기준이다. 공개 푸시·PR·배포는 하지 않았다.

## 구현 범위

- 앱 MCP에 `read_open_text(document)`와 `apply_open_text_edits(document, revision, edits)`를 추가했다. 스키마와 사용 순서는 [계약 문서](../contracts.md#열린-markdown한글-문서-편집)에 있다.
- 대상은 열린 탭 ID 또는 정확한 경로다. 다른 종류·없는 탭·중복 경로를 거절하고, 수정할 탭을 앞으로 낸다. 기존 `open_documents`의 읽기 출력은 바꾸지 않았다.
- Markdown은 ProseMirror 트랜잭션 하나를 준비한 뒤 한 번만 적용한다. 기존 원문 보존 직렬화와 저장을 쓰며, 실패한 준비는 문서·미저장 상태·실행 취소 기록에 닿지 않는다.
- 한글은 기존 플러그인의 텍스트 교체·문단 삽입·개체 및 메모 보호를 재사용한다. 예상 가능한 실패는 메모리 복사본에서 먼저 검사하고, 실제 변경은 열린 엔진의 트랜잭션 하나로 적용한다. 실제 트랜잭션에서 예외가 나면 스튜디오의 비동기 복구 보고를 기다린 뒤 실패로 답한다. 문서 엔진 패키지는 수정하지 않았다.
- 한글 저장은 기존 경로와 형식을 확인하고 기존 렌더러 저장 순서를 거친다. 백업·내보내기 검증·메모·암호·변경 추적·외부 수정 충돌 처리를 우회하지 않는다.
- IPC는 요청 ID·응답 렌더러·만료 시간을 검사한다. 읽기만 재전송하고 편집은 한 번만 보낸다. 재로딩·닫힘·시간 초과는 실패로 답한다.
- 새 편집 도구는 외부 앱 MCP에만 등록했다. 내부 에이전트 세션 MCP와 명령어 MCP의 도구 목록은 그대로다.

## 검증 결과

내부 에이전트 세션 MCP 회귀 시험(`tests/agent/agent-mcp.test.ts`)도 10개 모두 통과했다.

| 검사                                      | 결과                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 실제 앱 `e2e/mcp-open-text.spec.ts`       | MD·HWP·HWPX 3개 흐름 통과                                                                                     |
| 새 Markdown 편집 시험                     | 4개 통과                                                                                                      |
| 한글 실제 WASM 플러그인 시험              | 56개 통과                                                                                                     |
| 한글 브리지·저장 순서·저장 계획           | 관련 전체 실행 4개 파일 130개 통과, 이후 메모리 사전 검사 변경은 엔진 56개를 재실행해 통과                    |
| 앱 MCP·열린 탭·Word·Excel·PowerPoint 도구 | 8개 파일 119개 통과                                                                                           |
| 명령어 한글 편집 `hwp-apply.test.ts`      | 31개 통과                                                                                                     |
| 명령어 MCP `mcp.test.ts`                  | 초기화 10초 제한으로 첫 실행 실패, `--hookTimeout=60000` 재실행에서 20개 통과                                 |
| 형 검사                                   | Markdown·HWP·shell·electron-utils 통과                                                                        |
| 빌드                                      | Markdown·HWP·docs·shell 통과                                                                                  |
| 린트                                      | 전체 실행에서 발견한 이번 변경의 오류 3개 수정 후 변경한 코드 전체 통과; 기존 경고 27개는 수정하지 않음       |
| 기타                                      | format, 영문 주석, 테마 색, 도움말 22개 언어, 언어 수, 스킬 버전, 원본 제작사 표기, 의존성 라이선스 검사 통과 |

실제 앱 시험은 매번 임시 사용자 데이터와 임시 문서를 만들었다. 탭 조회·기존 읽기·새 읽기 → 사람의 미저장 입력 → 오래된 토큰 거부 → 뒤 연산이 실패하는 배치의 무변경 → 교체와 삽입 → UI 확인 → 실행 취소 한 번 → 다시 편집 → 원래 형식으로 저장 → 닫기·재열기·본문 확인을 수행했다. 편집 직후 원본 디스크 바이트가 그대로인지도 확인했다. 실제 AI 요청은 하지 않았다.

로컬 화면 증거: [Markdown](../../e2e/test-results/mcp-open-text-MCP-edits-th-60fa5--draft-Undo-save-and-reopen/md-edited.png), [HWP](../../e2e/test-results/mcp-open-text-MCP-edits-th-7f598--draft-Undo-save-and-reopen/hwp-edited.png), [HWPX](../../e2e/test-results/mcp-open-text-MCP-edits-th-af866--draft-Undo-save-and-reopen/hwpx-edited.png). 화면 파일은 생성 결과라 Git에는 넣지 않았다.

재현 명령:

```powershell
npm ci --ignore-scripts
npm run build -w @genoffice/docs
npm run build -w @genoffice/markdown
npm run build -w @genoffice/hwp
npm run build -w @genoffice/shell
npx playwright test --config e2e/playwright.config.ts e2e/mcp-open-text.spec.ts
npm run test -w @genoffice/shell -- tests/mcp/open-text-tools.test.ts tests/mcp/open-text-queries.test.ts tests/mcp/open-documents-tools.test.ts tests/mcp/open-documents-bridge.test.ts tests/mcp/document-tools.test.ts tests/mcp/sheets-tools.test.ts tests/mcp/slides-tools.test.ts tests/mcp/app-mcp-settings.test.ts
npm run test -w @genoffice/hwp -- tests/agent-plugin-engine.test.ts tests/agent-bridge.test.ts tests/save-flow.test.ts tests/save-plan.test.ts
npm run test -w @genoffice/markdown -- tests/open-text-edit.test.ts
npm run test -w @genoffice/cli -- tests/hwp-apply.test.ts
# Run in packages/cli:
node ../../node_modules/vitest/vitest.mjs run tests/mcp.test.ts --hookTimeout=60000
```

Electron 실행 파일이 아직 없으면 프로젝트의 `postinstall`(`install-electron`)을 먼저 실행한다. 이 작업공간에서는 첫 Excel 검사 도중 바이너리 내려받기가 끊겼고 설치가 끝난 뒤 재실행해 통과했다. 빌드와 실제 앱 검사는 같은 출력 폴더를 쓰므로 재현할 때 순서대로 실행한다.

## 남은 범위와 기존 실패

- 현재 연산은 한 문단 안의 평문 교체와 기준 문단 앞뒤·문서 끝에 평문 문단 넣기다. Markdown 구문·HTML·서식 명령이나 문단을 넘는 교체는 제공하지 않는다.
- Markdown 원문 창·조합 입력·저장 중, 한글 메모 편집·매크로 기록·저장 중에는 거절한다. 새 한글 문서는 사람이 첫 저장을 해야 한다.
- 한글의 늦게 끝나는 입력·배치 알림도 보수적으로 읽기 토큰을 무효화할 수 있다. 이때 다시 읽고 요청한다. 실제 앱 시험도 이 **변경 전 거절**만 다시 읽어 시도하며, 시간 초과나 결과 미확정은 재전송하지 않는다.
- 대형 한글 문서는 메모리 사전 검사 비용과 30초 편집 요청 제한을 별도로 확인해야 한다. Mac·Linux와 외부 한컴 프로그램에서의 육안 검사는 이번 Windows 로컬 검증 범위에 포함하지 않았다.
- Markdown 전체 시험은 2,513개 통과·5개 실패·4개 건너뜀이다. 시간 초과한 3개 파일은 제한한 워커로 357개 모두 통과했고, Windows 경로 전제의 2개 실패는 변경 전 HEAD에서도 재현했다. 명령과 원인은 [미해결 문제](findings.md#windows-markdown-시험-경로-구분자-전제와-전체-묶음의-시간-초과)에 기록했다. 저장소 전체 모든 패키지의 시험을 실행한 것은 아니다.

상세 실행 로그는 이 PC의 `%TEMP%\ieum-mcp-*.log`에 있다. 운영 앱·실제 문서·로그인 정보·계정 설정은 수정하지 않았다.
