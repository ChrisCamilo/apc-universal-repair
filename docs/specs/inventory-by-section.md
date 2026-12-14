# Inventory by section · Estoque por seção

[🇺🇸 English](#-english-us) · [🇧🇷 Português](#-português-brasil)

---

## 🇺🇸 English (US)

Many shops keep their parts on numbered shelf sections, and check the stock shelf by shelf, often on paper. This spec covers how the Inventory shows, changes, prints and exports the stock by section. Its tasks are listed at the end, in the order they are done.

### The problem

A shop's handwritten notebook went into the Inventory through the CSV import, each part's location holding its section ("Seção 01" to "Seção 25"). The Inventory only shows one list, though:

- Seeing one section takes filtering by location every time.
- The list never shows where a section ends, or how many items and pieces it holds.
- A quantity changes only in the item form, which saves the whole item.
- Checking the shelves on paper takes building a spreadsheet by hand.

### Requirements

1. **A view by section** beside the list: the stock grouped by location, in section order.
   - Each section has its color and counts.
   - A section bar turns sections on and off.
   - The search and the filters work as in the list.
2. **− and + on each part** of that view, each tap saved, in order, however fast they come.
3. **Colored A4 cards** of the chosen sections, to print and fill in by hand.
4. **The same view and cards in the phone app,** working offline on the phone's copy.
5. **Fields to check:** a value read with doubt stays marked until someone confirms it.
6. **A spreadsheet (.xlsx)** of the chosen sections, ready to filter and add up.

### The model

- **A section is a brand's `location`.** No table is added:
  - The location's text is the section's name.
  - An item with brands in different locations shows in each of them, once per brand.
- **Order:**
  - First the locations with a number in their name, by the first number in it ("Seção 06" is 6), then by name.
  - Then the other locations, by `nameKey`.
  - Then the brands with no location, as "Sem local".
- **Counts:** a section's items are its brand rows, and its pieces are the sum of their quantities.
- **Every part in the Inventory takes part,** not only the imported ones. A brand goes into the section of its location, whether typed in the item form or read from the CSV's `location` column. A location with no number, such as "Mezanino", is a section like the others. "Sem local" is a section too:
  - It shows in the view by section.
  - It can be chosen in the print dialog.
  - It prints as a card of its own, so the parts with no location can still be checked on paper.
- **Color:** it comes from the section's number and is never stored, so it is the same on every screen, on paper and in the spreadsheet.
  - The hue is the number times the golden angle (137.508°), modulo 360, at 58% saturation and 38% lightness.
  - A location with no number takes a stable hash of its `nameKey` in place of the number.
  - **Contrast:** white text on these colors falls near 3:1 in the yellow and green hues. So:
    - The number sits on its swatch large and bold, 19px or more, where 3:1 passes.
    - Smaller text never sits on the section's color.
    - On paper, the section's name is dark text on a light tint of its color (93% lightness).
- **Shared code:** the grouping, the order, the counts, the color and the cards' pagination live in `packages/domain`, so web, mobile, the print and the spreadsheet agree.

### Decisions

- **A part with no stock shows as the Inventory shows it today:** danger, with "Sem estoque". The notebook's yellow for 0 is not kept; yellow (warn) stays the color of low stock.
- **The year stays in the description for now.** It belongs to the generation of the vehicle the part fits, which the Catalog holds. Tying them is later work.
- **The fields read with doubt** get a task of their own, with a column in the CSV. Until then the import leaves a note in the description.
- **The CSV export doesn't change.** The .xlsx export is a task of its own, with its library audited.
- **The cards are printed from a web page:**
  - The web opens the browser's print dialog, whose "Salvar como PDF" saves the file.
  - The desktop app saves the PDF itself (Electron's `printToPDF`).
  - The phone app needs a library to write the PDF, audited like any other.
- **On the desktop, "Imprimir cartões" sits in the "Mais ações" menu,** with a print button on each section. The toolbar keeps only the search, "Mais ações" and "Novo item".

### Risks

- **Lost quantities.** The item form saves the whole item, so two quick changes, or two devices, can overwrite each other. − and + go through a route that adds the change in the database itself, and the taps are sent in order.
- **Long names in print.** A name or a color that wraps makes its row taller. So the page measures each row before paging, and a card that doesn't fit goes on to the next sheet as its continuation, with the blank rows only at its end.
- **Section colors.** The contrast rules above keep the text legible, and the printed card reads in grayscale.
- **Offline changes.** A − or + made away from the server syncs as any change of the brand's quantity, settled as the offline mode settles conflicts.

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

All are part of the Inventory epic ([#20](https://github.com/ChrisCamilo/apc-universal-repair/issues/20)). The design is the canvas "Estoque por seção no APC": the desktop view, the print dialog, two A4 sheets and the phone's screens. Only the project's owner can open it, as with the Mobile Redesign's mockups.

---

## 🇧🇷 Português (Brasil)

Muitas lojas guardam as peças em seções numeradas de prateleira e conferem o estoque prateleira por prateleira, muitas vezes no papel. Esta spec cobre como o Estoque mostra, altera, imprime e exporta o estoque por seção. As tasks estão no fim, na ordem em que são feitas.

### O problema

O caderno de estoque escrito à mão de uma loja entrou no Estoque pela importação de CSV, com a seção de cada peça no local ("Seção 01" a "Seção 25"). Mas o Estoque só mostra uma lista:

- Ver uma seção exige filtrar pelo local toda vez.
- A lista não mostra onde uma seção termina, nem quantos itens e peças ela tem.
- A quantidade só muda no formulário do item, que salva o item inteiro.
- Conferir as prateleiras no papel exige montar uma planilha à mão.

### Requisitos

1. **Uma visão por seção** ao lado da lista: o estoque agrupado pelo local, na ordem das seções.
   - Cada seção tem a sua cor e as suas contagens.
   - Uma barra de seções liga e desliga cada uma.
   - A busca e os filtros valem como na lista.
2. **− e + em cada peça** dessa visão, com cada toque salvo, em ordem, por mais rápidos que venham.
3. **Cartões A4 coloridos** das seções escolhidas, para imprimir e preencher à mão.
4. **A mesma visão e os cartões no app do celular,** funcionando sem o servidor, na cópia do celular.
5. **Campos a conferir:** um valor lido com dúvida fica marcado até alguém confirmar.
6. **Uma planilha (.xlsx)** das seções escolhidas, pronta para filtrar e somar.

### O modelo

- **Uma seção é o `location` de uma marca.** Nenhuma tabela é criada:
  - O texto do local é o nome da seção.
  - Um item com marcas em locais diferentes aparece em cada um deles, uma vez por marca.
- **Ordem:**
  - Primeiro os locais com um número no nome, pelo primeiro número ("Seção 06" é 6), depois pelo nome.
  - Depois os outros locais, pelo `nameKey`.
  - Por último as marcas sem local, como "Sem local".
- **Contagens:** os itens de uma seção são as suas linhas de marca, e as peças são a soma das quantidades.
- **Todas as peças do Estoque entram,** não só as importadas. Uma marca vai para a seção do seu local, digitado no formulário do item ou lido da coluna `location` do CSV. Um local sem número, como "Mezanino", é uma seção como as outras. "Sem local" também é uma seção:
  - Aparece na visão por seção.
  - Pode ser escolhida no diálogo de impressão.
  - Sai num cartão próprio, para que as peças sem local também possam ser conferidas no papel.
- **Cor:** sai do número da seção e nunca é guardada, então é a mesma em todas as telas, no papel e na planilha.
  - O matiz é o número vezes o ângulo áureo (137,508°), módulo 360, com saturação 58% e luminosidade 38%.
  - Um local sem número usa um hash estável do seu `nameKey` no lugar do número.
  - **Contraste:** o texto branco nessas cores fica perto de 3:1 nos tons amarelos e verdes. Por isso:
    - O número fica grande e em negrito no quadrado, com 19px ou mais, onde 3:1 basta.
    - Texto menor nunca fica sobre a cor da seção.
    - No papel, o nome da seção é texto escuro sobre um tom claro da cor (luminosidade 93%).
- **Código compartilhado:** o agrupamento, a ordem, as contagens, a cor e a paginação dos cartões ficam em `packages/domain`, para que web, celular, impressão e planilha concordem.

### Decisões

- **Uma peça sem estoque aparece como o Estoque já mostra:** perigo, com "Sem estoque". O amarelo do caderno para o 0 não é mantido; o amarelo (aviso) continua sendo a cor do estoque baixo.
- **O ano fica na descrição por enquanto.** Ele é da geração do veículo em que a peça serve, que o Catálogo guarda. Ligar os dois é trabalho para depois.
- **Os campos lidos com dúvida** têm uma task própria, com uma coluna no CSV. Até lá, a importação deixa uma nota na descrição.
- **A exportação em CSV não muda.** A exportação em .xlsx é uma task própria, com a biblioteca auditada.
- **Os cartões são impressos a partir de uma página web:**
  - O web abre o diálogo de impressão do navegador, cujo "Salvar como PDF" salva o arquivo.
  - O app desktop salva o PDF sozinho (o `printToPDF` do Electron).
  - O app do celular precisa de uma biblioteca para escrever o PDF, auditada como qualquer outra.
- **No desktop, "Imprimir cartões" fica no menu "Mais ações",** com um botão de imprimir em cada seção. A barra fica só com a busca, "Mais ações" e "Novo item".

### Riscos

- **Quantidades perdidas.** O formulário salva o item inteiro, então duas mudanças rápidas, ou dois aparelhos, podem sobrescrever uma à outra. O − e o + passam por uma rota que soma a mudança no próprio banco, e os toques são enviados em ordem.
- **Nomes longos na impressão.** Um nome ou uma cor que quebra de linha deixa a linha mais alta. Por isso a página mede cada linha antes de paginar, e um cartão que não cabe continua na folha seguinte como continuação, com as linhas em branco só no fim.
- **Cores das seções.** As regras de contraste acima mantêm o texto legível, e o cartão impresso se lê em tons de cinza.
- **Mudanças sem o servidor.** Um − ou + feito longe do servidor sincroniza como qualquer mudança da quantidade da marca, resolvida como o modo offline resolve conflitos.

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

Todas fazem parte da épica do Estoque ([#20](https://github.com/ChrisCamilo/apc-universal-repair/issues/20)). O design é o canvas "Estoque por seção no APC": a visão no desktop, o diálogo de impressão, duas folhas A4 e as telas do celular. Só o dono do projeto pode abri-lo, como os mockups do Redesign Mobile.
