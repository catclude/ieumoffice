# Catclude Office MCP

This is an independent document MCP fork of IeumOffice v0.14.4, which is based on
GenOffice. It is not an official IeumOffice distribution and is not affiliated
with or endorsed by its maintainers or by Anthropic, OpenAI, Google or Hancom.

The changes add live Markdown and HWP/HWPX MCP editing, an isolated product name,
profile and loopback port, and a build that excludes built-in AI program execution,
installation and sign-in. AI remains in the external Orca/Codex client. The fork
does not bundle Claude Code, does not run it and does not offer Claude sign-in.
It does not replace the existing IeumOffice CLI registration or Store app.

The original LICENSE, NOTICE and THIRD-PARTY-NOTICES accompany the installer.
Original attribution and trademark notices are retained. Names in those notices
identify the upstream work and do not grant trademark rights. Fork support and
source: https://github.com/catclude/ieumoffice.

This Windows build reuses unchanged native runtimes, helpers and licensed assets
from the official IeumOffice v0.14.4 Windows release. Its installer is verified
against the SHA-512 in that release's latest.yml before extraction. Application
JavaScript and editor renderers are rebuilt from this fork's tagged source.
The packaging report records input and output hashes. The fork is unsigned;
Windows protections must remain enabled.
