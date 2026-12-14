# Pesquisa do Catálogo: gerações, versões e motores

O relatório de confiança dos veículos que o APC traz no Catálogo: de onde veio cada dado, quanto confiar nele e o que ainda falta revisar.
Hoje são 13 modelos: Corsa, Classic, Gol, Celta, Prisma, Agile, HB20, Montana, Opala, Honda Fit, Uno, Palio e Ford Ka.

| Arquivo | O que é |
|---|---|
| [catalog-vehicles.json](catalog-vehicles.json) | Os dados, na árvore do Catálogo (marca > modelo > geração > versão > período > motor), com a confiança e as notas de cada geração. |
| [tree.html](tree.html) | A árvore visual dos dados: abas por marca, busca, a linha do tempo das gerações de cada modelo e a confiança de cada geração. Lê o JSON ao lado, então precisa ser aberta por um servidor (`python -m http.server` nesta pasta) ou publicada como Artifact junto com o JSON. |
| [`scripts/catalog-migration.mjs`](../../scripts/catalog-migration.mjs) | Escreve a migration de dados do JSON, para PostgreSQL e SQLite. |

Os campos `confidence` e `notes` não vão para o banco: servem para a revisão.
Os dados entraram no APC pela migration `20261202000000_catalog_vehicles`, testada em `apps/api/src/db/migrations/catalogVehicles.db-test.ts`, e o Prisma pela `20261214000000_catalog_prisma`, testada em `catalogPrisma.db-test.ts`.

## Como adicionar carros

1. Pesquisar cada carro na Wikipedia em português e em inglês e conferir na imprensa e em fichas técnicas o que as páginas deixam fraco ou contraditório.
2. Acrescentar o carro ao `catalog-vehicles.json`, com as convenções abaixo, a confiança e as notas de cada geração, e acrescentar a este relatório a confiança, os conflitos e as fontes dele.
3. Abrir a `tree.html` para revisar a árvore antes de gerar a migration.
4. Gerar a migration só dos carros novos, com um nome e um bloco de ids novos (os da `20261202000000_catalog_vehicles` começam com `ca7a5000`):

   ```powershell
   node scripts/catalog-migration.mjs --name 20270115000000_catalog_onix --ids ca7a5001 --models "Chevrolet/Onix"
   ```

   O script confere as regras do Catálogo antes de escrever e para no primeiro erro.
5. Criar o teste da migration ao lado do `catalogVehicles.db-test.ts` e rodar `pnpm --filter @apc/api test:db`.

## Números

| | Total |
|---|---|
| Modelos | 13 |
| Gerações | 33 |
| Versões | 123 |
| Períodos | 175 |
| Motores | 215 |

## Como foi feito

1. Para cada carro foram lidas a página da Wikipedia em português e a em inglês, com o pedido de anotar só o que as páginas dizem e onde elas discordam.
2. As páginas longas (Gol, Uno, Palio, Ka, Opala, Corsa, HB20) só vieram palavra por palavra até uns 40 mil caracteres. O resto veio resumido. Nesses carros, o que só aparece no resumo tem confiança mais baixa.
3. Os pontos em que as páginas eram fracas ou se contradiziam foram checados na imprensa automotiva e em fichas técnicas (ver Fontes).
4. Onde as fontes não ligam um motor a uma versão, as versões vêm juntas num só nome ("Life / Spirit / Super / Energy"), em vez de inventar a ligação.

## Convenções

- **Anos:** ano-modelo do mercado brasileiro, quando dá para saber. Um carro lançado em outubro de 2009 como "2010" começa em 2010.
- **Gerações:** gerações de verdade. As reestilizações ficam nas notas, com uma exceção: o Gol, em que cada reestilização vira uma geração, do G1 ao G8, porque é assim que oficinas e catálogos de peças falam dele.
- **Nomes:** G1, G2, G3… em todos os modelos, os mesmos nomes que o Catálogo dá a uma geração criada pelo estoque.
- **Modelos:** os das listas do APC (`STARTING_VEHICLE_BRANDS`). Por isso o Classic, o Sedan do Corsa G1 vendido com outro nome, é um modelo próprio, como nas listas.
- **Potência:** "gasolina / etanol" quando o motor é flex.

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

## O que muda no Catálogo que já existe

A migration `20261106000000_catalog` já trazia alguns destes carros, com as gerações chamadas "Primeira geração", "Segunda geração" e "Terceira geração". A `20261202000000_catalog_vehicles` as renomeia para G1, G2 e G3 (a do Chevette também), para que o mesmo carro não fique com duas gerações de nomes diferentes. O que o Catálogo já tem fica: uma versão ou período que ele tem não é trocado, e só entra o que falta.

