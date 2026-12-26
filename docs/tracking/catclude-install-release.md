# Catclude Office MCP 설치·출시 검증

2026-12-26, Windows x64 Nuc에서 확인했다. 이 문서는 원본 이음오피스 공식 출시 기록이 아니라 `catclude/ieumoffice` 독립 포크의 기록이다.

## 소스와 배포

- 기반: 이음오피스 `v0.14.4`, 열린 문서 MCP 구현 커밋 `a5a9674b0`.
- 포크 브랜치: `mcp/open-markdown-edit`, 출시 태그 `v0.14.4-catclude.1`.
- 공개 위치: https://github.com/catclude/ieumoffice/releases/tag/v0.14.4-catclude.1.
- 설치 파일: `Catclude-Office-MCP-Setup-0.14.4-catclude.1-x64.exe`.
- SHA-256: `4de66237fd0141a7e6c45146ffa17fe5751e215ac7a3c4a36d28e169d83518a3`.
- 설치 파일과 앱 EXE의 Authenticode 상태는 모두 `NotSigned`다. Windows 보안 기능이나 정책을 바꾸지 않았다.

공식 Windows 절차와 Apache-2.0 LICENSE·NOTICE의 상표·재배포 조건을 먼저 읽었다. 원본 고지를 남기고 변경 고지 `FORK-NOTICE.md`를 추가했다. 원본 로고 대신 기존 문서 종류 아이콘을 사용하고 제품명·앱 식별자·프로필·포트를 분리했다. 원본 저장소나 소개 사이트, 기본 브랜치에는 쓰지 않는다.

이 PC에는 Rust와 Windows SDK가 없어 전체 네이티브 재컴파일은 하지 못했다. 공식 `v0.14.4` Windows 설치 파일을 `latest.yml` SHA-512와 대조한 뒤 변경하지 않은 네이티브·런타임·라이선스 자산만 재사용했다. 입력 설치 파일 SHA-256은 `f03c11e33badb5771d6ef0591efabbb2839b015e19ba584c6617d6adcca3d5a2`다. 앱 JavaScript와 편집 화면은 포크 소스로 재빌드했다. 입력과 네이티브 해시, 앱 아카이브 해시는 설치 폴더의 `resources/FORK-BUILD.json`에 있다. GitHub Actions 빌드 출처 증명은 없다.

## AI 제외 근거와 패키지 검사

원본 릴리스 절차의 Anthropic 약관 동의 기록이 확인되지 않아 조정자의 지시에 따라 앱 자체 AI 실행·설치·로그인을 제외했다. 원본 Claude 프로그램의 약관에 동의했다고 주장하지 않는다. AI는 앱 밖의 Orca/Codex가 담당한다.

`tools/document-mcp-fork-plugin.mjs`는 빌드 전에 Claude 채팅·모델 조회·에이전트 실행, 구독 프로그램 탐색·실행·설치·로그인 진입점을 AST로 바꾼다. 이름이나 구조가 달라지면 빌드를 실패시킨다. 프로그램 탐색은 `null`, 실행 경로는 오류만 반환한다. 앱 AI 선택은 저장값에 관계없이 꺼짐으로 정규화한다. 원본 소스는 개발 이력과 출처를 위해 저장소에 남아 있다.

설치된 실제 `resources/app.asar`를 `tools/verify-fork-package.mjs`로 읽어 남은 13개 실행 관련 함수가 차단된 구현인지 확인했다. 원본 CLI 번들, Claude 실행 파일, 소스맵, 인증·앱 설정 파일, 로컬 사용자 절대 경로가 발견되지 않았다. 결과는 `fork-verification.json`의 `violations: []`다. 원본의 설명·라이선스에 있는 회사 이름까지 지웠다는 뜻은 아니다.

## Nuc 설치와 연결

- 설치 위치: `%LOCALAPPDATA%\Programs\Catclude Office MCP`.
- 설치본 버전: `0.14.4-catclude.1`, 설치 관리자 종료 코드 `0`.
- 시작 메뉴: **Catclude Office MCP** 바로가기.
- 사용자 데이터: `%APPDATA%\Catclude Office MCP`, 원본에서 복사하지 않은 새 프로필.
- MCP: `http://127.0.0.1:3094/mcp`, 루프백에서만 바인딩.
- 자동 실행: Windows 로그인 시 자동 실행은 등록하지 않음. 사용자가 앱을 열어야 MCP가 동작함. 설치 후 시험을 위해 앱을 실행해 둠.

원본 Store 앱 제거·프로필 초기화·실문서 조작·PATH 또는 파일 연결 등록을 하지 않았다. 공식 Codex CLI `mcp add`로 별도 이름 `catclude-office-mcp`를 추가했다. 기존 `codex_app`, `cua_repl`, `node_repl`, `pencil` 항목을 유지했다. Orca 자체 CLI는 MCP 조회만 지원하므로 Codex 구성 등록을 사용했다. Orca 자체 `mcp list`와 Codex MCP 목록은 별개다.

