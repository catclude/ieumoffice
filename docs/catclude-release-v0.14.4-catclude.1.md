이음오피스에서 이미 열린 Markdown·HWP·HWPX 문서를 Orca/Codex가 MCP로 고칠 수 있는 Windows용 독립 포크입니다. **Catclude Office MCP는 원 제작자의 공식 이음오피스 배포본이 아닙니다.**

## 새로 들어간 것

- 탭 ID나 정확한 파일 경로로 열린 문서를 읽고, 텍스트를 바꾸거나 지정 위치에 삽입합니다. 미저장 입력을 포함해 편집 화면에 반영하며 한 배치를 한 번에 되돌릴 수 있습니다.
- 원본 Store 앱과 다른 이름·설치 폴더·프로필·루프백 포트 `3094`를 사용합니다. 기존 CLI와 파일 연결을 교체하지 않습니다.

## 고친 것

- 읽은 뒤 사용자가 수정한 문서에는 오래된 요청을 적용하지 않습니다. 잘못된 탭이나 실패한 편집 요청이 미저장 문서를 덮어쓰지 않도록 검사합니다.
- 열린 HWP·HWPX 탭은 앱의 기존 저장 경로로 원래 형식을 유지해 저장합니다.

## 알려진 한계

- 앱 자체의 Claude Code 실행·설치·로그인과 내장 AI 실행을 제외했습니다. AI는 외부 Orca/Codex에서 사용합니다.
- Windows x64 로컬 빌드이며 **코드 서명과 GitHub Actions 출처 증명이 없습니다**. 원본 v0.14.4의 변경하지 않은 네이티브 부품을 검증 후 재사용했습니다. 해시는 `FORK-BUILD.json`에 있습니다.
- 수동 업데이트 방식이며 Windows 로그인 시 자동 실행하지 않습니다. 앱을 먼저 열어야 MCP를 사용할 수 있습니다. 포크에 CLI를 넣지 않아 앱의 CLI 의존 헤드리스 변환 기능은 제외됩니다. 기존 별도 `ieumoffice` CLI MCP는 유지됩니다.
- 설치된 앱과 새 Orca Codex 채팅에서 임시 Markdown·HWP·HWPX의 읽기·치환·저장·닫기·재열기를 확인했습니다. 자동 시험에서는 UI 반영·Undo·오래된 읽기와 실패 요청의 무손상도 세 포맷 모두 통과했습니다.

## 설치

1. Windows x64 설치 파일과 `SHA256SUMS.txt`를 받습니다. PowerShell `Get-FileHash -Algorithm SHA256 <설치 파일>`로 체크섬을 비교합니다.
2. 서명되지 않은 파일입니다. Windows가 차단하면 진행을 멈추세요. 보안 기능을 끄거나 경고를 우회하지 마세요.
3. 설치 후 시작 메뉴에서 **Catclude Office MCP**를 엽니다.
4. 기존 MCP 항목을 남긴 채 `codex mcp add catclude-office-mcp --url http://127.0.0.1:3094/mcp`로 등록하고 Orca에서 새 Codex 채팅을 시작합니다.

자세한 설명은 첨부한 `INSTALL-MCP.md`와 [설치·MCP 연결 안내](https://github.com/catclude/ieumoffice/blob/v0.14.4-catclude.1/docs/fork-install.md)에 있습니다. Apache-2.0 LICENSE와 NOTICE, 제3자 고지는 설치본에 포함했습니다.
