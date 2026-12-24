# Security policy

## Reporting a vulnerability

Please report security issues **privately**. Do not open a public issue for a
vulnerability.

Use GitHub's private vulnerability reporting ("Report a vulnerability" under
the repository's **Security** tab). Include:

- what the issue is and where (file, command, config field),
- a minimal reproduction,
- the impact you foresee.

You will get an acknowledgement within a few days. Fixes are coordinated
privately and disclosed after a patch is available.

## Scope and threat model

`agent-verify` is a verification tool that runs **explicitly trusted**
commands. Read `cli/README.md` ("Security model" and "Isolation — explicit
limitation") before deploying it against untrusted repositories. Two points
that are deliberate design, not bugs:

- **Commands do not run without an explicit trust decision.** Command and
  dependency checks are `UNVERIFIED` until you pass `--trust-commands` or grant
  trust through an external policy. This is on purpose.
- **The tool does not sandbox executed commands.** It is not an OS sandbox,
  container, or seccomp jail. When verifying untrusted code, run `agent-verify`
  inside your own isolation boundary (a container or CI sandbox). A report that
  "no sandbox is present" is expected behavior, not a vulnerability.

In scope for a security report: command execution that bypasses the trust
gate; path or symlink handling that escapes the project root unexpectedly;
secret values leaking into reports or JSON despite redaction; the external
policy being silently overridable by the evaluated repository.

Out of scope: the absence of an OS sandbox (documented), and findings that
require already-granted command trust against a repository you chose to trust.