기존 `mcp__ieumoffice__info`는 별도 임시 Markdown을 조회해 `status: ok`를 반환했다. 기존 CLI 도구도 새 Orca 세션에 함께 노출됐다. 기존 CLI 서버 설정을 교체하지 않았다.

## 실제 새 Orca 세션 검증

Orca 1.4.322에서 `orca agent launch --agent codex --worktree current --surface chat`으로 새 채팅 `765b1eaa-4045-4592-9960-02d1e0bc37cd`를 열었다. 이 채팅이 실제 `catclude-office-mcp` 도구를 발견하고 호출했다. 앱·문서 검증에는 셸이나 직접 HTTP 대체 호출을 쓰지 않았다.

실제 호출 도구:

- `mcp__catclude_office_mcp__get_app_info`
- `mcp__catclude_office_mcp__open_documents` (`list`, `save`, `close`)
- `mcp__catclude_office_mcp__read_open_text`
- `mcp__catclude_office_mcp__apply_open_text_edits`
- `mcp__catclude_office_mcp__open_in_genoffice`

| 임시 파일                | 실제 작업과 결과                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `orca-verification.md`   | `t1` 읽기 → `seed`를 `verified`로 치환 → 저장 → 닫기 → `t4`로 재열기 → 재읽기 성공 |
| `orca-verification.hwp`  | `t2` 읽기 → 같은 치환 → 저장 → 닫기 → `t5`로 재열기 → 재읽기 성공                  |
| `orca-verification.hwpx` | `t3` 읽기 → 같은 치환 → 저장 → 닫기 → `t6`로 재열기 → 재읽기 성공                  |

모든 치환은 `applied: 1`, 저장은 `saved: true`였고 도구 오류는 없었다. 재열기 후 `Orca MCP verified MD/HWP/HWPX` 및 기존 둘째 문장을 확인했다. 최종 세 탭 모두 원래 형식과 `saved: true`, `dirty: false`를 유지했다. 이 Orca 시험은 텍스트 보존을 확인했으며 서식의 시각적 판독은 따로 하지 않았다.

## 별도 자동 시험과 빌드

실제 Orca 호출과 아래 Playwright/HTTP 기반 시험은 구분한다.

- Markdown·HWP 빌드, 다른 11개 편집기 화면과 shell 빌드 통과.
- shell TypeScript 검사 통과.
- MCP 브리지·조회·편집, AI 제외, 제품 정체성, i18n 제품명, 앱 선택 관련 Vitest 통과.
- 패키징 전 실행 파일에서 Playwright **3/3 통과**.
- 설치된 실행 파일에서 Playwright **3/3 통과**. 세 형식 각각 미저장 입력 편집, 삽입/치환의 UI 반영, 한 배치 Undo, 오래된 revision·실패 요청의 무손상, 저장·재열기를 검사했다.
- NSIS Windows x64 빌드 통과, 로컬 무인 설치 종료 코드 `0`.
- 설치본 `/health`는 `status: ok`, 제품명과 포트 `3094`를 반환했다. 이는 HTTP 확인이며 위 실제 Orca 도구 호출과 별도 증거다.

재현 명령:

```powershell
npm run test -w @genoffice/i18n -- tests/product.test.ts
npm run test -w @genoffice/electron-utils -- tests/app-choice.test.ts
npm run test -w @genoffice/shell -- tests/product-identity.test.ts tests/fork-build.test.ts tests/mcp/open-text-tools.test.ts tests/mcp/open-text-queries.test.ts tests/mcp/open-documents-bridge.test.ts
npm run typecheck -w @genoffice/shell
$env:GENOFFICE_E2E_APP_BIN = "$env:LOCALAPPDATA\Programs\Catclude Office MCP\Catclude Office MCP.exe"
npx playwright test --config e2e/playwright.config.ts e2e/mcp-open-text.spec.ts
node tools/verify-fork-package.mjs "$env:LOCALAPPDATA\Programs\Catclude Office MCP"
```

## 남은 제한

Windows x64만 배포한다. 코드 서명, 자동 업데이트, 로그인 자동 실행은 제공하지 않는다. 앱 내 AI는 제외됐고 원본 CLI를 포크에 넣지 않아 앱 MCP의 CLI 의존 헤드리스 생성·변환 기능은 사용할 수 없다. 기존 별도 CLI MCP는 계속 사용 가능하다. 전체 저장소의 모든 테스트와 다른 운영체제 빌드는 이번 출시 범위에서 반복하지 않았다. 원본의 정적 도움말과 HTML 템플릿 일부는 원본 설치 안내를 담고 있으므로 이 포크의 설치·연결은 `docs/fork-install.md`를 따른다.
