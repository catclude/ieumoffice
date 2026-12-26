# Catclude Office MCP 설치와 Orca 연결

이 배포본은 이음오피스 0.14.4의 독립 포크입니다. 원 제작자의 공식 배포본이 아닙니다. 앱 자체의 AI 실행·설치·로그인을 제외했고, AI는 Orca/Codex 같은 외부 MCP 클라이언트에서 사용합니다. 기존 Microsoft Store 이음오피스와 CLI는 유지됩니다.

## Windows x64 설치

포크 저장소의 `v0.14.4-catclude.1` Release에서 다음 파일을 받습니다.

- `Catclude-Office-MCP-Setup-0.14.4-catclude.1-x64.exe`
- `SHA256SUMS.txt`

PowerShell의 `Get-FileHash -Algorithm SHA256 <설치 파일>` 결과를 체크섬 파일과 비교합니다. 설치 파일은 코드 서명이 없습니다. Windows가 차단하면 진행을 멈추고 신뢰할 수 있는 서명된 배포를 요청하세요. SmartScreen·Smart App Control·백신을 끄거나 경고를 우회하지 마세요.

설치 후 시작 메뉴의 **Catclude Office MCP**로 실행합니다. 원본 앱과 다른 설치 폴더·앱 식별자를 사용합니다.

Windows 로그인 시 자동 실행은 등록하지 않습니다. PC를 다시 켰다면 먼저 앱을 열고 Orca에서 새 Codex 채팅을 시작하세요. 이번 Nuc 설치에서는 앱을 실행해 둔 상태로 실제 새 채팅의 도구 호출까지 확인했습니다.

| 항목           | 포크 값                                       |
| -------------- | --------------------------------------------- |
| 앱 식별자      | `io.github.catclude.office-mcp`               |
| 기본 설치 폴더 | `%LOCALAPPDATA%\Programs\Catclude Office MCP` |
| 사용자 데이터  | `%APPDATA%\Catclude Office MCP`               |
| 로컬 MCP       | `http://127.0.0.1:3094/mcp`                   |
| 상태 확인      | `http://127.0.0.1:3094/health`                |

파일 연결과 PATH를 등록하지 않습니다. 기존 `ieumoffice` CLI와 MCP 항목도 교체하지 않습니다. 데이터 폴더를 원본 앱에서 복사하지 마세요. 포크 앱에서 연 문서는 그 문서를 지정한 MCP 클라이언트가 읽고 고칠 수 있으므로, 해당 클라이언트에 제공할 문서만 여세요. MCP는 루프백에만 열리며 인증 없는 로컬 서버입니다.

## Codex와 Orca

앱을 실행한 상태에서 **새 이름으로** 등록합니다. 기존 MCP 항목은 지우지 않습니다.

```powershell
codex mcp add catclude-office-mcp --url http://127.0.0.1:3094/mcp
codex mcp get catclude-office-mcp
```

Nuc에서 `codex`가 PATH에 없을 때는 Orca가 관리하는 Codex 실행 파일을 사용했습니다. 설치된 Orca 런타임 버전은 바뀔 수 있으므로 다른 PC에는 이 버전 경로를 그대로 복사하지 마세요.

```powershell
& "$env:APPDATA\Orca\agent-runtimes\codex\0.180.0\bin\codex.exe" mcp add catclude-office-mcp --url http://127.0.0.1:3094/mcp
```

Orca의 Codex 새 세션에서 `catclude-office-mcp` 서버 도구가 보이는지 확인합니다. 이미 열린 세션은 도구 목록을 다시 받지 않을 수 있습니다. Orca 자체의 MCP 설정을 사용할 경우에도 별도 이름 `catclude-office-mcp`, HTTP 주소 `http://127.0.0.1:3094/mcp`로 추가하고 Codex 및 해당 작업공간에서 사용하도록 선택합니다. Orca 1.4.322의 CLI는 `orca mcp list --json`으로 Orca 자체에 등록된 목록을 확인할 수 있지만 추가 명령은 제공하지 않습니다. Codex 설정에 직접 추가한 항목과 Orca 자체 목록은 구분합니다.

