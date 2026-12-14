# The spec's design canvas

The canvas shows the feature as the app will show it, before any code: desktop first, then paper when it prints, then the phone. It is a Design canvas made with the `claude-artifacts` tools. It stays private to the user, so it may hold their real data; the spec links it as a canvas only the project's owner can open.

## Setting it up

- Call the artifacts `guide` with the intent `design`, and create the canvas from the type it names, titled after the feature ("Estoque por seção no APC").
- **The look is the app's own,** read from `packages/tokens` rather than copied from memory:
  - The colors of the default style, Anos 80 at night (`src/theme/tokens.ts`).
  - Barlow for text, Barlow Condensed in uppercase with its tracking for titles and labels, and JetBrains Mono for codes and numbers.
  - The radii of the tokens.
- **The data has the real shape:** the user's data when they brought some, and never figures invented to fill the screen.
- **What the screen already has stays as it is.** Before drawing, read the current screen's code: its toolbar, menus, dialogs and empty states. A new action goes where the app puts actions of its kind, such as the "Mais ações" menu, never as a new button wherever there is room.

## The frames, in this order

1. **Desktop, first row:**
   - The main screen, 1440 wide, filling the window and interactive, working down to 1280.
   - Then a frame for each dialog or state that matters.
2. **Paper, same row, when the feature prints:** A4 sheets of 794×1123, portrait, fixed, with real rows, including a card or table that goes on to a second sheet.
3. **Phone, second row, titled "No celular":** 390×844 frames following AGENTS.md "Phone layout":
   - The header with the APC mark and the tab's name, and the bottom bar with the tabs, "Alertas" and "Conta".
   - Lists as 56–64px rows, choices and menus in bottom sheets, and details as full screens with their actions in a fixed footer.
   - Every control at least 44px, and text inputs at 16px.
   - One interactive frame holds every phone screen, switched by its state and started by a `start` prop. Other frames import it with another `start`, so each screen shows on the canvas without copying it.

## Building it

- **Write a generator** in the scratchpad (a Node script, written with the Write tool, never a heredoc). It reads the data and writes `project/canvas.json` and every `project/*.dc.html`, so a change to the data or the design regenerates every frame alike.
- Keep each frame's markup lean. The data goes in the frame's script, and the tables are plain `<table>`s.
- **Verify every frame by running it,** whether or not the canvas can be seen:
  - Load each frame's script with a stub `DCLogic`, call `renderVals()` for each start screen, and check that every `{{hole}}` in the markup has a value.
  - Fire the interactions (search, toggles, steppers) and check the counts they give against the data.
- **Then a fit pass:** add up the heights against each frame. A printed sheet's rows, headers and margins must fit inside 1123.
- **Publish only the frames that changed.** Read `project/canvas.json` from the canvas again before sending a new one.

## Before the spec is written

- Show the user the canvas link and what each frame shows.
- Review the canvas against the app's existing screens, and fix what clashes.
- Any later decision is redrawn: the canvas must show what the spec says, word for word where it shows text.