- **Opala:** as três gerações (1968–1974, 1975–1979, 1980–1992) batem com G1, G2 e G3. A pesquisa começa o G1 em 1969 (ano-modelo; foi apresentado em novembro de 1968). As versões Comodoro, Diplomata e SS do G3 já existem; os anos 1985 e 1986 do Diplomata ficam dentro do período 1980–1987.
- **Gol:** o Catálogo tem o G1 como 1980–1994. As duas Wikipedias dizem 1980–1996, porque o Gol 1000 seguiu até 1996. O GTS 1989 já existe e cabe no período 1987–1994.
- **Uno:** o G1 de 1984–2013 bate. O Mille 1991 já existe e cabe no período 1990–1994.
- **Marcas novas:** Hyundai (`HY`) e Honda (`HO`). Chevrolet, Volkswagen, Fiat e Ford já estão no Catálogo.
- **Prisma:** não está nas listas (`STARTING_VEHICLE_BRANDS`). A migration dele o cria na Chevrolet, a não ser que a lista já tenha um Prisma, como o que a importação de um CSV de estoque cria.

## Conflitos entre as fontes e o que foi escolhido

### Corsa e Classic
- Os anos dos motores do G2 mudam de um a dois anos entre a lista da PT, a ficha da PT e a EN: o 1.4 Econo.Flex começa em 2007 (lista PT), 2008 (texto PT) ou 2008 (EN). Escolhido: 2008.
- Classic: a EN diz que acabou em outubro de 2016; a PT diz que o sedan saiu do Brasil no fim de 2011, o que parece confundir com o Classic argentino. Escolhido: 2016.
- GSi: a PT dá 1994–1996, 1995–1996 e "fevereiro de 1995 a agosto de 1996". Escolhido: 1995–1996.

### Celta
- Segunda reestilização: 2012 (PT) ou 2011 (EN). Fica na nota; as versões LS e LT começam em 2012.
- Fim do 1.4: "alguns meses depois da reestilização de 2006" (PT), 2005 (ficha PT) ou 2007 (EN). Escolhido: até 2005.
- A ficha da PT diz VHC-E até 2016, mas a produção acabou em abril de 2015. Escolhido: 2015.

### Prisma
- Não há página própria: a PT redireciona para o Onix Plus, e a EN só separa o Mk I (sedã do Celta, 2006–2012) do Mk II (sedã do Onix, 2013–2019). Os dados vieram dessas páginas, das do Celta e do Onix e da imprensa.
- Lançamento do G1: segundo semestre de 2006 (PT) ou começo de 2007 (EN, página do Celta). Escolhido: modelo 2007.
- 1.4 Econo.Flex do G1: o quadro da PT dá 105 cv; o texto da PT e a imprensa dão 89/97 cv até 2008 e 95/97 cv depois. Escolhido: os do texto. O torque com etanol de 2007 é 13,0 kgfm na PT e 12,9 na Carzin; o resumo não o traz.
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
- 1.4 do G2: 97/102 cv (Autoo), 99/105 cv (Carzin) ou 94/99 cv (auto-data). Escolhido: 97/102 cv, o mais comum.
- 1.2 turbo da terceira: flex (PT) contra gasolina (EN). No Brasil ele é flex.
- O 1.3 Multijet diesel da EN não foi vendido no Brasil, por isso ficou de fora.

### Opala
- O 250-S estreia em julho de 1974 (EN) ou em 1975 (PT). Escolhido: 1975.
- Diplomata: lançado em novembro de 1979 (EN) como modelo 1980 (PT). Os dois batem com 1980.
- As potências variam muito: a EN dá números brutos e líquidos e um 151-S com 80 PS que parece errado; a tabela da PT veio do resumo, não do texto. Os resumos dos motores trazem só os números em que as fontes concordam.
- 250 do G1: 140 hp brutos (EN) contra 130 cv (PT), que deve ser a potência líquida. O resumo não traz a potência.
- A página da Caravan não foi lida.

### Gol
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

## O que ainda precisa de alguém

