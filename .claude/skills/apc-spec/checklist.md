# Making every rule explicit

Go through each question for each concept, screen, action and output of the spec. The answer goes in the spec's text, with an example, or the spec says the question is out of scope. "It's obvious" is not an answer: write the obvious.

## Concepts and records

- Which records take part? All of them, or only some (imported, typed, of a category, with a quantity of 0)?
- What makes two of them the same? Case, accents, spaces at the ends and inside, separators, leading zeros. Is that the same rule the app already uses somewhere (a filter, a search key)? Then quote it.
- What looks the same but isn't, and stays apart ("Seção 6" and "Seção 06")? What does the user do to join them?
- What happens when the value is empty, missing, only spaces, or typed as the name of the empty case itself?
- When a value is read from a text (a number from a name), what does it give for a plain case, a case with two candidates, a decimal, a suffix, and no candidate at all?
- What is the order, what breaks a tie, and which collation sorts the names? Is the order the same everywhere it shows, and is it written so?
- What does each count count, and does it count before or after the search and the filters? How does a partial count read?
- Is a derived value (a color, a label) stored or computed? What is its exact formula, and is it the same in every app, style, mode and output? Can two records get the same one? Is it ever the only cue?
- Does a color pass contrast for the text on it, at the size it is drawn?

## Screens

- Where does the screen start, and what is its default? Is the user's choice kept on the device or on the server, and for how long? What resets it?
- What does it load: a page at a time or everything? Does it reload when another device changes the data?
- What does each filter do to each record shown, and does the search look at the record, its parent, or its siblings?
- What does each element show? What does it leave out on purpose, and where does the user see that instead?
- How are N/A, empty and missing values written (a dash, an empty cell)? Do codes keep their zeros and separators?
- What does a click, Enter or a tap on each element do, and what doesn't open anything?
- What do the empty screens say: no data at all, nothing matching, everything turned off?
- How is the screen laid out at 1280, at 1440, below `card:` and in the phone app? What does the phone leave out or move into a sheet?

## Actions

- What exactly changes, and by how much? Does holding a button repeat it?
- What are the limits, with their numbers and the constants that hold them? What happens at each limit, on the screen and in the API?
- How are quick repeats ordered, and can two devices act at once without losing either change?
- When it fails or the server can't be reached, what is undone, what does the screen show, and what does the message say?
- Who may do it? Does it work offline, and how does it sync? How do other devices see it?
- Which known limit stays unsolved? It is written down as one.

## Outputs (print, file, export)

- Where does it start, and what comes chosen from each starting point?
- Do the search and the filters of the screen apply to it, or not? The spec says which, and why.
- What goes in, and what never does? Prices, personal data and internal notes are named either way.
- What is the order of the content, and is it fixed or does it follow the screen?
- How does it lay out: paper size, orientation, margins, splitting across pages, what repeats on each page, and the minimum it keeps together?
- Is a number shown before generating exact, or an estimate? An estimate says so.
- What is the file's name, its format and its language? Where does it go on the web, the desktop app and the phone app? Is anything kept or sent anywhere else?
- Is there a size limit? Can it be read in black and white?

## Across the spec

- Is every text in the catalogs in both languages? What stays as the user typed it?
- Does every screen have the screen readers' names, the keyboard order and 44px touch targets on the phone?
- Is every screen, route, format and flow that doesn't change named as unchanged?
- What test data do the stand-ins and the demo need? Is it clear that no real data goes into the repository?
- Are every conflict and its decision recorded, and every risk given what the spec does about it?
- Does each task link the sections that govern it? Does the spec say that it wins over a task's text?

## The parity check

Run it from the repository's root, with the spec's path, once both halves are written. Each section must show the same counts in both halves.

```bash
node -e "
const t=require('fs').readFileSync(process.argv[1],'utf8');
const [, en, pt]=t.split(/^## /m);
const shape=(s)=>s.split(/^### /m).slice(1).map(b=>{const l=b.split(/\r?\n/);return [l[0], l.filter(x=>/^\s*(- |\d+\. |\|)/.test(x)).length, (b.match(/\*\*[^*]+\*\*/g)||[]).length]});
const a=shape(en), b=shape(pt);
console.log(a.length===b.length?'same sections':'SECTIONS DIFFER', a.length, b.length);
a.forEach((x,i)=>{const y=b[i]||[];console.log(x[1]===y[1]&&x[2]===y[2]?'  ':'!!', x[0], x[1], x[2], '<>', y[0], y[1], y[2])});
" docs/specs/<feature>.md
```
