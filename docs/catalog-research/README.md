# Pesquisa do Catálogo: gerações, versões e motores

O relatório de confiança dos veículos que o APC traz no Catálogo: de onde veio cada dado, quanto confiar nele e o que ainda falta revisar.
Hoje são 30 modelos: Corsa, Classic, Gol, Celta, Prisma, Agile, HB20, Montana, Opala, Honda Fit, Uno, Palio, Ford Ka, Astra, Cruze, Onix, Fox, Polo, up!, Argo, Fiorino, Mobi, Siena, Strada, Toro, Fiesta, Civic, Corolla, Kwid e Peugeot 207.

| Arquivo | O que é |
|---|---|
| [catalog-vehicles.json](catalog-vehicles.json) | Os dados, na árvore do Catálogo (marca > modelo > geração > versão > período > motor), com a confiança e as notas de cada geração. |
| [tree.html](tree.html) | A árvore visual dos dados: abas por marca, busca, a linha do tempo das gerações de cada modelo e a confiança de cada geração. Lê o JSON ao lado, então precisa ser aberta por um servidor (`python -m http.server` nesta pasta) ou publicada como Artifact junto com o JSON. |
| [`scripts/catalog-migration.mjs`](../../scripts/catalog-migration.mjs) | Escreve a migration de dados do JSON, para PostgreSQL e SQLite. |

Os campos `confidence` e `notes` não vão para o banco: servem para a revisão.
Os dados entraram no APC pela migration `20261202000000_catalog_vehicles`, testada em `apps/api/src/db/migrations/catalogVehicles.db-test.ts`, o Prisma pela `20261214000000_catalog_prisma`, testada em `catalogPrisma.db-test.ts`, e os 17 carros do Astra ao Peugeot 207 pela `20261222000000_catalog_more_vehicles`, testada em `catalogMoreVehicles.db-test.ts`.

## Como adicionar carros

1. Pesquisar cada carro na Wikipedia em português e em inglês e conferir na imprensa e em fichas técnicas o que as páginas deixam fraco ou contraditório.
2. Acrescentar o carro ao `catalog-vehicles.json`, com as convenções abaixo, a confiança e as notas de cada geração, e acrescentar a este relatório a confiança, os conflitos e as fontes dele.
3. Abrir a `tree.html` para revisar a árvore antes de gerar a migration.
4. Gerar a migration só dos carros novos, com um nome e um bloco de ids novos (os da `20261202000000_catalog_vehicles` começam com `ca7a5000`, os da `20261214000000_catalog_prisma` com `ca7a5001`, e os da `20261222000000_catalog_more_vehicles` com `ca7a5002`):

   ```powershell
   node scripts/catalog-migration.mjs --name <data>_catalog_<carro> --ids <próximo bloco> --models "<Marca>/<Modelo>"
   ```

   O script confere as regras do Catálogo antes de escrever e para no primeiro erro.
5. Criar o teste da migration ao lado do `catalogVehicles.db-test.ts` e rodar `pnpm --filter @apc/api test:db`.

## Números

| | Total |
|---|---|
| Modelos | 30 |
| Gerações | 73 |
| Versões | 324 |
| Períodos | 440 |
| Motores | 489 |

## Como foi feito

1. Para cada carro foram lidas a página da Wikipedia em português e a em inglês, com o pedido de anotar só o que as páginas dizem e onde elas discordam.
2. As páginas longas (Gol, Uno, Palio, Ka, Opala, Corsa, HB20) só vieram palavra por palavra até uns 40 mil caracteres. O resto veio resumido. Nesses carros, o que só aparece no resumo tem confiança mais baixa.
3. Os pontos em que as páginas eram fracas ou se contradiziam foram checados na imprensa automotiva e em fichas técnicas (ver Fontes).
4. Onde as fontes não ligam um motor a uma versão, as versões vêm juntas num só nome ("Life / Spirit / Super / Energy"), em vez de inventar a ligação.
5. Nos 17 carros do Astra ao Peugeot 207, a imprensa e os guias de usados dão os anos e as potências que as Wikipedias não têm. Um dado que nenhuma página lida confirma fica fora do resumo, e a confiança baixa.
6. Os anos das gerações foram comparados com os anos em que fabricantes e lojas vendem os para-choques (ver "O que os códigos das peças confirmam"). Os códigos só servem para anos: não dizem nada de versões nem de motores. As páginas de produto da Lumax e alguns artigos da imprensa foram abertos por um script pequeno, uma vez cada; o resto, um a um.

## Convenções

- **Anos:** ano-modelo do mercado brasileiro, quando dá para saber. Um carro lançado em outubro de 2009 como "2010" começa em 2010.
- **Gerações:** gerações de verdade. As reestilizações ficam nas notas, com uma exceção: o Gol, em que cada reestilização vira uma geração, do G1 ao G8, porque é assim que oficinas e catálogos de peças falam dele.
- **Nomes:** G1, G2, G3… em todos os modelos, os mesmos nomes que o Catálogo dá a uma geração criada pelo estoque.
- **Modelos:** os das listas do APC (`STARTING_VEHICLE_BRANDS`). Por isso o Classic, o Sedan do Corsa G1 vendido com outro nome, é um modelo próprio, como nas listas.
- **Potência:** "gasolina / etanol" quando o motor é flex.
- **Numeração:** conta da primeira geração vendida no Brasil. O G1 do Corolla é a sétima geração mundial, o do Civic a quinta, o do Fiesta a terceira e o do Polo o Polo Classic.
- **Carro ainda em produção:** a geração fica sem ano final, e os períodos vão até o último ano-modelo encontrado (2026, quando a fonte só diz que a versão segue à venda).
- **Elétricos:** ficam de fora. O Catálogo pede cilindrada e cilindros em todo motor, e um elétrico não os tem. É o caso do Kwid E-Tech (48 kW, 65 cv).

## Confiança por geração

| Carro | Alta | Média | Baixa |
|---|---|---|---|
| Corsa | G1 e G2 | | |
| Classic | | G1 | |
| Celta | | G1 | |
| Prisma | | G1 e G2 | |
| Agile | G1 | | |
| Montana | G2 e G3 | G1 | |
| Opala | | G1, G2 e G3 | |
| Gol | | G1, G2, G5, G6, G7, G8 | G3, G4 |
| Uno | | G1 | G2 (Novo Uno) |
| Palio | G2 | G1 | |
| Ka | | G1, G2 e G3 | |
| HB20 | | G1 e G2 | |
| Fit | G2 e G3 | G1 | |
| Astra | G1 | G2 | |
| Cruze | G1 e G2 | | |
| Onix | G1 e G2 | | |
| Fox | G1 | | |
| Polo | G3 | G1 e G2 | |
| up! | G1 | | |
| Argo | G1 | | |
| Fiorino | G3 | G2 | G1 |
| Mobi | G1 | | |
| Siena | G2 (Grand Siena) | G1 | |
| Strada | G2 | G1 | |
| Toro | G1 | | |
| Fiesta | G3 e G4 | G1 e G2 | |
| Civic | G3 a G7 | G1 e G2 | |
| Corolla | G3 a G6 | G1 e G2 | |
| Kwid | G1 | | |
| 207 | | G1 | |

