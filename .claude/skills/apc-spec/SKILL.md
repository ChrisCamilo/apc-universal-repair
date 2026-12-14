---
name: apc-spec
description: Turn an idea, prototype, prompt or data set into an APC Universal Repair spec before any code - read what the app already does, settle every conflict with the user, draw it on a design canvas desktop first and then on the phone (and on paper when it prints), write docs/specs/<feature>.md with every rule and edge case explicit in English and Portuguese, and split it into tasks that point back to it. Use when the user asks for a spec, a spec-driven plan, or to plan a new APC feature or module from a description, a mockup or a prompt.
---

# Writing an APC spec

AGENTS.md is the source of truth for epics, tasks, screen sizes, the phone layout and styles; `apc-task` opens the issues and `apc-pr` the pull request. This skill is the order of the work and the bar a spec must clear: **a task built from the spec leaves nothing to guess.** When in doubt, say it, even if it sounds obvious: a pleonasm costs a line, a guess costs a pull request.

## Order of work

1. **The spec's own task first.** A docs task through `apc-task`, `docs/<epic-slug>-<feature>-spec`, P0, in the feature's epic, approved by the user before the issue exists. The feature's tasks come at step 6, after the canvas and the spec, never before them.
2. **Read before writing anything.**
   - What the user brought: the request, a prototype, a prompt, a data set. **Real data stays out of the repository**, which is public: a shop's stock, names, prices and codes live in the user's folder or the scratchpad, and the spec only describes their shape.
   - The code the feature touches: the models in both Prisma schemas, the rules in `packages/domain` (search keys, name order, limits such as `MAX_QUANTITY`, stock statuses, filters), the screens with their toolbars and menus, the routes in `@apc/domain/api-routes`, the stand-ins, and the open issues of the epic.
   - Write three lists for the user: **what exists and is reused**, **what conflicts** (an app rule, a color, a menu, a limit, a naming), and **what is missing**.
3. **Settle every conflict with the user.** One question each, the recommendation first, never decided in silence. Each answer becomes a line of the spec's "Decisions". What the user leaves for later goes to "Out of scope" or becomes a task of its own.
4. **Draw it: the canvas, desktop first, then paper, then the phone.** Follow [canvas.md](canvas.md). The user sees the canvas before the spec is written.
5. **Write the spec** from [template.md](template.md), in `docs/specs/<feature>.md`, both halves. Then go through [checklist.md](checklist.md) question by question: each one is answered in the spec's text, or is marked out of scope in it. Run the parity check in the checklist.
6. **Split it into tasks** with `apc-task`:
   - One pull request each. The foundation is P0 and the rest P1 or P2, with the blockers registered.
   - Gherkin criteria for each web flow.
   - Each task's Deliverables open with "**The spec's rules apply in full:**", followed by links to the spec's sections that govern it, "edge cases included. Where this task's text and the spec disagree, the spec wins, and this text is fixed." Its Portuguese summary ends by saying the same.
   - The spec's "Tasks" table lists the tasks, in order, with their blockers. The spec's task lists them too.
7. **Make the three agree.** Read the spec, the canvas and the tasks side by side. Every difference is fixed where it is wrong, and the spec wins: republish the canvas, edit the task. Then the pull request with `apc-pr`, closing the spec's task.
8. **Later changes go in the same order:** the spec first, then the canvas, then the tasks. A task that finds a gap fixes the spec in its own pull request.

## What this skill learned

These come from the Inventory by section spec (#690, `docs/specs/inventory-by-section.md`).

- **Tasks written before the spec had to be aligned afterwards.** The spec comes first.
- **The first version of that spec left edge cases to the reader:**
  - a location typed two ways;
  - parts with no location;
  - what the search does to each row;
  - what a failed tap undoes;
  - which rows a printed card holds.

  [checklist.md](checklist.md) asks each of these kinds of question.
- **The canvas drifted from the spec as decisions changed:** a sheet's header, an estimate shown as exact, a row order. Step 7 checks the three side by side.
- **The canvas can't be seen from this machine** when the browser pane isn't signed in to claude.ai. Verify each artboard by running its script, as [canvas.md](canvas.md) says, and tell the user it wasn't seen.
- **A rule the app already has is quoted, not reinvented.** Examples: how the location filter groups names, the order of names, `MAX_QUANTITY`, the stock statuses, the toolbar's "Mais ações" menu.
