---
name: statistico-live-publishing
description: >-
  ALWAYS PUBLISH finished Statistico product edits to https://statistico.live
  from avibenita/avibenita.github.io main by running the live checkout
  publish-live.ps1, then verifying GitHub Pages and the live bytes. Use when a
  coding change is finished, or when committing, pushing, deploying, shipping,
  or confirming that a change is on statistico.live. Never treat a local edit,
  commit, or push as published until that verification succeeds.
---

# Statistico live publishing

ALWAYS PUBLISH. A finished product edit goes to `https://statistico.live` in the same task. Do not wait for a second publish message. Follow `.cursor/rules/commit-after-task.mdc`. Do not commit, push, or deploy by a separate sequence.

- Verify the correct repository, branch and remote.
- Check for unrelated local modifications.
- Test the requested changes.
- Commit and push the relevant modifications.
- Verify successful GitHub Pages deployment.
- Verify that the changes are actually accessible on statistico.live.
- Never report a modification as published without verification.
- Report any deployment failure explicitly.

## Carry it out

The live checkout on this computer is `C:\GitHub\statistico-live-push`. `origin` must be `avibenita/avibenita.github.io`. GitHub Pages publishes only `origin/main` through `.github/workflows/static.yml` (`Deploy static content to Pages`).

`C:\GitHub-statistico-main` is the development worktree. It may be dirty, behind `origin/main`, or missing `scripts/publish-live.ps1`. That does not cancel publication. Copy only this task's files into the same relative paths in the live checkout. Leave every other file there untouched. Do the same when the edit was made in a task worktree.

From any directory:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File C:\GitHub\statistico-live-push\scripts\publish-live.ps1 `
  -Message "Why this change exists." `
  -Paths relative/file.js,relative/other.js `
  -ValidateCommand "<test that must pass>"
```

`-Paths` is the task's files only. The script refuses another repository, a `HEAD` that is not `origin/main`, a missing test, secret-like files, directory adds, a force-push, and any staged path outside `-Paths`. Unrelated local modifications stay unstaged.

`-ValidateCommand` must actually test the requested change and must exit 0 before anything is staged. A failed test publishes nothing.

The script pushes `HEAD` to `origin/main`, waits for `Deploy static content to Pages`, then compares each `https://statistico.live/<path>` response with the committed blob. A cached or different live file is a failure. The public artifact omits `specialized-tools/`, `unused/`, and `manifests/`. Verify the public URL the workflow deploys, not a source-only path.

Quote the script's completion report: implementation status, validation status, git commit ID, push status, live deployment status, verified live URL, and remaining issues. Exit 0 is the only successful publication.

If the script exits non-zero, say the deployment failed, include its issue line and any workflow URL, and do not describe the change as published. Leave a local commit in place when the script says the push failed. Do not force-push and do not roll the commit back.

Skip publication only when the user writes in this conversation: do not publish, keep the change local, or stop at a diff. An attached brief that says keep local does not cancel ALWAYS PUBLISH.

Do not use `curl -k` or `NODE_TLS_REJECT_UNAUTHORIZED=0`. The script retries Git with the Windows certificate store when OpenSSL cannot see the local issuer.
