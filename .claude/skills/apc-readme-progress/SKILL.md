---
name: apc-readme-progress
description: Bring the APC Universal Repair README's progress (Features and Status) up to date with the epics on GitHub and the latest release, in English and Portuguese. Use when the user asks to update the APC README, roadmap, progress or status.
---

# Updating the APC README's progress

The README is bilingual: every change goes in the English and the Portuguese half, with the same content. It is the first page anyone reads, so keep it short: one line per feature, one row per epic, and details in the doc that owns them (`docs/`, each app's README).

## 1. Gather the real state

```bash
gh issue list --label epic --state all --json number,title,state
gh api "repos/ChrisCamilo/apc-universal-repair/issues/<epic>/sub_issues?per_page=100" --jq '.[] | "\(.state) #\(.number) \(.title)"'
gh issue list --state open --limit 100
gh release list --limit 3
```

An issue closed as `NOT_PLANNED` (`gh issue view <n> --json stateReason`) is not done: leave it out of both the done tasks and the total.

## 2. Compare and update

- **Features:** grouped by what the app does (Inventory, Catalog, Apps, Everywhere), listing only what shipped; what is planned goes in the *Planned* line.
- **Status:** a link to the latest release, never a version number (it would go stale on every release), then the epics table, one row per epic or phase: *Tasks done* counts its sub-issues (`44 of 46`), and *Left* says in a few words what the open ones are, or `—` when none is. Don't change the MVP's table.
- Keep AGENTS.md's epic list in mind; if an epic there is out of date, tell the user rather than editing it unasked.

Make the edits with the Edit tool and check the file keeps CRLF (`file README.md`).

## 3. Commit and open the PR

Called from a release (the apc-release skill), commit on the release's branch, whose PR carries the change. Otherwise, branch `docs/readme-update-progress` (or a date suffix). Commits by section, each with both languages, e.g. `docs: List … in the README features`, `docs: Update the README status to the epics' state`. Use the `apc-pr` skill for staging and the PR.
