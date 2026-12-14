# The spec's template

`docs/specs/<feature>.md`, in English and then Portuguese, as the other docs: a title in both languages, the links to each half, then `## 🇺🇸 English (US)` and `## 🇧🇷 Português (Brasil)` with the same sections, in the same order, with the same number of items. The README's docs table links it, in both halves.

Each section below is required. One that has nothing to say says so in a sentence ("Nothing is printed.") rather than being left out.

1. **Intro.** Who has the problem, what the spec covers, and that it says what each part does and doesn't do.
2. **Words used in this spec.** Every noun the rules use, defined once: the records, their parts, the units, and the names of the outputs. Words that look alike but differ (an item and a brand row) are told apart here.
3. **The problem.** What the user does today, step by step, and where it fails.
4. **Requirements.** Numbered, one sentence each, each with its task.
5. **Out of scope.** Each thing a reader could expect and won't get, including the obvious ones, each saying how the need is met meanwhile.
6. **The model, in detail.** One section per concept, such as "Sections, in detail":
   - Which records take part.
   - What makes two of them the same.
   - The empty and missing cases.
   - Order and ties.
   - Counts.
   - Derived values, such as a number read from a name or a color from a formula.
   - Labels.
   - Each rule with three or more examples, one of them an edge case.
7. **Each screen, in detail.** Where it starts, the default, what it loads, how the search and each filter act on it, what each element shows and doesn't show, the order, the tints, the empty screens, and the phone's version.
8. **Each action, in detail.** The exact effect, the limits with their numbers, the order of quick repeats, the concurrency, what a failure undoes and says, who may do it, offline, and how other devices see it. A known limit left unsolved is written down as one.
9. **Each output, in detail** (print, file, export). Where it starts and with what chosen, what goes in and what never does, the order, the layout, the file's name and format, where it goes, and that nothing else keeps a copy.
10. **Languages and accessibility.** What is in the catalogs, what is printed as typed, the screen readers' names, the keyboard, and the touch sizes.
11. **What doesn't change.** Every screen, route, format and flow that stays as it is, by name.
12. **Data and tests.** The test stock the stand-ins and the demo get, and that no real data goes into the repository.
13. **Decisions.** Each conflict settled with the user, what was decided, and why.
14. **Risks.** Each with what the spec does about it.
15. **Tasks.** A table in order, each task with its blockers. After it, the epic, the sentence "Where a task's text and this spec disagree, the spec wins, and the task is fixed.", and the canvas, as owner-only.