## O que os códigos das peças confirmam

Anos em que a Lumax (fabricante) e as lojas vendem o para-choque, contra os anos daqui. Uma faixa que começa um ano antes costuma ser o ano de lançamento, e não o ano-modelo.

| Carro | Peça e anos | O que diz da geração |
|---|---|---|
| Astra G2 | [DTS 1793, 1999–2002](https://www.lojadomecanico.com.br/produto/140745/35/824/para-choque-dianteiro-astra-1999-2002-dts-1793) · [Lumax 0206, 2007–2014](https://www.lumaxautomotive.com/produto/parachoque/10-gm-0206/) | O começo e a fase antes da reestilização batem. O 2014 da Lumax não: a produção acabou em 2011. |
| Onix G1 | [Lumax 0585, 2013–2017](https://www.lumaxautomotive.com/produto/parachoque/10-gm-0585/) · [DTS 1763, 2012–2016 e Joy até 2019](https://www.lojadomecanico.com.br/produto/147742/35/824/para-choque-dianteiro-onix-2012-2013-2014-2015-2016-onix-prisma-joy-2016-2017-2018-2019-preto-liso-com-grade-sem-farol-dts-1763) | Confirma a reestilização da linha 2017 e o Joy com a frente antiga até 2019. |
| Fox G1 | [DTS 6439, 2003–2010](https://www.lojadomecanico.com.br/produto/147703/35/824/para-choque-traseiro-fox-2003-2004-2005-2006-2007-2008-2009-2010-preto-liso-parcial-dts-6439) · [DTS 6438, 2011–2014](https://www.lojadomecanico.com.br/produto/140714/35/824/para-choque-dianteiro-fox-2011-2014-dts-6438) · [DTS 6526, 2014–2022](https://www.lojadomecanico.com.br/produto/621455/35/823/para-choque-traseiro-preto-liso-com-furo-para-sensor-volkswagen-fox-2014-a-2022-dts-6526-e) | Confirma o começo, o fim em 2022 e as três fases. |
| up! G1 | [DTS 6551, 2014–2017](https://www.lojadomecanico.com.br/produto/621478/35/823/parachoque-traseiro-volkswagen-up-2014-2017-preto-liso-com-furo-para-sensor-dts-6551) · [DTS 6158, 2017–2023](https://www.lojadomecanico.com.br/produto/621477/35/823/parachoque-dianteiro-volkswagen-up-2017-2023-preto-liso-dts-6158) | Confirma o começo e a reestilização. O 2023 não: a produção acabou em 2021. |
| Argo G1 | [DTS 3363, 2017–2024](https://www.lojadomecanico.com.br/produto/572262/35/823/parachoque-traseiro-preto-liso-sem-furo-para-sensor-fiat-argo-dts-3363) | Confirma uma geração só, contada do lançamento (2017). |
| Fiorino G2 | [Lumax 0069, 2004–2005](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0069/) · [DTS 3230, 2006–2013](https://www.lojadomecanico.com.br/produto/140694/35/824/para-choque-dianteiro-unofiorino-2006---2013-dts-3230) | Confirma o fim em 2013 e a reestilização de 2004. |
| Mobi G1 | [DTS 3560, 2017–2020](https://www.lojadomecanico.com.br/produto/147725/35/824/para-choque-dianteiro-mobi-2017-2018-2019-2020-preto-liso-com-e-sem-farol-dts-3560) | Confirma o começo em 2017. |
| Siena G1 | [Lumax 0087, 1996–2002](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0087/) · [Lumax 0093, 2001–2007](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0093/) · [Lumax 0103, desde 2004](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0103/) | A peça é a mesma do Palio, por isso conta de 1996. Confirma as reestilizações de 2001 e 2004. |
| Strada G1 | [Lumax 0117, 2009–2012](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0117/) · [Lumax 0957, 2014–2018](https://www.lumaxautomotive.com/produto/parachoque/10-ft-0957/) · [DTS 3492, 2014–2020](https://www.lojadomecanico.com.br/produto/147729/35/824/para-choque-dianteiro-strada-working-2014-2015-2016-2017-2018-2019-2020-cinza-texturizado-sem-farol-dts-3492) | Confirma o fim em 2020 e a reestilização da linha 2009. A seguinte é da linha 2013 aqui; as peças contam de 2014. |
| Fiesta G3 | [Lumax 0231, 2003–2007](https://www.lumaxautomotive.com/produto/parachoque/10-fd-0231/) · [Lumax 0237, 2008–2010](https://www.lumaxautomotive.com/produto/parachoque/10-fd-0237/) · [Lumax 0507, 2011–2014](https://www.lumaxautomotive.com/produto/parachoque/10-fd-0507/) | Confirma a geração inteira e as duas reestilizações. |
| Kwid G1 | [DTS 4011, 2017–2020](https://www.lojadomecanico.com.br/produto/147752/35/606/spoiler-dianteiro-kwid-2017-2018-2019-2020-inferior-preto-texturizado-dts-4011) · [DTS 4017, 2022–2025](https://www.lojadomecanico.com.br/produto/621461/35/823/para-choque-dianteiro-inferior-preto-texturizado-kwid-2022-a-2025-dts-4017) | Confirma o começo (lançamento em 2017) e a reestilização de 2022. |
| Gol G2 | [DTS 6300, 1995–2005](https://www.lojadomecanico.com.br/produto/140706/35/824/para-choque-traseiro-gol-g2-1995-2005-dts-6300) | Foi o que mostrou que o G2 não acabava em 1999. |
| Celta G1 | [DTS 1744, 2007–2016](https://www.lojadomecanico.com.br/produto/147734/35/824/para-choque-traseiro-celta-2007-2008-2009-2010-2011-2012-2013-2014-2015-2016-preto-liso-dts-1744) · [Celta 2012–2016 e Prisma 2012](https://www.bite.com.br/46669-parachoque-dianteiro-celta-2012-a-2016---prisma-2012-liso-/p) | Mostrou o ano-modelo 2016. |

- **Conferidos sem mudança:** Uno, Palio, Montana, Prisma, Corsa, Classic, HB20, Fit, Ka e os outros Gol. As faixas batem ou contam do ano de lançamento.
- **Sem código com anos numa página pública:** Agile, HB20 G2, Fit G3, Civic, Corolla, Cruze, Polo, Toro e 207 têm só anúncios de lojas ou nada. Os anos deles vêm só das outras fontes.

## O que muda no Catálogo que já existe

A migration `20261106000000_catalog` já trazia alguns destes carros, com as gerações chamadas "Primeira geração", "Segunda geração" e "Terceira geração". A `20261202000000_catalog_vehicles` as renomeia para G1, G2 e G3 (a do Chevette também), para que o mesmo carro não fique com duas gerações de nomes diferentes. O que o Catálogo já tem fica: uma versão ou período que ele tem não é trocado, e só entra o que falta.

- **Opala:** as três gerações (1968–1974, 1975–1979, 1980–1992) batem com G1, G2 e G3. A pesquisa começa o G1 em 1969 (ano-modelo; foi apresentado em novembro de 1968). As versões Comodoro, Diplomata e SS do G3 já existem; os anos 1985 e 1986 do Diplomata ficam dentro do período 1980–1987.
- **Gol:** o Catálogo tem o G1 como 1980–1994. As duas Wikipedias dizem 1980–1996, porque o Gol 1000 seguiu até 1996. O GTS 1989 já existe e cabe no período 1987–1994.
- **Uno:** o G1 de 1984–2013 bate. O Mille 1991 já existe e cabe no período 1990–1994.
- **Marcas novas:** Hyundai (`HY`) e Honda (`HO`). Chevrolet, Volkswagen, Fiat e Ford já estão no Catálogo.
- **Prisma:** não está nas listas (`STARTING_VEHICLE_BRANDS`). A migration dele o cria na Chevrolet, a não ser que a lista já tenha um Prisma, como o que a importação de um CSV de estoque cria.
- **Gol G2:** passa de 1995–1999 para 1995–2005, com a versão Special, que manteve a carroceria "bolinha" ao lado do G3.
- **Celta G1:** passa de 2000–2015 para 2000–2016, com o LT como ano-modelo 2016.
- **Os outros 17 carros:** já estão no Catálogo sem nenhuma geração, vindos das listas. Uma geração que o usuário tenha criado com o mesmo nome fica, e recebe o que falta. Toyota, Renault e Peugeot também já existem.

## Conflitos entre as fontes e o que foi escolhido

### Corsa e Classic
- Os anos dos motores do G2 mudam de um a dois anos entre a lista da PT, a ficha da PT e a EN: o 1.4 Econo.Flex começa em 2007 (lista PT), 2008 (texto PT) ou 2008 (EN). Escolhido: 2008.
- Classic: a EN diz que acabou em outubro de 2016; a PT diz que o sedan saiu do Brasil no fim de 2011, o que parece confundir com o Classic argentino. Escolhido: 2016.
- GSi: a PT dá 1994–1996, 1995–1996 e "fevereiro de 1995 a agosto de 1996". Escolhido: 1995–1996.

### Celta
- Segunda reestilização: 2012 (PT) ou 2011 (EN). Fica na nota; as versões LS e LT começam em 2012.
- Fim do 1.4: "alguns meses depois da reestilização de 2006" (PT), 2005 (ficha PT) ou 2007 (EN). Escolhido: até 2005.
- A ficha da PT diz VHC-E até 2016, e a produção acabou em abril de 2015. A FIPE lista o LT 1.0 como ano-modelo 2016 (código 004321-4), e os para-choques são vendidos até 2016. Escolhido: 2016. A imprensa não fala de uma linha 2016.

### Prisma
- Não há página própria: a PT redireciona para o Onix Plus, e a EN só separa o Mk I (sedã do Celta, 2006–2012) do Mk II (sedã do Onix, 2013–2019). Os dados vieram dessas páginas, das do Celta e do Onix e da imprensa.
- Lançamento do G1: segundo semestre de 2006 (PT) ou começo de 2007 (EN, página do Celta). Escolhido: modelo 2007.
- 1.4 Econo.Flex do G1: o quadro da PT dá 105 cv; o texto da PT e a imprensa dão 89/97 cv até 2008 e 95/97 cv depois. Escolhido: os do texto. O torque com etanol de 2007 é 13,0 kgfm na PT e 12,9 na Shopcar; o resumo não o traz.
- Versões do G1: as Wikipedias não as dão. Joy e Maxx (1.4 desde 2007, 1.0 ou 1.4 desde 2009) e, na linha 2012, LS 1.0 e LT 1.4 vieram da imprensa e das fichas. O ano em que Joy e Maxx saem não foi confirmado.
- Lançamento do G2: fevereiro de 2013 (EN, texto do Onix) contra 2012 no quadro do Onix. Escolhido: 2013.
- Automático do G2: desde 2018 (PT) contra o 2º semestre de 2013 no 1.4 (imprensa, com preços de setembro de 2013). Escolhido: 2013.
- LS no G2: só a Vrum a cita no lançamento; as outras fontes dão LT (1.0 e 1.4) e LTZ (1.4). Ficou de fora.
- Advantage do G2: linha 2015 com 1.0, linha 2016 com 1.4 automático e linha 2019; não achei as linhas 2017 e 2018.
- Joy Plus: em 2019 o Prisma Joy passou a se chamar Joy Plus e foi vendido até 2021 (PT). Fica no G2 do Prisma por ser o mesmo carro, e o G2 vai até 2021.

### Agile
- Cilindrada: 1.398 cm³ (PT) contra 1.389 cm³ (EN). O 1.4 Família I tem 1.389 cm³.
- Potência no Brasil: 92 cv (PT, número argentino) contra 97/102 cv flex (EN). Escolhido: 97/102 cv.
- Easytronic no LTZ: 2012 ou 2013 dentro da própria PT (lançado em novembro de 2012). Escolhido: modelo 2013.

### Montana
- G1: até 2010 (texto EN) ou 2011 (ficha EN). Escolhido: 2010.
- 1.4 do G2: 97/102 cv (Autoo, Autopapo e Olho no Carro) ou 94/99 cv (auto-data e fichas de 2019 e 2020). Escolhido: 97/102 cv, o mais comum.
- 1.2 turbo da terceira: flex (PT) contra gasolina (EN). No Brasil ele é flex.
- O 1.3 Multijet diesel da EN não foi vendido no Brasil, por isso ficou de fora.

### Opala
- O 250-S estreia em julho de 1974 (EN) ou em 1975 (PT). Escolhido: 1975.
- Diplomata: lançado em novembro de 1979 (EN) como modelo 1980 (PT). Os dois batem com 1980.
- As potências variam muito: a EN dá números brutos e líquidos e um 151-S com 80 PS que parece errado; a tabela da PT veio do resumo, não do texto. Os resumos dos motores trazem só os números em que as fontes concordam.
- 250 do G1: 140 hp brutos (EN) contra 130 cv (PT), que deve ser a potência líquida. O resumo não traz a potência.
- A página da Caravan não foi lida.

### Gol
- Fim do G2: a carroceria saiu do resto da linha em 1999, mas ficou no Special 1.0 8V. Um blog dá o fim em agosto de 2005, e os para-choques do G2 são vendidos para 1995–2005. O texto do AutoPapo também pode ser lido como um fim anterior, com a chegada do City. Escolhido: 2005.
- Fim do motor a ar: fim de 1986 (PT) contra 1985 (EN). Escolhido: 1986 (o BX manteve o boxer).
- GTS: só álcool desde 1987 (PT) contra 94 cv gasolina / 99 cv álcool (EN). O resumo traz os números da EN.
- O AP-1600 8V de volta ao CL vem só do resumo da PT. Precisa de confirmação.
- AT-1000: 57 e 69 cv (PT) contra 54 e 76 cv (EN). Sem uma terceira fonte, o resumo não traz a potência.
- O 1.0 16V Turbo é EA-111 na PT e AT-1000 na EN. O resumo não traz o nome do motor.
- A PT não chama a terceira reestilização de G8; a EN a chama de "terceira reestilização (2018–2023)".
- O EA-211 1.0 de 3 cilindros: as páginas só o citam no G7, mas ele pode ter chegado ao Gol antes. Precisa de confirmação.

### Uno
- Fim do G1: 2013 (PT) ou 01/01/2014 (EN). Escolhido: 2013, como o Catálogo de hoje.
- 1.0 do G1: 1.048 cm³ (PT) e 994 cm³ (EN). Os dois estão certos para épocas diferentes: o 1.050 do 147 no lançamento e o Fiasa 994 do Mille de 1990.
- Firefly: 2016 (EN) ou 2017 (PT). Escolhido: 2017.
- Não existe artigo do Novo Uno na PT, e o da Fiat Mille só redireciona para o Uno.

### Palio
- Reestilizações: 2001, 2004 e 2008 (PT) contra 2000, 2004 e 2007 (EN).
- 1.8R: 2006 (PT) ou 2004 (EN). Escolhido: 2006.
- Novo Palio: lançado em 04/11/2011 (EN) como "Linha 2012" (PT). Escolhido: 2012.
- O Fire Evo 1.0 de 73/75 cv aparece na ficha da PT sem ano para o G1. Ficou de fora do Catálogo.
- 1.6 8V SPI do G1: a PT dá 82 cv num trecho e 92 cv em outro. O resumo não traz a potência.

### Ford Ka
- Reestilização do G1: 2001 (EN) ou 2002 (PT).
- G2: 2007 (PT) ou 2008 (EN); lançado em dezembro de 2007. Escolhido: 2008.
- 1.6 do G2: só no pacote Performer (PT) ou só no Sport (EN).
- G3: a PT diz 2016, a EN 2014; a imprensa confirma setembro de 2014 como modelo 2015.
- O 1.5 Dragon de 3 cilindros substituiu o 1.5 Sigma de 4 cilindros no Ka 2019; o 1.0 Ti-VCT continuou (Autopapo, iCarros).

### HB20
- A PT conta três gerações (com uma "terceira" em 2023); a EN conta duas, e a imprensa confirma que a linha 2023 é uma reestilização da segunda. Escolhido: duas gerações.
- O 1.6 sai na linha 2023, que só tem motores 1.0.
- A PT lista um 1.0 turbo no G1; a EN não. Ficou de fora porque nenhuma fonte deu a potência dele.

### Honda Fit
- A PT e a EN dão as datas do Japão. As datas brasileiras vieram do texto da PT (abril de 2003, outubro de 2008) e da imprensa (2015 a 2021).
- A PT diz que o 1.4 do G1 era vendido como 1.4 tendo 1.339 cm³; a cilindrada no Catálogo fica 1.4 (14 dL), como no carro.
- O fim no Brasil (fim de 2021, substituído pelo City Hatchback) vem da imprensa; as Wikipedias não dizem.

### Astra
- 2.0 8V a gasolina do G2: 112 cv nas fichas de 1999 a 2001 e 116 cv na linha 2003. A linha 2002 fica sem potência.
- 2.0 16V: 128 cv desde 1999 e 136 cv desde 2001, conforme um guia; outra página dá só 128 cv. Escolhido: a troca em 2001.
- Flexpower: 2004 (PT) ou 2005 (guia de usados). Escolhido: 2004 no Elegance e 2005 nos outros.
- Elegance: acaba em 2007 (PT) ou 2009 (tabela de preços). Escolhido: 2009.
- O Multipower (álcool, gasolina e GNV) ficou de fora: não achei a potência com GNV nem a versão.

### Cruze
- Fim do G2: a produção acabou em dezembro de 2023. Escolhido: ano-modelo 2023.

### Onix
- LS: até 2017 (PT), mas o Joy o substituiu na reestilização da linha 2017. Escolhido: 2016.
- 1.0 turbo: 116 cv no lançamento, 121 cv na linha 2025 e 115 cv na linha 2026 (Webmotors); a PT fala em 115,5 cv.
- 1.0 aspirado da linha 2026: 78 cv (PT) ou 80 cv (Webmotors) com gasolina. O resumo traz os dois.
- Joy: a PT o trata como Onix. Fica no G1, como o Joy Plus fica no Prisma.

### Fox
- Gerações: a PT conta três. Escolhido: uma, com duas reestilizações, pela convenção daqui. Só o Gol foge dela.
- BlueMotion 1.6: linha 2011 (VW) ou maio de 2012 (imprensa). Escolhido: 2011.
- CrossFox: não tem modelo próprio nas listas, por isso é uma versão do Fox. A PT o tira na linha 2018, mas há manual da linha 2018. Escolhido: 2018.

### Polo
- 1.8 do Classic: 97 cv ou 99 cv, conforme a ficha (uma dá 112 cv, sozinha). O resumo traz a faixa.
- Começo do flex: 2005 (PT) ou 2004 (Autoo). Escolhido: 2005.
- GTS: a PT dá o fim da produção em março de 2025, e a imprensa confirma a saída nesse mês. Escolhido: 2025.
- MPI da linha 2023: a imprensa o lista ao lado do Track. Não achei a potência com gasolina.

### up!
- Linha 2019: um guia avisa que não há documento da VW com as versões desse ano. Escolhido: as de 2018 seguem até a troca de julho de 2019.

### Argo
- 1.8: a PT o tira em 2023; a produção acabou no fim de 2021, e as listas não o têm em 2022. Escolhido: 2021.
- O 1.8 tem 1.747 cm³. É vendido como 1.8, e o Catálogo fica com 1.8.

### Fiorino
- Começo: 1978 e 1980 no texto da PT, setembro de 1980 na EN e na imprensa. Escolhido: 1980.
- G2: 1987 (EN) ou 1988 (PT e imprensa). Escolhido: 1988.
- 1.4 Evo: 85/88 cv no lançamento e 84/86 cv desde 2022, numa fonte só. Escolhido: a troca em 2022.

### Mobi
- Fire: 73/75 cv até 2021 e 71/74 cv desde a linha 2022, por um guia de compra; a EN confirma a mudança em 2022, sem a potência.
- Firefly em toda a linha: linha 2025 (PT e imprensa).

### Siena
- Grand Siena: G2 do Siena, como nas duas Wikipedias, e não um modelo à parte.
- 1.0 de 73/75 cv: novembro de 2007 no texto da PT e fevereiro de 2009 na linha do tempo da mesma página. Escolhido: ELX em 2008 e Fire em 2009.
- 1.8 flex: 112/114 cv (EN), 110 cv (Autoo) ou 103 cv (PT, que é o a gasolina). O resumo traz os dois primeiros.
- 1.6 E.torQ: a potência (115/117 cv) vem da Strada, que usa o mesmo motor.

### Strada
- Lançamento: 1996 no texto da PT, que confunde com o Palio; outubro de 1998 na EN e na imprensa. Escolhido: 1999, como ano-modelo.
- 1.4 Fire: 80/81 cv até 2009 num guia; 85/86 cv desde 2009 noutro. Escolhido: a troca em 2009, como no Siena.
- 1.6 E.torQ: 2009–2013 na tabela de um guia e 2012–2017 no texto dele. Escolhido: 2013–2017.
- 1.8 E.torQ: 2009 ou 2010. Escolhido: linha 2011, como na linha Palio.
- Fim da G1: a Hard Working foi feita até janeiro de 2021, já ao lado da G2. Escolhido: 2020.
- 1.3 Firefly da G2: 101/109 cv no lançamento e 98/107 cv com o CVT, na linha 2022.

### Toro
- 2.4: aposentado em 2020 ou na chegada da linha 2021. Escolhido: 2020.
- 2.2 turbodiesel: chegou em fevereiro de 2025, em carros vendidos como 2025. Escolhido: 2025.
- 1.3 turbo: 180/185 cv até 2025 e 176 cv na linha 2026, com qualquer combustível.

### Fiesta
- Gerações: a numeração mundial varia entre as páginas (o New Fiesta é a sexta ou a sétima). Aqui contam as quatro vendidas no Brasil.
- 1.6 do Street: 95 cv até 2002 e 98 cv desde 2002, num catálogo de peças. O resumo traz a faixa.
- 1.6 RoCam flex desde 2011: 101/107 cv.
- Origem do sedan de 2010: um texto o dá só em 2013. A PT e os guias dizem 2010. Escolhido: 2010, linha 2011.

### Civic
- LX de 2007: 1.6 de 125 cv (PT) ou 1.8 a gasolina (guia de usados). Ficou de fora.
- 1.8 do G5: 139/140 cv; no G4, 138/140 cv.
- Híbrido do G7: 143 cv a gasolina e 184 cv elétrico; só a PT dá os 203 cv somados. O resumo traz os dois motores, sem a soma.

### Corolla
- 1.8 do G1: 115 ou 116 cv nas fichas, 106 cv na PT, que pode ser o do 1.6. Escolhido: as fichas. A PT também traz um "1,2L de 45 cv", que é erro.
- 1.6 a gasolina do G2: 106 cv num guia, sem a versão. Ficou de fora do nacional.
- 2.0 do G6: 167 ou 169 cv com gasolina e 177 cv com etanol no lançamento; 167/175 cv na linha 2026.

### Kwid
- Potência: 66/70 cv até a linha 2022 e 68/71 cv depois.

### Peugeot 207
- Fim: 2014 (imprensa) ou 2015 (FIPE). Escolhido: 2015, no Active.
- 1.6 com gasolina: 110 cv na matéria de lançamento da SW Escapade; a PT dá só os 113 cv.

## O que ainda precisa de alguém

- **Versões que vieram juntas:** quando as fontes não ligam um motor a uma versão, a versão tem vários nomes. Se o Catálogo deve ter uma versão por nome, essas versões precisam de outra fonte (manual do proprietário ou catálogo de peças).
- **Gol G3 e G4, Novo Uno:** quase tudo veio do resumo das páginas. São os primeiros a conferir.
- **Astra G2, Polo G1 e G2, Fiorino G1 e G2, Siena G1, Strada G1, Fiesta G1 e G2, Civic G1 e G2, Corolla G1 e G2, 207:** faltam potências, o último ano ou o nome de algumas versões. As notas de cada geração dizem o quê.
- **Ficaram de fora, por falta de dado:** Astra Expression e Multipower, Onix Advantage, Fox Route e outras séries, Siena Sport MTV, Civic LX de 2007 e Toro Endurance a diesel.
- **Kwid E-Tech:** só entra se o Catálogo passar a aceitar motor elétrico.
- **Diplomata do Opala G3:** os períodos 1985 e 1986 que o Catálogo já tinha ficam ao lado do período pesquisado 1980–1987. Dá para apagar os dois no Catálogo se o período maior bastar.

## Fontes

Wikipedia, português e inglês:
[Chevrolet Corsa (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Corsa) ·
[Opel Corsa (EN)](https://en.wikipedia.org/wiki/Opel_Corsa) ·
[Chevrolet Classic (EN)](https://en.wikipedia.org/wiki/Chevrolet_Classic) ·
[Volkswagen Gol (PT)](https://pt.wikipedia.org/wiki/Volkswagen_Gol) ·
[Volkswagen Gol (EN)](https://en.wikipedia.org/wiki/Volkswagen_Gol) ·
[Chevrolet Celta (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Celta) ·
[Chevrolet Celta (EN)](https://en.wikipedia.org/wiki/Chevrolet_Celta) ·
[Chevrolet Onix Plus / Prisma (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Onix_Plus) ·
[Chevrolet Agile (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Agile) ·
[Chevrolet Agile (EN)](https://en.wikipedia.org/wiki/Chevrolet_Agile) ·
[Hyundai HB20 (PT)](https://pt.wikipedia.org/wiki/Hyundai_HB20) ·
[Hyundai HB20 (EN)](https://en.wikipedia.org/wiki/Hyundai_HB20) ·
[Chevrolet Montana (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Montana) ·
[Chevrolet Montana (EN)](https://en.wikipedia.org/wiki/Chevrolet_Montana) ·
[Chevrolet Opala (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Opala) ·
[Chevrolet Opala (EN)](https://en.wikipedia.org/wiki/Chevrolet_Opala) ·
[Honda Fit (PT)](https://pt.wikipedia.org/wiki/Honda_Fit) ·
[Honda Fit (EN)](https://en.wikipedia.org/wiki/Honda_Fit) ·
[Fiat Uno (PT)](https://pt.wikipedia.org/wiki/Fiat_Uno) ·
[Fiat Uno (EN)](https://en.wikipedia.org/wiki/Fiat_Uno) ·
[Fiat Palio (PT)](https://pt.wikipedia.org/wiki/Fiat_Palio) ·
[Fiat Palio (EN)](https://en.wikipedia.org/wiki/Fiat_Palio) ·
[Ford Ka (PT)](https://pt.wikipedia.org/wiki/Ford_Ka) ·
[Ford Ka (EN)](https://en.wikipedia.org/wiki/Ford_Ka) ·
[Chevrolet Astra (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Astra) ·
[Chevrolet Astra (EN)](https://en.wikipedia.org/wiki/Chevrolet_Astra) ·
[Chevrolet Cruze (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Cruze) ·
[Chevrolet Cruze (EN)](https://en.wikipedia.org/wiki/Chevrolet_Cruze) ·
[Chevrolet Onix (PT)](https://pt.wikipedia.org/wiki/Chevrolet_Onix) ·
[Chevrolet Onix (EN)](https://en.wikipedia.org/wiki/Chevrolet_Onix) ·
[Volkswagen Fox (PT)](https://pt.wikipedia.org/wiki/Volkswagen_Fox) ·
[Volkswagen Fox (EN)](https://en.wikipedia.org/wiki/Volkswagen_Fox) ·
[Volkswagen Polo (PT)](https://pt.wikipedia.org/wiki/Volkswagen_Polo) ·
[Volkswagen Polo (EN)](https://en.wikipedia.org/wiki/Volkswagen_Polo) ·
[Volkswagen up! (PT)](https://pt.wikipedia.org/wiki/Volkswagen_Up) ·
[Volkswagen up! (EN)](https://en.wikipedia.org/wiki/Volkswagen_Up) ·
[Fiat Argo (PT)](https://pt.wikipedia.org/wiki/Fiat_Argo) ·
[Fiat Argo (EN)](https://en.wikipedia.org/wiki/Fiat_Argo) ·
[Fiat Fiorino (PT)](https://pt.wikipedia.org/wiki/Fiat_Fiorino) ·
[Fiat Fiorino (EN)](https://en.wikipedia.org/wiki/Fiat_Fiorino) ·
[Fiat Mobi (PT)](https://pt.wikipedia.org/wiki/Fiat_Mobi) ·
[Fiat Mobi (EN)](https://en.wikipedia.org/wiki/Fiat_Mobi) ·
[Fiat Siena (PT)](https://pt.wikipedia.org/wiki/Fiat_Siena) ·
[Fiat Siena (EN)](https://en.wikipedia.org/wiki/Fiat_Siena) ·
[Fiat Strada (PT)](https://pt.wikipedia.org/wiki/Fiat_Strada) ·
[Fiat Strada (EN)](https://en.wikipedia.org/wiki/Fiat_Strada) ·
[Fiat Toro (PT)](https://pt.wikipedia.org/wiki/Fiat_Toro) ·
[Fiat Toro (EN)](https://en.wikipedia.org/wiki/Fiat_Toro) ·
[Ford Fiesta (PT)](https://pt.wikipedia.org/wiki/Ford_Fiesta) ·
[Ford Fiesta (EN)](https://en.wikipedia.org/wiki/Ford_Fiesta) ·
[Honda Civic (PT)](https://pt.wikipedia.org/wiki/Honda_Civic) ·
[Honda Civic (EN)](https://en.wikipedia.org/wiki/Honda_Civic) ·
[Toyota Corolla (PT)](https://pt.wikipedia.org/wiki/Toyota_Corolla) ·
[Toyota Corolla (EN)](https://en.wikipedia.org/wiki/Toyota_Corolla) ·
[Renault Kwid (PT)](https://pt.wikipedia.org/wiki/Renault_Kwid) ·
[Renault Kwid (EN)](https://en.wikipedia.org/wiki/Renault_Kwid) ·
[Peugeot 207 (PT)](https://pt.wikipedia.org/wiki/Peugeot_207) ·
[Peugeot 207 (EN)](https://en.wikipedia.org/wiki/Peugeot_207)

Imprensa e fichas técnicas, para os pontos em que a Wikipedia falhava:
- Honda Fit: [O Mecânico, Fit 2015 com motor 1.5 flex](https://omecanico.com.br/?p=8076) · [Garagem360, Fit sai de linha em dezembro](https://garagem360.com.br/?p=140581) · [Autopapo, City substitui Civic e Fit](https://autopapo.com.br/noticia/honda-city-hatch-sedan-precos-equipamentos-fotos-consumo/) · [Autopapo, Fit 2008 usado](https://autopapo.com.br/noticia/carro-usado-honda-fit-2008/) · [Webmotors, Fit de 2ª geração](https://www.webmotors.com.br/wm1/noticias/usado-novo-honda-fit-de-2a-geracao)
- Ford Ka: [iCarros, Ka 2019 tem novo motor e câmbio automático](https://www.icarros.com.br/noticias/lancamentos/ford-ka-e-ka-sedan-2019-tem-novo-motor-e-cambio-automatico/24870.html) · [AutoEntusiastas, Ka 2019 ganha 1.5 tricilindro](https://autoentusiastas.com.br/2018/07/ford-ka-2019-ganha-motor-15-l-tricilindro/) · [Autopapo, Ka Sedan 2019](https://autopapo.com.br/noticia/ford-ka-sedan-avaliacao/)
- HB20: [Autopapo, HB20 2023 em sete versões](https://autopapo.com.br/noticia/hyundai-hb20-2023-precos-e-versoes/) · [Gazeta SP, linha 2023 do HB20](https://www.gazetasp.com.br/automotor/hyundai-apresenta-a-linha-2023-do-hb20/1112361) · [Motor Show, HB20 completamente revisto](https://motorshow.com.br/hyundai-hb20-e-apresentado-completamente-revisto)
- Prisma: [Chevrolet Prisma (EN)](https://en.wikipedia.org/wiki/Chevrolet_Prisma) · [Chevrolet Onix (EN)](https://en.wikipedia.org/wiki/Chevrolet_Onix) · [Webmotors, Prisma Joy e Maxx 1.4](https://www.webmotors.com.br/wm1/testes/chevrolet-prisma/) · [Shopcar, Prisma ganha mais potência](https://www.shopcar.com.br/noticias/prisma-ganha-mais-pot-ncia-e-economia/28-01-2009/1915) · [Car Blog, Prisma 2010 com 1.0 VHC-E](https://www.car.blog.br/2009/05/chevrolet-prisma-2010-fotos-consumo-e.html) · [Guia Carros, versões do Prisma G1 por ano](https://guiacarros.com.br/catalogo/chevrolet/prisma/geracao/1) · [carro.blog.br, Prisma 2012 LS e LT](https://carro.blog.br/montadoras/chevrolet/chevrolet-prisma/chevrolet-prisma-2012) · [iCarros, Prisma ganha nova chance graças ao Onix](https://www.icarros.com.br/noticias/lancamentos/prisma-ganha-nova-chance-gracas-ao-onix/13744.html) · [Car Blog, Novo Prisma 2014 automático](https://www.car.blog.br/2013/07/novo-prisma-2014-automatico-precos.html) · [iCarros, Prisma Advantage 2015](https://www.icarros.com.br/noticias/lancamentos/chevrolet-lanca-prisma-advantage-por-r$-44.776/16430.html) · [Motor Show, Advantage 1.4 na linha 2016](https://motorshow.com.br/chevrolet-prisma-ganha-versao-advantage-1-4-por-r-58-100) · [Car Blog, Prisma 2017](https://www.car.blog.br/2016/07/novo-prisma-2017-precos-consumo.html) · [Garagem360, Prisma Joy](https://garagem360.com.br/chevrolet-lanca-versao-de-entrada-joy-para-o-seda-prisma) · [Motor Show, Prisma 2019](https://motorshow.com.br/confira-as-mudancas-dos-chevrolet-onix-e-prisma-2019) · [Autopapo, Prisma vira Joy Plus](https://autopapo.com.br/noticia/joy-plus-lancamento/)
- Novo Palio: [Motor Show, Novo Palio todo novo](https://motorshow.com.br/novo-palio-todo-novo) · [Autoo, Novo Palio](https://www.autoo.com.br/novo-palio-quer-reconquistar-coracoes/)
- Montana: [Autoo, Montana 2014 LS 1.4](https://www.autoo.com.br/chevrolet/montana/2014/ls-14-8v-flex-manual-2p/) · [Autopapo, Montana LS 2012](https://autopapo.com.br/chevrolet/montana-ls-14-econoflex-2012/) · [Olho no Carro, Montana LS 2019](https://www.olhonocarro.com.br/catalogo/ficha-tecnica/chevrolet-montana-2019-ls-1-4-econoflex-8v-2p/) · [auto-data.net, Montana II 1.4](https://www.auto-data.net/en/compare&carId1=48843&carId2=&carId3=)
- Astra: [Autopapo, o Astra da Bélgica](https://autopapo.com.br/noticia/chevrolet-astra-belgica/) · [Mago dos Carros, Astra GLS 1995](https://magodoscarros.com/ficha-tecnica/astra-gls-20-mpfi/1995) · [Encontra Carros, Astra 1999 a 2002](https://www.encontracarros.com.br/chevrolet-astra-1999-a-2002-confira-detalhes-fotos-e-precos/) · [Encontra Carros, Astra desde 2002](https://www.encontracarros.com.br/astra-2002-2009-confira-detalhes-versoes-e-preco-atuais/) · [Guia Carros, Astra](https://guiacarros.com.br/catalogo/chevrolet/astra)
- Cruze: [Autopapo, Cruze sai de linha](https://autopapo.com.br/noticia/chevrolet-cruze-sai-de-linha/) · [Webmotors, a hora de dizer adeus](https://www.webmotors.com.br/wm1/noticias/chevrolet-cruze-a-hora-de-dizer-adeus/) · [Saga, Cruze Sport6 RS 2023](https://www.sagachevrolet.com.br/blog/ficha-tecnica-do-chevrolet-cruze-sport6-rs-1.4-turbo-2023)
- Onix: [Webmotors, Onix 2026](https://www.webmotors.com.br/wm1/testes/chevrolet-onix-2026-primeiras-impressoes) · [Terra, a volta do Activ](https://www.terra.com.br/mobilidade/carros/chevrolet-onix-activ-volta-em-2026-com-apelo-aventureiro-e-motor-turbo,99371dc575ef1f2643c960490edb34180onw5get.html) · [Vrum, novo Onix Activ](https://www.vrum.com.br/mercado/2026/05/7430865-chevrolet-apresenta-novo-onix-activ-veja-detalhes.html)
- Fox: [Vag Haus, a história do Fox pelos manuais](https://vaghaus.com.br/vw-fox/) · [Webmotors, os 18 anos do Fox](https://www.webmotors.com.br/wm1/noticias/relembre-os-18-anos-de-historia-do-volkswagen-fox) · [Autopapo, fim do Fox](https://autopapo.com.br/noticia/volkswagen-confirma-fim-do-fox-apos-18-anos-de-producao)
- Polo: [Olho no Carro, Polo Classic 1997](https://www.olhonocarro.com.br/catalogo/ficha-tecnica/volkswagen-polo-1997-classic-special-1-8-mi/) · [Autoo, Polo usado](https://www.autoo.com.br/volkswagen-polo-veja-5-razoes-para-comprar-e-5-para-desistir-do-hatch-usado/) · [Car Blog, Novo Polo 2018](https://www.car.blog.br/2017/08/novo-vw-polo-2018-versoes-motores.html) · [Autos Segredos, Polo 2023](https://www.autossegredos.com.br/lancamentos/vw-polo-2203-fica-mais-barato-com-motor-de-up/) · [Auto Realidade, versões do Polo 2023](https://www.autorealidade.com.br/2022/09/volkswagen-polo-2023-chega-nas-versoes.html) · [Vag Haus, Polo ou Polo Track](https://vaghaus.com.br/polo-ou-polo-track/)
- up!: [Vag Haus, o up! versão por versão](https://vaghaus.com.br/vw-up/) · [Autopapo, up! saiu de linha](https://autopapo.com.br/noticia/volkswagen-up-saiu-de-linha-fox-sobrevive/) · [Autopapo, linha 2020](https://autopapo.com.br/noticia/volkswagen-up-linha-2020-versoes/)
- Argo: [AutoEntusiastas, Argo, o novo Fiat](https://autoentusiastas.com.br/2017/06/argo-o-novo-fiat-com-video/) · [Guia Carros, Argo](https://guiacarros.com.br/catalogo/fiat/argo) · [Auto+ TV, linha 2022 da Fiat](https://www.automaistv.com.br/destaque/fiat-2022-tira-carros-de-linha/) · [Auto+ TV, Argo 2023](https://www.automaistv.com.br/destaque/fiat-argo-2023-precos-versoes-equipamentos-cvt/)
- Fiorino: [Autopapo, 45 anos](https://autopapo.com.br/noticia/fiat-fiorino-45-anos/) · [Autolivraria, Fiorino 2014](https://autolivraria.com.br/bc/informe-se/avaliacao/fiat-avaliacao/teste-novo-fiat-fiorino-2014-herda-boa-aptidao-para-o-trabalho/) · [Autopapo, Fiorino com Firefly](https://autopapo.com.br/noticia/fiat-fiorino-firefly-2025/) · [AutoEntusiastas, motor 1.3 Firefly](https://autoentusiastas.com.br/2025/01/fiat-fiorino-ganha-motor-13-flex-firefly/)
- Mobi: [Verificar Auto, Mobi usado](https://verificarauto.com.br/fiat-mobi-usado/) · [Autopapo, Mobi troca de motor](https://autopapo.com.br/noticia/fiat-mobi-2025-firefly/) · [Autopapo, Mobi 2021](https://autopapo.com.br/noticia/fiat-mobi-2021/)
- Siena: [Corolla Importado, história do Siena](https://corollaimportado.com.br/fiat-siena-historia-completa-geracoes-e-facelifts/) · [Autoo, a trajetória do Siena](https://www.autoo.com.br/fiat-siena-conheca-a-trajetoria-do-seda/) · [Guia Carros, Siena](https://guiacarros.com.br/catalogo/fiat/siena)
- Strada: [Encontra Carros, Strada de 1998 a 2025](https://www.encontracarros.com.br/guia-de-usado-fiat-strada-de-1998-a-2025/) · [Guia Carros, Strada G1](https://guiacarros.com.br/catalogo/fiat/strada/geracao/1) · [Karvi, Strada Adventure](https://www.karvi.com.br/blog/fiat-strada-adventure-robustez-e-confianca/) · [Vrum, Hard Working sai de linha](https://www.vrum.com.br/noticias/strada-hard-working-sai-de-linha-e-nova-versao-de-entrada-e-a-endurance/) · [AutoEntusiastas, nova Strada](https://autoentusiastas.com.br/2020/06/nova-fiat-strada-lancada/) · [Autopapo, Strada 2024](https://autopapo.com.br/noticia/fiat-strada-2024/) · [Suv Car, Strada 2027](https://suvcar.com.br/fiat-strada-2027-precos-versoes-motores/)
- Toro: [AutoEntusiastas, Toro lançada](https://autoentusiastas.com.br/2016/02/fiat-toro-lancada/) · [Trova o Motor, Toro sem o 2.4](https://trovaomotor.com/noticias/fiat-toro-2021-perde-motor-2-4-e-ganha-multimidia-da-nova-strada) · [Autopapo, motores que duraram pouco](https://autopapo.com.br/noticia/lista-motores-duraram-pouco/) · [Auto Wiki, versões da Toro por ano](https://autowiki.com.br/carro/fiat/toro) (texto gerado por IA, usado só para conferir nomes) · [Autoo, 2.2 turbodiesel](https://www.autoo.com.br/fiat-toro-recebe-novo-motor-22-turbodiesel-antes-de-ganhar-retoques-no-visual/) · [Webmotors, Toro 2026](https://www.webmotors.com.br/fiat/toro/2026)
- Motores Fiat: [Primeira Marcha, Firefly 1.0 e 1.3](https://www.primeiramarcha.com.br/2016/09/motores-1-0-e-1-3-fiat-fire-fly.html) · [Fiat Global Small Engine (EN)](https://en.wikipedia.org/wiki/Fiat_Global_Small_Engine)
- Fiesta: [Encontra Carros, Fiesta de 1995 a 2013](https://www.encontracarros.com.br/saiba-mais-sobre-o-ford-fiesta-1995-ate-2009/) · [RIO, catálogo de pistões do RoCam](https://catalogo.rio.expert/pt/product/pistao-ford-fiesta-10-8v-zetec-rocam-flex-69-73cv-std-80941) · [Autopapo, New Fiesta Sedan](https://autopapo.com.br/noticia/ford-new-fiesta-sedan/) · [Motor Show, Fiesta 2017](https://motorshow.com.br/com-novo-motor-e-versoes-confira-linha-2017-ford-fiesta/)
- Civic: [Moreira Auto, a história do Civic no Brasil](https://moreiraauto.com.br/blog/historia-honda-civic-no-brasil) e as páginas dela de [1992 a 1995](https://moreiraauto.com.br/blog/honda-civic-g5-1992-1995), [2001 a 2006](https://moreiraauto.com.br/blog/honda-civic-g7-2001-2006), [2007 a 2011](https://moreiraauto.com.br/blog/honda-civic-g8-2007-2011), [2012 a 2016](https://moreiraauto.com.br/blog/honda-civic-g9-2012-2016), [2017 a 2021](https://moreiraauto.com.br/blog/honda-civic-g10-2017-2021) e [desde 2023](https://moreiraauto.com.br/blog/honda-civic-g11-2023) · [Notícias Automotivas, Civic 2014](https://en.noticiasautomotivas.com.br/honda-civic-2014-1-8-e-2-0-flexone-impressoes-ao-dirigir-53-fotos/)
- Corolla: [Moreira Auto, as gerações do Corolla](https://moreiraauto.com.br/blog/corolla-geracoes-brasil) · [Webmotors, as gerações do Corolla](https://www.webmotors.com.br/wm1/carros/conheca-as-geracoes-do-toyota-corolla) · [Mago dos Carros, Corolla LE 1995](https://magodoscarros.com/ficha-tecnica/corolla-le-18/1995) · [Diario de Pernambuco, Corolla 2027](https://www.diariodepernambuco.com.br/dptrends/toyota-corolla-2027-tem-cinco-versoes-opcoes-hibridas-e-precos-que-passam-dos-r-210-mil-veja-o-que-muda-em-cada-uma/)
- Kwid: [Auto Realidade, Kwid 2023](https://www.autorealidade.com.br/2022/01/renault-kwid-2023-fotos-e-detalhes-das.html?m=1) · [Auto Indústria, evoluções do Kwid](https://www.autoindustria.com.br/2022/01/20/renault-kwid-ganha-evolucoes-em-seguranca-e-tecnologias/) · [Revista Carro, Kwid 2026](https://revistacarro.com.br/renault-kwid-2026-leve-mudanca-visual-veja-equipamentos/) · [Mecânica Online, Kwid 2027](https://mecanicaonline.com.br/2026/08/renault-kwid-2027-chega-com-novo-painel-digital-e-mais-tecnologia/)
- 207: [Autoo, o 207 começa a sair de cena](https://www.autoo.com.br/peugeot-207-comeca-a-sair-de-cena/) · [Blog Auto, 207 2014](https://www.blogauto.com.br/peugeot-207-2014-o-comeco-do-fim/) · [Revista Motores, SW Escapade](http://revista-motores.blogspot.com/2009/01/lancamento-peugeot-207-sw-escapade.html) · [Litoral Car, FIPE do 207](https://www.litoralcar.com.br/tabela-fipe/peugeot/207/)
- Gol G2: [Autopapo, a história do Gol](https://autopapo.com.br/noticia/vw-gol-historia-bolinha-g3-g4/) · [Carros e Garagem, Gol bolinha, G3 e G4](https://carrosegaragem.com.br/vw-gol-bolinha-g3-e-g4-a-ascensao-e-queda-na-trajetoria-do-popular/) · [Mecânica Online, a linha Gol de 2003](https://mecanicaonline.com.br/2003/02/conheca-a-reestruturacao-da-linha-gol/) · [Blog Cristiano Lira, Gol](https://cristianoolira.blogspot.com/2010/07/vw-gol.html)
- Celta 2016: [Valor Final, FIPE do Celta LT 2016](https://valorfinal.com.br/tabela-fipe/carros/chevrolet/celta/2016/spirit-lt-1-0-mpfi-8v-flexp-5p-004321-4) · [Motor Show, o Celta se despede](https://motorshow.com.br/depois-de-15-anos-chevrolet-celta-se-despede-do-mercado)
