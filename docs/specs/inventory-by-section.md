# Inventory by section · Estoque por seção

[🇺🇸 English](#-english-us) · [🇧🇷 Português](#-português-brasil)

---

## 🇺🇸 English (US)

Many shops keep their parts on numbered shelf sections, and check the stock shelf by shelf, often on paper. This spec covers how the Inventory shows, changes, prints and exports the stock by section. It says what each part of the work does, and also what it doesn't do, even where that seems obvious, so each task can be built and checked against it without guessing. Its tasks are listed at the end, in the order they are done.

### Words used in this spec

- **Item:** a part in the Inventory, with its name, category, position, vehicles and one or more brands.
- **Brand row:** one brand of an item. It has its own code, color, location, quantity and price. An item with two brands has two brand rows.
- **Location:** the "Local" field of a brand row, free text typed in the item form or read from the CSV's `location` column.
- **Section:** the brand rows that share a location. A section has no table, record or settings of its own: it exists only because brand rows have that location.
- **Section number:** the first run of digits in a section's name, read as a whole number.
- **Swatch:** the colored square that shows a section's number.
- **Piece:** one unit of a brand row's quantity.
- **Card:** the printed table of one section.
- **Part of a card:** the piece of a card that fits on one sheet, when the card is split across sheets.
- **Sheet:** one printed A4 page.
- **Blank rows:** the empty rows at the end of a card, for writing in by hand.

### The problem

A shop's handwritten notebook went into the Inventory through the CSV import, each part's location holding its section ("Seção 01" to "Seção 25"). The Inventory only shows one list, though:

- Seeing one section takes filtering by location every time.
- The list never shows where a section ends, or how many items and pieces it holds.
- A quantity changes only in the item form, which saves the whole item.
- Checking the shelves on paper takes building a spreadsheet by hand.

### Requirements

1. **A view by section** beside the list, showing the stock grouped by location, in section order, with each section's color and counts, and a section bar that turns sections on and off. The search and the filters work in it. ([#691](https://github.com/ChrisCamilo/apc-universal-repair/issues/691))
2. **− and + on each brand row** of that view, each tap saved, in order, however fast the taps come. ([#692](https://github.com/ChrisCamilo/apc-universal-repair/issues/692))
3. **Colored A4 cards** of the chosen sections, to print and fill in by hand. ([#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693))
4. **The same view, and the same cards, in the phone app,** the view working offline on the phone's copy. ([#694](https://github.com/ChrisCamilo/apc-universal-repair/issues/694), [#695](https://github.com/ChrisCamilo/apc-universal-repair/issues/695))
5. **Fields to check:** a value read with doubt stays marked until someone confirms it. ([#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696))
6. **A spreadsheet (.xlsx)** of the chosen sections, ready to filter and add up. ([#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697))

### Out of scope

None of these is part of this spec. Each would be a task of its own, if it is ever wanted:

- Creating an empty section, or a section with no parts. A section appears when a brand row gets its location, and disappears when no brand row has it.
- Renaming, merging or moving a whole section at once. A section changes by changing the location of each brand row, in the item form or by importing the CSV again.
- Setting the order of the sections by hand. The order is always computed (see "Sections, in detail").
- Choosing a section's color. The color is always computed.
- Notes, a description, a photo or a person in charge for a section.
- A history of quantity changes, or undoing a change. A wrong tap is fixed with the opposite tap.
- Labels, barcodes or QR codes on the cards.
- Tying the year to the vehicle's generation in the Catalog.
- A change to the Inventory's tutorial.

### Sections, in detail

**Which brand rows take part**
- Every brand row of every item in the Inventory takes part: imported or typed, of any category, with any quantity, 0 included.
- Nothing about the items needs to change for them to show by section. A brand row with a location is in that location's section as soon as the view opens.

**Which brand rows share a section**
- Before comparing, a location is trimmed and its inner spaces collapsed to one.
- Two locations are the same section when they are equal ignoring case and accents, as the "Local" filter already groups them: "Seção 06", "seção 06" and "SECAO 06" are one section.
- The section is shown under the same spelling the "Local" filter shows for it.
- Locations that differ in anything else are different sections, even with the same number: "Seção 6" and "Seção 06" are two sections. Joining them takes editing the locations. The spec doesn't join them by itself.
- **"Sem local"** ("No location" in English) holds the brand rows whose location is empty, missing or only spaces. A location typed as "Sem local", in any case and with or without accents, joins it too, so there is never a second section by that name.

**The section number**
- It is the first run of the digits 0 to 9 in the name, read as a whole number, its leading zeros dropped:
  - "Seção 06" is 6.
  - "Seção 26 (A CONFERIR)" is 26.
  - "Box 3 - Nível 2" is 3.
  - "Prateleira 2B" is 2.
  - "Seção 2.5" is 2.
  - "Mezanino" has none.
- "Sem local" has no number.

**Order**
- The order is the same everywhere: the section bar, the blocks of the view, the phone's list, the print dialog, the cards and the spreadsheet.
1. First the sections with a number, from the lowest number to the highest. Sections with the same number follow by name.
2. Then the sections with no number, by name.
3. Last, "Sem local".
- "By name" is the order the Inventory already uses for names: the Portuguese collation, ignoring case and accents.
- So the notebook's stock goes "Seção 01" … "Seção 25", "Seção 26 (A CONFERIR)", "Mezanino", "Sem local". A section named "Mezanino 2" has number 2, so it sits among the sections numbered 2.

**Counts**
- A section's **items** are its brand rows. An item whose two brands sit in the same section counts twice, since they are two parts on the shelf.
- A section's **pieces** are the sum of its brand rows' quantities.
- The counts on a section's chip and in its block's header are of the rows on screen, after the search and the filters.
- When the search or the filters leave out some of a section's rows, the header says so, as "2 de 5 itens · 3 peças".
- In the print dialog and on the cards, the counts are of the whole section, less the rows with no stock when "Incluir as peças sem estoque" is off.

**Color**
- **The formula:** for a section with number `n`, the hue is `(n × 137.508) mod 360`. The swatch and the bar use that hue at 58% saturation and 38% lightness, and the printed card's tint uses it at 58% saturation and 93% lightness.
- **With no number,** `n` is the FNV-1a 32-bit hash of the name's key (case and accents dropped), modulo 1000.
- **"Sem local"** is neutral gray (`#6B7280`), not a hue.
- **The color is never stored, and never chosen.** It is computed the same way on the web, the desktop app, the phone app, the cards and the spreadsheet, in every style (Anos 80, GT4, BMW 90, Fiat 90) and in both day and night.
- **Close hues:** neighbor numbers always get clearly different hues. Two distant numbers can get close hues, and two sections with the same number get the same color.
- **Color is never the only cue.** The number or the name is always written beside it.

**The swatch**
- It shows the number as the name writes it, leading zeros kept: "06".
- A section with no number shows the first letter of its name, in uppercase ("M" for "Mezanino"). "Sem local" shows a dash.
- Its text is white, bold, and 19px or larger. A number of more than three digits widens the swatch, and is never cut or shrunk.
- **Contrast:** white on these colors falls near 3:1 in the yellow and green hues, which large bold text passes. So:
  - Text smaller than 19px bold never sits on a section's color.
  - On paper, the section's name is dark text on the light tint, not on the color.

### The view by section, in detail

**The choice of view**
- A segmented choice "Lista | Por seção" beside the Inventory's title on the desktop, and under the header on a phone.
- "Lista" is the default, and is the list of today, unchanged.
- The choice is kept on the device, as the hidden columns are (localStorage on the web, AsyncStorage on the phone). It is not kept on the server, so each device remembers its own.

**What it loads**
- Every item that matches the search and the filters, at once, not page by page as the list does. The counts are of all of them.
- It reloads by itself when another device changes the stock, as the list does. A brand row whose location changed elsewhere moves to its new section.

**The search and the filters**
- Each brand row is checked on its own:
  - **The filters of the item** (category, vehicle, generation, version, position, side, material) take or leave all of its brand rows.
  - **The filters of the brand row** (part brand, color, location) take or leave each row by its own value.
  - **The stock status filters** ("Estoque baixo", "Sem estoque") take or leave the item, as in the list.
- **The search** shows a brand row when its item's name matches, when one of its item's original codes matches, or when this row's own code matches.
  - The code of another brand of the same item doesn't bring this row along. So searching a code shows the row of that code, in its section, and not the item's other brands elsewhere.
  - Codes match as the list matches them, ignoring separators.

**The section bar (desktop)**
- One chip for each section that has rows on screen after the search and the filters, in section order.
- Each chip has the swatch and the section's count of items, with a label that reads the name and the count: "Seção 06, 5 itens".
- The name is also written beside the swatch when the swatch shows no number (a section with no number, and "Sem local"), and when another section on screen has the same number ("A-2" and "B-2" both show "2"). Otherwise a numbered swatch already shows the number, so writing "Seção 06" beside "06" would only repeat it.
- A chip is a button pressed when its section shows. Pressing it turns the section off or on.
- "Todas" turns every section on and "Nenhuma" turns them all off.
- **The on and off choices last while the Inventory stays open.** They are not saved: the Inventory opens again with every section on. A section turned off stays off when a search hides it and brings it back.
- A summary beside the bar counts what shows: "N seções · M itens · P peças".

**The blocks**
- One block per section shown, in section order: two columns at 1280px wide and up, one column below that, down to the phone's layout.
- **Each block's header:**
  - A bar and a swatch in the section's color.
  - The section's name as a heading.
  - The counts.
  - A print button that opens the print dialog with only that section chosen. It comes with the cards ([#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693)).
- **Each block's table,** one row per brand row:
  - **Nome:** the item's name, with its description on a second line when it has one.
  - **Marca:** the brand row's part brand.
  - **Código:** the brand row's code, as stored, in the monospaced face.
  - **Cor:** the brand row's color, or "—" when it is "N/A".
  - **Pos.:** the item's position. "D" for Dianteira, "T" for Traseira, "D/T" for Ambos, "—" for N/A.
  - **Qtd:** the brand row's quantity, with − and + (see "Quantity, in detail").
- **Not shown in the block:** the vehicles, the original codes, the side, the material, the category, the minimum, the price and the photos. The item's details show them.
- **The rows' order inside a block** follows the list's chosen sort and direction.
- **Tints:**
  - A row is tinted danger, with "Esgotado" for screen readers, as the list says it, when its own quantity is 0.
  - It is tinted warn when its own quantity is above 0 and its item's total is at or below the item's minimum.
- **Opening:** clicking a row, or Enter on it, opens the item's details, as in the list. The − and + don't open them.

**Empty screens**
- No item in the Inventory at all: the list's empty screen of today.
- The search and the filters leave nothing: "Nenhuma peça com essa busca ou esses filtros."
- Every section turned off: "Escolha ao menos uma seção."
- Every brand row with no location: one section, "Sem local", which the view shows as any other.

**On a phone (the web below `card:`, and the phone app)**
- There is no section bar.
- The sections are a list of 64px rows, each with its swatch, name and counts.
- A row opens the section as a screen of its own: a header with the back arrow ("Voltar às seções"), the swatch and the name, then the brand rows as cards.
- A card shows the same values as a table row, the − and + at 44px, and "Imprimir o cartão desta seção" in a footer fixed to the bottom.
- A search shows the matching brand rows as cards, each with its section's swatch and its section's name first on its details line, instead of the list of sections.

### Quantity, in detail

- **What changes:** − and + change one brand row's quantity by exactly 1. Holding a button down doesn't repeat it.
- **On screen:** a tap shows at once on the row, on the section's counts and on the summary.
- **Order:** the taps of one row are sent to the API one at a time, in the order they were made, so none is lost however fast they come. Different rows send theirs independently.
- **Limits:** a quantity goes from 0 to 1,000,000, as the item form allows (`MAX_QUANTITY`).
  - − can't be pressed at 0, and + can't be pressed at 1,000,000.
  - The API refuses a change past either limit, with 409.
- **The route:** it adds the change in the database itself (`quantity = quantity + delta`), so two devices tapping the same row at once both count.
- **Totals:** the item's total (the sum of its brands) and its stock status update with each tap.
- **A failure:** when the API refuses a tap, or can't be reached, that tap and the ones queued after it on the same row are undone. The row shows the quantity the server holds, and an error toast names the part and its code.
- **In the phone app,** a tap goes into the app's own queue of changes as a stock move of 1, online or not, instead of calling the route. Away from the server it stays on the phone's copy and is sent later, in order, each tap counted once. Only a tap the server refuses is undone, with the same error toast.
- **Who:** anyone signed in on a device the server accepts, the same people who can save the item form.
- **Other devices** see the change through the change feed, as any change of the brand row.
- **A known limit, not solved here:** an item form left open on another device still holds the quantity it loaded. Saving it writes that quantity back over the taps made in the meantime.

### Cards, in detail

**Where printing starts**
- "Imprimir cartões" in the desktop's "Mais ações" menu, and in the phone's "Mais ações" sheet.
  - From the view by section, the dialog opens with the sections that are on in the section bar chosen.
  - From the list, it opens with every section chosen.
- The print button of a section opens it with only that section chosen.

**The dialog**
- It lists every section of the whole stock, "Sem local" included, ignoring the search and the filters, since paper is for checking whole shelves.
- Each section has a checkbox, its swatch, its name and its count of items. "Todas" and "Nenhuma" choose them all or none.
- The switch "Incluir as peças sem estoque" is on by default. Off, it leaves out the brand rows whose quantity is 0, and a section left with no rows prints no card, which the dialog says.
- The counts of cards, items and pieces are exact. The count of sheets is an estimate made with the rows' usual height, shown as "cerca de N folhas": a long name that wraps can add a sheet.
- "Gerar PDF" can't be pressed with no section chosen.

**What a card holds**
- The chosen sections' brand rows, whole, in section order, never filtered by the search or the filters of the screen.
- **A header:**
  - The swatch.
  - The section's name, in dark text on the light tint of its color.
  - "N itens · M peças" of the rows printed.
- **A table with the columns** Nome, Pos., Marca, Código, Cor, Descrição and Qtd.
  - The values are those of the screen, as stored. A code keeps its leading zeros and its separators.
  - A color or a position that is N/A leaves its cell empty.
  - A name wraps onto more lines and is never cut.
- **The rows' order:** by the item's name, then the part brand, then the code. This fixed order doesn't follow the list's sort, so the same sections print the same way every time.
- **Two blank rows** at the end of every card, all cells empty, a little taller than a row, for writing by hand.
- **Never printed:** the price, the minimum, the photos, the original codes, the vehicles, the side, the material and the category.

**The sheets**
- A4, portrait only, with 40px (about 10.6mm) margins.
- **Placing the cards:**
  - One column of cards across the sheet's width.
  - The cards follow one another in section order, never moved to fill a gap.
  - As many cards fit on a sheet as its height allows.
- **A card that doesn't fit** is split between rows, never through a row:
  - Each part repeats the header and the table's header.
  - The first part ends with "Continua na próxima folha →", and the next parts are titled "Seção NN · continuação".
  - A card longer than a whole sheet goes on to as many sheets as it needs.
  - A part always holds at least one row.
  - The blank rows always go with the card's last row: when they don't fit below it, that row moves with them to the next sheet.
- **Each sheet's header:**
  - The title "Estoque por seção".
  - The first and the last section chosen, and how many there are ("25 seções, de Seção 01 a Seção 25").
  - The date the PDF was made, in the app's date format.
  - "Folha N de M".
- **Readable on paper:**
  - Text 12px (9pt) or larger, and rules 1px or thicker.
  - Near-black ink.
  - It reads on a black-and-white printer, since the number and the name are written on every card.

**The file**
- **Name:** `cartoes-estoque-AAAA-MM-DD.pdf`, after the day it was made.
- **On the web:** the print page opens the browser's print dialog, whose "Salvar como PDF" saves the file. The page sets its own margins, so the browser leaves out its own header and footer where it allows.
- **On the desktop app:** the PDF is saved without the print dialog (Electron's `printToPDF`), where the user picks.
- **On the phone app:** the PDF goes to the share sheet, to print, save or send.
- **Nowhere else:** the file is made on the device. Nothing is kept on the server or sent anywhere else.
- **Size:** there is no limit on sections or sheets, and the dialog shows the counts before the file is made.

### Fields to check and the spreadsheet

- **Fields to check:** [#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696) has the details. This spec only fixes how they show by section:
  - In danger, with "Conferir", in the view.
  - With a "?" beside the value on the cards, so they read in black and white.
- **The spreadsheet:** [#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697) has the details. It takes the same rows as the cards: the chosen sections, whole, with the same switch for the rows with no stock, in the same order. Its name is `estoque-AAAA-MM-DD.xlsx`.

### Languages and accessibility

- **Languages:**
  - Every text of the screens, the dialog, the cards and the spreadsheet is in the catalogs, in Portuguese and English, and follows the app's language.
  - The sections' names and the parts' data are printed as typed, never translated.
  - "Sem local" is "No location" in English.
- **Accessibility:**
  - Each section's block is a region labeled by its heading.
  - Each chip says whether it is pressed.
  - The − and + are named for what they do and for the part: "Tirar uma de Palio TRAS Parachoque 0168".
  - A quantity that changes is read out by screen readers.
  - Everything is reached by keyboard, in reading order.
  - On a phone, every control is at least 44px.

### What doesn't change

- The list view, its columns, its sort and its pages. Its quantities got the same − and + later, in [#748](https://github.com/ChrisCamilo/apc-universal-repair/issues/748).
- The item form, and `PATCH /items/:id`.
- The CSV import and export, and their format. The `location` column already exists.
- The Mercado Livre export.
- The Inventory's tutorial.

### Data and tests

- **Test data:** the tests and the demo use the stand-ins' test stock. That stock gets locations in a few sections, "Sem local" included, so the view and the cards have something to show.
- **No real shop data in the repository:** no shop's real stock goes into it, the notebook's included, since it is public.

### Decisions

- **A brand row with no stock shows as the Inventory shows it today:** danger, with "Esgotado". The notebook's yellow for 0 is not kept; yellow (warn) stays the color of low stock.
- **The year stays in the description for now.** It belongs to the generation of the vehicle the part fits, which the Catalog holds. Tying them is later work.
- **The fields read with doubt** get a task of their own, with a column in the CSV. Until then the import leaves a note in the description.
- **The CSV export doesn't change.** The .xlsx export is a task of its own, with its library audited.
- **The cards are printed from a web page,** saved as a PDF by the browser on the web and by Electron on the desktop. The phone app, which has no web page, draws the same sheets with Android's own PDF writer (`PdfDocument`) and the fonts it carries, so no library is added.
- **On the desktop, "Imprimir cartões" sits in the "Mais ações" menu,** with a print button on each section. The toolbar keeps only the search, "Mais ações" and "Novo item".
- **The cards and the spreadsheet ignore the search and the filters.** Paper is for checking whole shelves.

### Risks

- **Lost quantities.** The item form saves the whole item, so two quick changes, or two devices, can overwrite each other. − and + go through a route that adds the change in the database itself, and the taps are sent in order. An item form left open elsewhere is still a risk (see "Quantity, in detail").
- **Long names in print.** A name or a color that wraps makes its row taller. So the page measures each row before paging, and a card that doesn't fit goes on to the next sheet as its continuation.
- **Section colors.** The contrast rules above keep the text legible, and the card reads in black and white.
- **Locations typed differently.** "Seção 6" and "Seção 06" are two sections with the same color. The view shows both, side by side, which makes the difference easy to spot and fix.
- **Offline changes.** A − or + made away from the server syncs as any change of the brand row's quantity, settled as the offline mode settles conflicts.
- **Large stock.** The view loads every matching item at once. Thousands of brand rows must still scroll smoothly. If they don't, the task that finds it draws only the blocks on screen, without changing what the view shows.

### Tasks

| Order | Task | Blocked by |
|---|---|---|
| 1 | [#691](https://github.com/ChrisCamilo/apc-universal-repair/issues/691) The view by section (web, desktop and the web on a phone) | this spec |
| 2 | [#692](https://github.com/ChrisCamilo/apc-universal-repair/issues/692) − and + through a route that adds a delta | #691 |
| 3 | [#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693) The colored A4 cards | #691 |
| 4 | [#694](https://github.com/ChrisCamilo/apc-universal-repair/issues/694) The view by section in the phone app | #691, #692 |
| 5 | [#695](https://github.com/ChrisCamilo/apc-universal-repair/issues/695) The cards from the phone app | #693, #694 |
| 6 | [#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696) The fields to check | #691 |
| 7 | [#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697) The .xlsx export | #691 |

All are part of the Inventory epic ([#20](https://github.com/ChrisCamilo/apc-universal-repair/issues/20)). Where a task's text and this spec disagree, the spec wins, and the task is fixed. The design is the canvas "Estoque por seção no APC": the desktop view, the print dialog, two A4 sheets and the phone's screens. Only the project's owner can open it, as with the Mobile Redesign's mockups.

---

## 🇧🇷 Português (Brasil)

Muitas lojas guardam as peças em seções numeradas de prateleira e conferem o estoque prateleira por prateleira, muitas vezes no papel. Esta spec cobre como o Estoque mostra, altera, imprime e exporta o estoque por seção. Ela diz o que cada parte do trabalho faz e também o que não faz, mesmo onde isso parece óbvio, para que cada task seja feita e conferida por ela sem adivinhação. As tasks estão no fim, na ordem em que são feitas.

### Palavras usadas nesta spec

- **Item:** uma peça do Estoque, com nome, categoria, posição, veículos e uma ou mais marcas.
- **Linha de marca:** uma marca de um item. Tem o próprio código, cor, local, quantidade e preço. Um item com duas marcas tem duas linhas de marca.
- **Local:** o campo "Local" de uma linha de marca, texto livre digitado no formulário do item ou lido da coluna `location` do CSV.
- **Seção:** as linhas de marca que têm o mesmo local. Uma seção não tem tabela, registro nem configuração própria: ela só existe porque há linhas de marca com aquele local.
- **Número da seção:** a primeira sequência de algarismos do nome da seção, lida como número inteiro.
- **Quadrado:** o quadrado colorido que mostra o número da seção.
- **Peça:** uma unidade da quantidade de uma linha de marca.
- **Cartão:** a tabela impressa de uma seção.
- **Parte de um cartão:** o trecho de um cartão que cabe numa folha, quando o cartão é dividido entre folhas.
- **Folha:** uma página A4 impressa.
- **Linhas em branco:** as linhas vazias no fim de um cartão, para escrever à mão.

### O problema

O caderno de estoque escrito à mão de uma loja entrou no Estoque pela importação de CSV, com a seção de cada peça no local ("Seção 01" a "Seção 25"). Mas o Estoque só mostra uma lista:

- Ver uma seção exige filtrar pelo local toda vez.
- A lista não mostra onde uma seção termina, nem quantos itens e peças ela tem.
- A quantidade só muda no formulário do item, que salva o item inteiro.
- Conferir as prateleiras no papel exige montar uma planilha à mão.

### Requisitos

1. **Uma visão por seção** ao lado da lista, com o estoque agrupado pelo local, na ordem das seções, a cor e as contagens de cada seção e uma barra que liga e desliga as seções. A busca e os filtros valem nela. ([#691](https://github.com/ChrisCamilo/apc-universal-repair/issues/691))
2. **− e + em cada linha de marca** dessa visão, com cada toque salvo, em ordem, por mais rápidos que os toques venham. ([#692](https://github.com/ChrisCamilo/apc-universal-repair/issues/692))
3. **Cartões A4 coloridos** das seções escolhidas, para imprimir e preencher à mão. ([#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693))
4. **A mesma visão e os mesmos cartões no app do celular,** com a visão funcionando sem o servidor, na cópia do celular. ([#694](https://github.com/ChrisCamilo/apc-universal-repair/issues/694), [#695](https://github.com/ChrisCamilo/apc-universal-repair/issues/695))
5. **Campos a conferir:** um valor lido com dúvida fica marcado até alguém confirmar. ([#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696))
6. **Uma planilha (.xlsx)** das seções escolhidas, pronta para filtrar e somar. ([#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697))

### Fora do escopo

Nada disto faz parte desta spec. Cada item seria uma task própria, se um dia for desejado:

- Criar uma seção vazia, ou uma seção sem peças. Uma seção aparece quando uma linha de marca recebe o seu local e some quando nenhuma linha de marca o tem.
- Renomear, juntar ou mover uma seção inteira de uma vez. Uma seção muda trocando o local de cada linha de marca, no formulário do item ou importando o CSV de novo.
- Definir a ordem das seções à mão. A ordem é sempre calculada (veja "Seções, em detalhe").
- Escolher a cor de uma seção. A cor é sempre calculada.
- Notas, descrição, foto ou responsável por uma seção.
- Um histórico das mudanças de quantidade, ou desfazer uma mudança. Um toque errado se corrige com o toque contrário.
- Etiquetas, códigos de barras ou QR codes nos cartões.
- Ligar o ano à geração do veículo no Catálogo.
- Mudar o tutorial do Estoque.

### Seções, em detalhe

**Quais linhas de marca entram**
- Todas as linhas de marca de todos os itens do Estoque entram: importadas ou digitadas, de qualquer categoria, com qualquer quantidade, 0 inclusive.
- Nada nos itens precisa mudar para eles aparecerem por seção. Uma linha de marca com local já está na seção desse local quando a visão abre.

**Quais linhas de marca ficam na mesma seção**
- Antes de comparar, o local perde os espaços das pontas e os espaços de dentro viram um só.
- Dois locais são a mesma seção quando são iguais sem contar maiúsculas e acentos, como o filtro "Local" já os agrupa: "Seção 06", "seção 06" e "SECAO 06" são uma seção só.
- A seção aparece com a mesma grafia que o filtro "Local" mostra para ela.
- Locais com qualquer outra diferença são seções diferentes, mesmo com o mesmo número: "Seção 6" e "Seção 06" são duas seções. Juntá-las exige editar os locais. A spec não as junta sozinha.
- **"Sem local"** ("No location" em inglês) reúne as linhas de marca com o local vazio, ausente ou só com espaços. Um local digitado como "Sem local", com qualquer combinação de maiúsculas e com ou sem acento, entra nela também, para que nunca haja uma segunda seção com esse nome.

**O número da seção**
- É a primeira sequência dos algarismos de 0 a 9 do nome, lida como número inteiro, sem os zeros à esquerda:
  - "Seção 06" é 6.
  - "Seção 26 (A CONFERIR)" é 26.
  - "Box 3 - Nível 2" é 3.
  - "Prateleira 2B" é 2.
  - "Seção 2.5" é 2.
  - "Mezanino" não tem número.
- "Sem local" não tem número.

**Ordem**
- A ordem é a mesma em toda parte: a barra de seções, os blocos da visão, a lista do celular, o diálogo de impressão, os cartões e a planilha.
1. Primeiro as seções com número, do menor para o maior. Seções com o mesmo número seguem pelo nome.
2. Depois as seções sem número, pelo nome.
3. Por último, "Sem local".
- "Pelo nome" é a ordem que o Estoque já usa para nomes: a ordenação do português, sem contar maiúsculas e acentos.
- Assim o estoque do caderno fica "Seção 01" … "Seção 25", "Seção 26 (A CONFERIR)", "Mezanino", "Sem local". Uma seção chamada "Mezanino 2" tem o número 2, então fica entre as seções de número 2.

**Contagens**
- Os **itens** de uma seção são as suas linhas de marca. Um item com duas marcas na mesma seção conta duas vezes, porque são duas peças diferentes na prateleira.
- As **peças** de uma seção são a soma das quantidades das suas linhas de marca.
- As contagens no botão de uma seção e no cabeçalho do seu bloco são das linhas na tela, depois da busca e dos filtros.
- Quando a busca ou os filtros deixam de fora parte das linhas de uma seção, o cabeçalho diz isso, como "2 de 5 itens · 3 peças".
- No diálogo de impressão e nos cartões, as contagens são da seção inteira, menos as linhas sem estoque quando "Incluir as peças sem estoque" está desligado.

**Cor**
- **A fórmula:** numa seção de número `n`, o matiz é `(n × 137,508) mod 360`. O quadrado e a barra usam esse matiz com saturação 58% e luminosidade 38%, e o tom claro do cartão impresso usa saturação 58% e luminosidade 93%.
- **Sem número,** `n` é o hash FNV-1a de 32 bits da chave do nome (sem maiúsculas e sem acentos), módulo 1000.
- **"Sem local"** é cinza neutro (`#6B7280`), sem matiz.
- **A cor nunca é guardada e nunca é escolhida.** Ela é calculada do mesmo jeito no web, no app desktop, no app do celular, nos cartões e na planilha, em todos os estilos (Anos 80, GT4, BMW 90, Fiat 90), de dia e de noite.
- **Tons parecidos:** números vizinhos sempre ganham matizes bem diferentes. Dois números distantes podem ganhar matizes parecidos, e duas seções com o mesmo número ganham a mesma cor.
- **A cor nunca é a única pista.** O número ou o nome está sempre escrito junto.

**O quadrado**
- Mostra o número como o nome o escreve, com os zeros à esquerda: "06".
- Uma seção sem número mostra a primeira letra do nome, em maiúscula ("M" de "Mezanino"). "Sem local" mostra um traço.
- O texto é branco, em negrito, com 19px ou mais. Um número com mais de três algarismos alarga o quadrado e nunca é cortado nem diminuído.
- **Contraste:** o branco nessas cores fica perto de 3:1 nos tons amarelos e verdes, o que basta para texto grande em negrito. Por isso:
  - Texto menor que 19px em negrito nunca fica sobre a cor de uma seção.
  - No papel, o nome da seção é texto escuro sobre o tom claro, e não sobre a cor.

### A visão por seção, em detalhe

**A escolha da visão**
- Uma escolha segmentada "Lista | Por seção" ao lado do título do Estoque no desktop, e abaixo do cabeçalho no celular.
- "Lista" é o padrão, e é a lista de hoje, sem mudança.
- A escolha fica guardada no aparelho, como as colunas escondidas (localStorage no web, AsyncStorage no celular). Ela não fica no servidor, então cada aparelho lembra a sua.

**O que ela carrega**
- Todos os itens que batem com a busca e os filtros, de uma vez, e não página por página como a lista. As contagens são de todos eles.
- Ela recarrega sozinha quando outro aparelho muda o estoque, como a lista. Uma linha de marca cujo local mudou em outro lugar vai para a nova seção.

**A busca e os filtros**
- Cada linha de marca é verificada por si:
  - **Os filtros do item** (categoria, veículo, geração, versão, posição, lado, material) levam ou deixam todas as suas linhas de marca.
  - **Os filtros da linha de marca** (marca da peça, cor, local) levam ou deixam cada linha pelo próprio valor.
  - **Os filtros de situação do estoque** ("Estoque baixo", "Sem estoque") levam ou deixam o item, como na lista.
- **A busca** mostra uma linha de marca quando o nome do item bate, quando um dos códigos originais do item bate, ou quando o código desta linha bate.
  - O código de outra marca do mesmo item não traz esta linha junto. Assim, buscar um código mostra a linha desse código, na sua seção, e não as outras marcas do item em outros lugares.
  - Os códigos batem como a lista os compara, sem contar os separadores.

**A barra de seções (desktop)**
- Um botão para cada seção com linhas na tela depois da busca e dos filtros, na ordem das seções.
- Cada botão tem o quadrado e a contagem de itens da seção, com um rótulo que lê o nome e a contagem: "Seção 06, 5 itens".
- O nome também aparece ao lado do quadrado quando o quadrado não mostra número (uma seção sem número e "Sem local") e quando outra seção na tela tem o mesmo número ("A-2" e "B-2" mostram "2"). Fora isso, um quadrado com número já mostra o número, então escrever "Seção 06" ao lado de "06" só repetiria.
- O botão fica pressionado quando a seção aparece. Apertá-lo desliga ou liga a seção.
- "Todas" liga todas as seções e "Nenhuma" desliga todas.
- **O que foi ligado e desligado dura enquanto o Estoque está aberto.** Não fica salvo: o Estoque abre de novo com todas as seções ligadas. Uma seção desligada continua desligada quando uma busca a esconde e depois a traz de volta.
- Um resumo ao lado da barra conta o que aparece: "N seções · M itens · P peças".

**Os blocos**
- Um bloco por seção que aparece, na ordem das seções: duas colunas a partir de 1280px de largura, uma coluna abaixo disso, até o layout do celular.
- **O cabeçalho de cada bloco:**
  - Uma barra e um quadrado na cor da seção.
  - O nome da seção como título.
  - As contagens.
  - Um botão de imprimir que abre o diálogo de impressão só com essa seção escolhida. Ele chega com os cartões ([#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693)).
- **A tabela de cada bloco,** uma linha por linha de marca:
  - **Nome:** o nome do item, com a descrição numa segunda linha quando houver.
  - **Marca:** a marca da peça da linha.
  - **Código:** o código da linha, como está guardado, na fonte monoespaçada.
  - **Cor:** a cor da linha, ou "—" quando é "N/A".
  - **Pos.:** a posição do item. "D" para Dianteira, "T" para Traseira, "D/T" para Ambos, "—" para N/A.
  - **Qtd:** a quantidade da linha, com − e + (veja "Quantidade, em detalhe").
- **Não aparecem no bloco:** os veículos, os códigos originais, o lado, o material, a categoria, o mínimo, o preço e as fotos. Os detalhes do item mostram tudo isso.
- **A ordem das linhas dentro de um bloco** segue a ordenação e a direção escolhidas na lista.
- **Tons:**
  - Uma linha fica no tom de perigo, com "Esgotado" para leitores de tela, como a lista diz, quando a própria quantidade é 0.
  - Ela fica no tom de aviso quando a própria quantidade é maior que 0 e o total do item está no mínimo do item ou abaixo dele.
- **Abrir:** clicar numa linha, ou apertar Enter nela, abre os detalhes do item, como na lista. O − e o + não abrem.

**Telas vazias**
- Nenhum item no Estoque: a tela vazia de hoje da lista.
- A busca e os filtros não deixam nada: "Nenhuma peça com essa busca ou esses filtros."
- Todas as seções desligadas: "Escolha ao menos uma seção."
- Todas as linhas de marca sem local: uma seção, "Sem local", que a visão mostra como qualquer outra.

**No celular (o web abaixo de `card:` e o app do celular)**
- Não há barra de seções.
- As seções são uma lista de linhas de 64px, cada uma com o quadrado, o nome e as contagens.
- Uma linha abre a seção numa tela própria: um cabeçalho com a seta de voltar ("Voltar às seções"), o quadrado e o nome, e depois as linhas de marca em cards.
- Um card mostra os mesmos valores de uma linha da tabela, o − e o + com 44px e "Imprimir o cartão desta seção" num rodapé fixo embaixo.
- Uma busca mostra as linhas de marca encontradas em cards, cada uma com o quadrado da sua seção e o nome da seção no começo da linha de detalhes, no lugar da lista de seções.

### Quantidade, em detalhe

- **O que muda:** o − e o + mudam a quantidade de uma linha de marca em exatamente 1. Segurar o botão não repete o toque.
- **Na tela:** um toque aparece na hora na linha, nas contagens da seção e no resumo.
- **Ordem:** os toques de uma linha vão para a API um de cada vez, na ordem em que foram feitos, para que nenhum se perca por mais rápidos que venham. Linhas diferentes enviam os seus de forma independente.
- **Limites:** a quantidade vai de 0 a 1.000.000, como o formulário do item permite (`MAX_QUANTITY`).
  - O − não pode ser apertado no 0, e o + não pode ser apertado em 1.000.000.
  - A API recusa uma mudança que passe de qualquer limite, com 409.
- **A rota:** ela soma a mudança no próprio banco (`quantity = quantity + delta`), então dois aparelhos tocando na mesma linha ao mesmo tempo contam os dois.
- **Totais:** o total do item (a soma das suas marcas) e a situação do estoque dele mudam a cada toque.
- **Uma falha:** quando a API recusa um toque, ou não responde, esse toque e os que estavam na fila depois dele na mesma linha são desfeitos. A linha mostra a quantidade que o servidor tem, e um aviso de erro diz o nome da peça e o código.
- **No app do celular,** um toque entra na fila de mudanças do próprio app como uma movimentação de 1, com ou sem o servidor, em vez de chamar a rota. Longe do servidor ele fica na cópia do celular e é enviado depois, em ordem, cada toque contado uma vez. Só um toque que o servidor recusa é desfeito, com o mesmo aviso de erro.
- **Quem:** qualquer pessoa conectada num aparelho que o servidor aceita, as mesmas pessoas que podem salvar o formulário do item.
- **Os outros aparelhos** veem a mudança pelo feed de mudanças, como qualquer mudança da linha de marca.
- **Um limite conhecido, não resolvido aqui:** um formulário de item aberto em outro aparelho ainda guarda a quantidade que carregou. Salvá-lo grava essa quantidade por cima dos toques feitos nesse meio-tempo.

### Cartões, em detalhe

**Onde a impressão começa**
- "Imprimir cartões" no menu "Mais ações" do desktop e na folha "Mais ações" do celular.
  - A partir da visão por seção, o diálogo abre com as seções ligadas na barra de seções escolhidas.
  - A partir da lista, ele abre com todas as seções escolhidas.
- O botão de imprimir de uma seção abre o diálogo só com essa seção escolhida.

**O diálogo**
- Ele lista todas as seções do estoque inteiro, "Sem local" inclusive, sem contar a busca e os filtros, porque o papel serve para conferir prateleiras inteiras.
- Cada seção tem uma caixa de marcar, o quadrado, o nome e a contagem de itens. "Todas" e "Nenhuma" escolhem todas ou nenhuma.
- A chave "Incluir as peças sem estoque" vem ligada. Desligada, ela deixa de fora as linhas de marca com quantidade 0, e uma seção que fica sem linhas não sai em cartão, o que o diálogo avisa.
- As contagens de cartões, itens e peças são exatas. A contagem de folhas é uma estimativa feita com a altura comum das linhas, mostrada como "cerca de N folhas": um nome longo que quebra de linha pode somar uma folha.
- "Gerar PDF" não pode ser apertado sem nenhuma seção escolhida.

**O que um cartão traz**
- As linhas de marca das seções escolhidas, inteiras, na ordem das seções, nunca filtradas pela busca ou pelos filtros da tela.
- **Um cabeçalho:**
  - O quadrado.
  - O nome da seção, em texto escuro sobre o tom claro da sua cor.
  - "N itens · M peças" das linhas impressas.
- **Uma tabela com as colunas** Nome, Pos., Marca, Código, Cor, Descrição e Qtd.
  - Os valores são os da tela, como estão guardados. Um código mantém os zeros à esquerda e os separadores.
  - Uma cor ou posição N/A deixa a célula vazia.
  - Um nome quebra em mais linhas e nunca é cortado.
- **A ordem das linhas:** pelo nome do item, depois pela marca da peça, depois pelo código. Essa ordem fixa não segue a ordenação da lista, para que as mesmas seções saiam sempre do mesmo jeito.
- **Duas linhas em branco** no fim de cada cartão, com todas as células vazias, um pouco mais altas que uma linha, para escrever à mão.
- **Nunca impressos:** o preço, o mínimo, as fotos, os códigos originais, os veículos, o lado, o material e a categoria.

**As folhas**
- A4, só em retrato, com margens de 40px (cerca de 10,6mm).
- **Como os cartões entram:**
  - Uma coluna de cartões, na largura da folha.
  - Os cartões vêm um depois do outro, na ordem das seções, nunca trocados de lugar para tapar um espaço.
  - Cabem numa folha quantos cartões a altura dela permitir.
- **Um cartão que não cabe** é dividido entre linhas, nunca no meio de uma linha:
  - Cada parte repete o cabeçalho e o cabeçalho da tabela.
  - A primeira parte termina com "Continua na próxima folha →", e as partes seguintes têm o título "Seção NN · continuação".
  - Um cartão maior que uma folha inteira segue por quantas folhas precisar.
  - Uma parte sempre tem pelo menos uma linha.
  - As linhas em branco sempre ficam junto da última linha do cartão: quando não cabem abaixo dela, essa linha vai com elas para a folha seguinte.
- **O cabeçalho de cada folha:**
  - O título "Estoque por seção".
  - A primeira e a última seção escolhidas, e quantas são ("25 seções, de Seção 01 a Seção 25").
  - A data em que o PDF foi feito, no formato de data do app.
  - "Folha N de M".
- **Legível no papel:**
  - Texto com 12px (9pt) ou mais, e linhas de 1px ou mais grossas.
  - Tinta quase preta.
  - Ele se lê numa impressora preto e branco, porque o número e o nome estão escritos em todo cartão.

**O arquivo**
- **Nome:** `cartoes-estoque-AAAA-MM-DD.pdf`, pelo dia em que foi feito.
- **No web:** a página de impressão abre o diálogo de impressão do navegador, cujo "Salvar como PDF" salva o arquivo. A página define as próprias margens, para que o navegador deixe de fora o próprio cabeçalho e rodapé onde ele permite.
- **No app desktop:** o PDF é salvo sem o diálogo de impressão (o `printToPDF` do Electron), onde a pessoa escolher.
- **No app do celular:** o PDF vai para o compartilhamento, para imprimir, salvar ou mandar.
- **Em nenhum outro lugar:** o arquivo é feito no aparelho. Nada fica guardado no servidor nem é mandado para outro lugar.
- **Tamanho:** não há limite de seções nem de folhas, e o diálogo mostra as contagens antes de o arquivo ser feito.

### Campos a conferir e a planilha

- **Campos a conferir:** os detalhes estão na [#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696). Esta spec só define como eles aparecem por seção:
  - No tom de perigo, com "Conferir", na visão.
  - Com um "?" ao lado do valor nos cartões, para serem lidos em preto e branco.
- **A planilha:** os detalhes estão na [#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697). Ela traz as mesmas linhas dos cartões: as seções escolhidas, inteiras, com a mesma chave para as linhas sem estoque, na mesma ordem. O nome é `estoque-AAAA-MM-DD.xlsx`.

### Idiomas e acessibilidade

- **Idiomas:**
  - Todo texto das telas, do diálogo, dos cartões e da planilha está nos catálogos, em português e inglês, e segue o idioma do app.
  - Os nomes das seções e os dados das peças saem como foram digitados, sem tradução.
  - "Sem local" é "No location" em inglês.
- **Acessibilidade:**
  - O bloco de cada seção é uma região com o título dela como rótulo.
  - Cada botão de seção diz se está pressionado.
  - O − e o + têm o nome do que fazem e da peça: "Tirar uma de Palio TRAS Parachoque 0168".
  - Uma quantidade que muda é lida pelos leitores de tela.
  - Tudo é alcançado pelo teclado, na ordem de leitura.
  - No celular, todo controle tem pelo menos 44px.

### O que não muda

- A visão em lista, as colunas, a ordenação e as páginas dela. As quantidades dela ganharam o mesmo − e + depois, na [#748](https://github.com/ChrisCamilo/apc-universal-repair/issues/748).
- O formulário do item e o `PATCH /items/:id`.
- A importação e a exportação de CSV, e o formato delas. A coluna `location` já existe.
- A exportação para o Mercado Livre.
- O tutorial do Estoque.

### Dados e testes

- **Dados de teste:** os testes e a demo usam o estoque de teste dos substitutos. Esse estoque ganha locais em algumas seções, "Sem local" inclusive, para que a visão e os cartões tenham o que mostrar.
- **Nenhum dado real de loja no repositório:** o estoque real de nenhuma loja entra nele, o do caderno inclusive, porque ele é público.

### Decisões

- **Uma linha de marca sem estoque aparece como o Estoque já mostra:** perigo, com "Esgotado". O amarelo do caderno para o 0 não é mantido; o amarelo (aviso) continua sendo a cor do estoque baixo.
- **O ano fica na descrição por enquanto.** Ele é da geração do veículo em que a peça serve, que o Catálogo guarda. Ligar os dois é trabalho para depois.
- **Os campos lidos com dúvida** têm uma task própria, com uma coluna no CSV. Até lá, a importação deixa uma nota na descrição.
- **A exportação em CSV não muda.** A exportação em .xlsx é uma task própria, com a biblioteca auditada.
- **Os cartões são impressos a partir de uma página web,** salva em PDF pelo navegador no web e pelo Electron no desktop. O app do celular, que não tem página web, desenha as mesmas folhas com o próprio gerador de PDF do Android (`PdfDocument`) e as fontes que ele traz, então nenhuma biblioteca é adicionada.
- **No desktop, "Imprimir cartões" fica no menu "Mais ações",** com um botão de imprimir em cada seção. A barra fica só com a busca, "Mais ações" e "Novo item".
- **Os cartões e a planilha não contam a busca nem os filtros.** O papel serve para conferir prateleiras inteiras.

### Riscos

- **Quantidades perdidas.** O formulário salva o item inteiro, então duas mudanças rápidas, ou dois aparelhos, podem sobrescrever uma à outra. O − e o + passam por uma rota que soma a mudança no próprio banco, e os toques são enviados em ordem. Um formulário de item aberto em outro lugar continua sendo um risco (veja "Quantidade, em detalhe").
- **Nomes longos na impressão.** Um nome ou uma cor que quebra de linha deixa a linha mais alta. Por isso a página mede cada linha antes de paginar, e um cartão que não cabe continua na folha seguinte como continuação.
- **Cores das seções.** As regras de contraste acima mantêm o texto legível, e o cartão se lê em preto e branco.
- **Locais digitados de jeitos diferentes.** "Seção 6" e "Seção 06" são duas seções com a mesma cor. A visão mostra as duas lado a lado, o que deixa a diferença fácil de ver e corrigir.
- **Mudanças sem o servidor.** Um − ou + feito longe do servidor sincroniza como qualquer mudança da quantidade da linha de marca, resolvida como o modo offline resolve conflitos.
- **Estoque grande.** A visão carrega todos os itens que batem de uma vez. Milhares de linhas de marca ainda precisam rolar sem travar. Se não rolarem, a task que descobrir isso desenha só os blocos na tela, sem mudar o que a visão mostra.

### Tasks

| Ordem | Task | Bloqueada por |
|---|---|---|
| 1 | [#691](https://github.com/ChrisCamilo/apc-universal-repair/issues/691) A visão por seção (web, desktop e o web no celular) | esta spec |
| 2 | [#692](https://github.com/ChrisCamilo/apc-universal-repair/issues/692) − e + por uma rota que soma a diferença | #691 |
| 3 | [#693](https://github.com/ChrisCamilo/apc-universal-repair/issues/693) Os cartões A4 coloridos | #691 |
| 4 | [#694](https://github.com/ChrisCamilo/apc-universal-repair/issues/694) A visão por seção no app do celular | #691, #692 |
| 5 | [#695](https://github.com/ChrisCamilo/apc-universal-repair/issues/695) Os cartões pelo app do celular | #693, #694 |
| 6 | [#696](https://github.com/ChrisCamilo/apc-universal-repair/issues/696) Os campos a conferir | #691 |
| 7 | [#697](https://github.com/ChrisCamilo/apc-universal-repair/issues/697) A exportação em .xlsx | #691 |

Todas fazem parte da épica do Estoque ([#20](https://github.com/ChrisCamilo/apc-universal-repair/issues/20)). Onde o texto de uma task e esta spec discordarem, vale a spec, e a task é corrigida. O design é o canvas "Estoque por seção no APC": a visão no desktop, o diálogo de impressão, duas folhas A4 e as telas do celular. Só o dono do projeto pode abri-lo, como os mockups do Redesign Mobile.