1. 포크 앱에서 임시 `.md`·`.hwp`·`.hwpx` 파일을 엽니다.
2. `open_documents {"action":"list"}`에서 탭 ID를 고릅니다.
3. `read_open_text {"document":"<탭 ID>"}`로 평문과 `revision`을 받습니다.
4. `apply_open_text_edits`에 같은 `document`와 `revision`, 교체·문단 삽입 배치를 줍니다.
5. 화면에 변경이 보이는지 확인한 뒤 `open_documents {"action":"save","target":"<탭 ID>"}`로 저장합니다.

스키마와 오류 처리는 [열린 문서 편집 계약](contracts.md#열린-markdown한글-문서-편집)을 따릅니다. 읽은 뒤 문서가 바뀌었으면 다시 읽어야 합니다. 시간 초과는 결과 미확정이므로 같은 배치를 바로 재전송하지 마세요. 한글 새 문서는 사람이 첫 저장을 해야 하고, Markdown 원문 창이 열려 있으면 먼저 닫아야 합니다.

## 배포 내용과 제한

이 포크는 원본 v0.14.4의 변경하지 않은 Windows 네이티브 부품을 재사용하고, 앱 코드와 편집 화면을 포크 소스로 다시 빌드합니다. 입력 설치 파일의 SHA-512 검증과 네이티브 SHA-256은 설치 폴더의 `resources/FORK-BUILD.json`에 기록합니다. LICENSE·NOTICE·THIRD-PARTY-NOTICES와 `FORK-NOTICE.md`를 함께 제공합니다. 원본 CLI 실행기는 이 포크에 넣지 않았으므로 CLI에 의존하는 앱의 헤드리스 생성·변환 도구는 제공하지 않습니다. 열린 탭 편집은 해당 편집기와 저장 경로를 사용합니다.

Claude Code의 실행·설치·로그인 및 앱 내 에이전트 실행 진입점은 빌드 전에 제거됩니다. 구독 프로그램 탐색은 프로그램을 찾지 않는 구현으로, 구독 프로그램 시작은 거절하는 구현으로 바뀝니다. 설정으로 앱 안 AI를 다시 켤 수 없습니다. 원본 코드는 출처와 개발 이력을 위해 소스 저장소에 남지만 최종 앱에는 실행 가능한 해당 진입점을 싣지 않습니다.

포크의 자동 업데이트 설치 파일은 원본 배포와 섞지 않습니다. 이번 릴리스는 수동 설치 방식이며 다른 운영체제의 설치 파일과 코드 서명은 포함하지 않습니다.

## 빌드 재현

공식 Windows 전체 빌드는 `docs/releasing.ko.md`와 `npm run dist:win`을 따릅니다. 이번 PC에는 Rust와 Windows SDK가 없어, 위에 고지한 원본 네이티브 부품을 재사용하는 별도 포크 패키징을 사용했습니다. 먼저 원본 `v0.14.4`의 `IeumOffice-Setup-0.14.4.exe`와 `latest.yml`을 `apps/shell/release/fork-input`에 내려받아 SHA-512를 확인합니다. 7-Zip으로 설치 파일의 `$PLUGINSDIR/app-64.7z`를 추출한 뒤, 그 압축을 `apps/shell/release/catclude-stage`에 풉니다. 7-Zip은 공식 배포본을 사용합니다.

```powershell
npm ci
npm run build -w @genoffice/markdown
npm run build -w @genoffice/hwp
node tools/build-fork-renderers.mjs
npm run build -w @genoffice/shell
npm run package:fork:win
```

패키징 도구는 입력 설치 파일의 해시를 다시 확인하고 편집기 코드·제품 식별자·고지를 교체하며, 앱 아카이브의 AI 진입점과 사용자 경로 포함 여부를 검사합니다. 이는 로컬 빌드이며 GitHub Actions 출처 증명은 없습니다. 실제 검증 범위는 [설치·출시 검증 기록](tracking/catclude-install-release.md)에 있습니다.