- **Versões que vieram juntas:** quando as fontes não ligam um motor a uma versão, a versão tem vários nomes. Se o Catálogo deve ter uma versão por nome, essas versões precisam de outra fonte (manual do proprietário ou catálogo de peças).
- **Gol G3 e G4, Novo Uno:** quase tudo veio do resumo das páginas. São os primeiros a conferir.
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
[Ford Ka (EN)](https://en.wikipedia.org/wiki/Ford_Ka)

Imprensa e fichas técnicas, para os pontos em que a Wikipedia falhava:
- Honda Fit: [O Mecânico, Fit 2015 com motor 1.5 flex](https://omecanico.com.br/?p=8076) · [Garagem360, Fit sai de linha em dezembro](https://garagem360.com.br/?p=140581) · [Autopapo, City substitui Civic e Fit](https://autopapo.com.br/noticia/honda-city-hatch-sedan-precos-equipamentos-fotos-consumo/) · [Autopapo, Fit 2008 usado](https://autopapo.com.br/noticia/carro-usado-honda-fit-2008/) · [Webmotors, Fit de 2ª geração](https://www.webmotors.com.br/wm1/noticias/usado-novo-honda-fit-de-2a-geracao)
- Ford Ka: [iCarros, Ka 2019 tem novo motor e câmbio automático](https://www.icarros.com.br/noticias/lancamentos/ford-ka-e-ka-sedan-2019-tem-novo-motor-e-cambio-automatico/24870.html) · [AutoEntusiastas, Ka 2019 ganha 1.5 tricilindro](https://autoentusiastas.com.br/2018/07/ford-ka-2019-ganha-motor-15-l-tricilindro/) · [Autopapo, Ka Sedan 2019](https://autopapo.com.br/noticia/ford-ka-sedan-avaliacao/)
- HB20: [Autopapo, HB20 2023 em sete versões](https://autopapo.com.br/noticia/hyundai-hb20-2023-precos-e-versoes/) · [Gazeta SP, linha 2023 do HB20](https://www.gazetasp.com.br/automotor/hyundai-apresenta-a-linha-2023-do-hb20/1112361) · [Motor Show, HB20 completamente revisto](https://motorshow.com.br/hyundai-hb20-e-apresentado-completamente-revisto)
- Prisma: [Chevrolet Prisma (EN)](https://en.wikipedia.org/wiki/Chevrolet_Prisma) · [Chevrolet Onix (EN)](https://en.wikipedia.org/wiki/Chevrolet_Onix) · [Webmotors, Prisma Joy e Maxx 1.4](https://www.webmotors.com.br/wm1/testes/chevrolet-prisma/) · [Carzin, Prisma 2007](https://carzin.com.br/chevrolet/carros/prisma/2007/ficha-tecnica/) · [Car Blog, Prisma 2010 com 1.0 VHC-E](https://www.car.blog.br/2009/05/chevrolet-prisma-2010-fotos-consumo-e.html) · [Carzin, versões de 2010](https://carzin.com.br/chevrolet/carros/prisma/2010/versoes/) · [carro.blog.br, Prisma 2012 LS e LT](https://carro.blog.br/montadoras/chevrolet/chevrolet-prisma/chevrolet-prisma-2012) · [iCarros, Prisma ganha nova chance graças ao Onix](https://www.icarros.com.br/noticias/lancamentos/prisma-ganha-nova-chance-gracas-ao-onix/13744.html) · [Car Blog, Novo Prisma 2014 automático](https://www.car.blog.br/2013/07/novo-prisma-2014-automatico-precos.html) · [iCarros, Prisma Advantage 2015](https://www.icarros.com.br/noticias/lancamentos/chevrolet-lanca-prisma-advantage-por-r$-44.776/16430.html) · [Motor Show, Advantage 1.4 na linha 2016](https://motorshow.com.br/chevrolet-prisma-ganha-versao-advantage-1-4-por-r-58-100) · [Car Blog, Prisma 2017](https://www.car.blog.br/2016/07/novo-prisma-2017-precos-consumo.html) · [Garagem360, Prisma Joy](https://garagem360.com.br/chevrolet-lanca-versao-de-entrada-joy-para-o-seda-prisma) · [Motor Show, Prisma 2019](https://motorshow.com.br/confira-as-mudancas-dos-chevrolet-onix-e-prisma-2019) · [Autopapo, Prisma vira Joy Plus](https://autopapo.com.br/noticia/joy-plus-lancamento/)
- Novo Palio: [Motor Show, Novo Palio todo novo](https://motorshow.com.br/novo-palio-todo-novo) · [Autoo, Novo Palio](https://www.autoo.com.br/novo-palio-quer-reconquistar-coracoes/)
- Montana: [Autoo, Montana 2014 LS 1.4](https://www.autoo.com.br/chevrolet/montana/2014/ls-14-8v-flex-manual-2p/) · [Carzin, Montana 2019](https://carzin.com.br/chevrolet/carros/montana/2019/ficha-tecnica/) · [auto-data.net, Montana II 1.4](https://www.auto-data.net/en/compare&carId1=48843&carId2=&carId3=)
