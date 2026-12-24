<p align="center">
  <img src="docs/banner/banner.jpg" alt="APC Universal Repair" width="480">
</p>

<p align="center">
  <a href="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/ci.yml?query=branch%3Amain"><img src="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/pages.yml?query=branch%3Amain"><img src="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/pages.yml/badge.svg?branch=main" alt="Pages: the demo and its E2E"></a>
  <a href="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/desktop.yml?query=branch%3Amain"><img src="https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/desktop.yml/badge.svg?branch=main" alt="Desktop: the Windows app's E2E and release"></a>
  <a href="https://github.com/ChrisCamilo/apc-universal-repair/releases/latest"><img src="https://img.shields.io/github/v/release/ChrisCamilo/apc-universal-repair?label=release" alt="Latest release"></a>
</p>

🇺🇸 [English (US)](#-english-us) | 🇧🇷 [Português (Brasil)](#-português-brasil)

---

## 🇺🇸 English (US)

A parts inventory and a vehicle catalog for car workshops: a Windows desktop app with the server inside, an Android app paired with it on the workshop's Wi-Fi that also works offline, and a web app, in Portuguese and English. **Today** it keeps the stock, with photos, search and CSV and Mercado Livre export, and browses vehicles from the brand down to each engine's sheet. **Planned:** 3D models, the original assembly of each part, torque values, diagnostics and reference prices.

🌐 **Try it:** the [interactive demo](https://chriscamilo.github.io/apc-universal-repair/demo/) is the real web app, logged in with a sample workshop's stock, with no server: everything stays in your browser and starts over on reload. The [Storybook](https://chriscamilo.github.io/apc-universal-repair/storybook/?path=/story/screens--dashboard&panel=false) shows the design system and the screens in every style, day and night.

### Test strategy

Each layer catches what the one below can't, and all run on CI, the phone's E2E before each release. The numbers are from CI's runs, each linked: [CI](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51442551512) and [Pages](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51444243577) on main after [#749](https://github.com/ChrisCamilo/apc-universal-repair/pull/749), the [Desktop workflow](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872822) on [#749](https://github.com/ChrisCamilo/apc-universal-repair/pull/749), and the phone E2E's [latest run](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/49965826163):

| Layer | Tool | Tests | Runs on |
|---|---|---|---|
| Unit: shared packages | Node test runner | 414 | CI, on every pull request and push to main |
| Unit: API | Node test runner, through tsx | 95 | CI |
| API against a database | Node test runner, on SQLite and on PostgreSQL | 95 on each | CI, one job per database |
| Desktop main process | Node test runner | 85 | CI |
| Component (web) | Vitest Browser Mode, in Chromium | 919 | CI |
| Screenshot (web) | Vitest's `toMatchScreenshot`, against references made in Playwright's image | 56 | CI |
| Mobile | Jest with `react-test-renderer` | 773 | CI |
| Web E2E | Playwright at 1280×720 and 360×780, the `@smoke` flows as 21 Gherkin scenarios in 8 features | 257 | CI |
| Demo E2E | Playwright, on the Pages site | 12 | Pages, on pushes to main |
| Desktop E2E | Playwright's Electron support, on Windows | 27 | Desktop, on the pull requests that touch it and before each release |
| Desktop update | A script that installs the latest release, then the new build over it, on Windows | 1 | Desktop, before each release and on the pull requests that touch the installer or the data |
| Phone E2E | Detox, on an Android emulator | 11 | Android, by hand and before each release |

The counts include the few tests a run skips where they don't apply, and the web and demo E2E count each test once per screen size. On a pull request, CI takes about 9 minutes, and the Desktop workflow, when the pull request touches the desktop, 5.5 ([#749's CI](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872361), [#749's Desktop](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872822)). The [web E2E's report](https://chriscamilo.github.io/apc-universal-repair/report/) from main's latest green run is on the Pages site, with every test, its tags, screen size and duration. The main decisions:

- **No real API in the web E2E:** a stand-in answers each call, and a test checks every stand-in against the API's route list and schemas. A call left unanswered gets a 501 from a guard that fails the test; only the health check reaches the real API.
- **Shared fixtures, locators and tags:** a test starts from fixtures (`signedIn`, `stock`), finds elements by their role through one locator file per area, and carries an area tag and kind tags (`@smoke`, `@a11y`, `@layout`…) from one list, which pick what runs.
- **Flaky tests fail the build:** `failOnFlakyTests` fails the job when a test passes only on a retry, keeping the retry's trace for the fix, and `forbidOnly` fails a `test.only` left behind.
- **Accessibility:** every screen has an axe check of its labels, ARIA roles and contrast.
- **Visual regression:** the base components are compared with reference screenshots in every style and mode, made in Playwright's Linux image so they hold on CI.
- **Coverage:** each package's lines, branches and functions are in every CI run's summary, and CI fails when a package's lines fall under its floor, set less than a point under its share. Lines run by the unit and component tests, and in the API by its database tests too, without the code Prisma generates: `@apc/ui-spec` 100%, `@apc/tokens` 99.0%, `@apc/domain` 98.8%, `@apc/desktop` 98.0%, `@apc/api` 95.9%, `@apc/mobile` 96.0% and `@apc/web` 89.7% ([the summary of main's run after #749](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51442551512)).

More in the [QA process](https://chriscamilo.github.io/apc-universal-repair/qa.html) page, [docs/testing.md](docs/testing.md) and [CI's latest runs on main](https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/ci.yml?query=branch%3Amain).

### How AI fits in

The code is written with [Claude Code](https://claude.com/claude-code), in a process where a person decides what ships:

1. **Spec:** each task on GitHub lists its Deliverables, its Tests and its Definition of Done.
2. **Implementation:** Claude Code builds it following [AGENTS.md](AGENTS.md), with the commit, branch, code, style and test rules, and opens the pull request.
3. **Review:** during the prompt, in the pull request while CI runs, and by testing the built app; what needs changing goes back as feedback in a new session.
4. **A failing test is fixed, never weakened:** no assertion is loosened, and no test is skipped or given a longer wait to pass. When the app is wrong, the test stays red and the bug gets its issue.

### Features

**Inventory**

- 📦 Parts with category, the vehicles they fit, position, side, minimum stock and original codes, each made by one or more part brands with its own code, color, location, quantity, price (R$) and up to 3 photos
- 🧭 Search by name or code, filters, sorting, pagination and the columns each device shows; low and out-of-stock rows in color, and − and + beside each quantity
- 🗂️ The stock by section: the parts grouped by their location, each section in its own color, with − and + to change a quantity, and colored A4 cards of the sections to print
- 🔢 A part code already in use flagged while it is typed ("CB4500" is "CB-4500"), and *Duplicar* to start a part as a copy of another
- 🏷️ Categories, part brands and vehicle models created from the form and renamed, merged or deleted in their own lists; the vehicle lists start with Brazil's 30 best-selling brands ([list](docs/vehicle-lists.md))
- ❔ Values nobody is sure of marked to check, in the app and in the CSV, until someone confirms them
- 📄 CSV import and export, the stock by section as an Excel spreadsheet, and an export ready for Mercado Livre's bulk listing tool
- 🔃 The list refreshes by itself when another device changes it

**Catalog**

- 📚 Vehicles by brand, model, generation, version, years and engine, kept on the server and edited in place on the computer and on the phone, starting with 30 researched models ([research](docs/catalog-research/README.md))
- 🔎 Search by brand, model or the code of a part in stock, and *Só com peças* to show only the models some part fits
- 🔗 The stock picks a part's generation and version from the Catalog's

**Apps**

- 🖥️ Windows desktop app that runs the server for the phone, updates itself from GitHub Releases, and keeps the data in an encrypted SQLite file or in PostgreSQL
- 📱 Android app paired with that server over HTTPS by a QR code, each new device authorized on the computer
- 📴 Offline on the phone: an encrypted copy of the inventory and the catalog, edited away from the server and synced both ways, with conflicts settled on the phone
- 🔐 Accounts with hashed passwords, a session checked on every call and limited login attempts

**Everywhere**

- 🔔 Toasts by kind, a bell with the latest notifications, low-stock warnings, and Windows and Android notifications
- 🌐 Portuguese and English, chosen in each device's user menu
- 🎨 Four visual styles — **Anos 80**, **GT4**, **BMW 90** and **Fiat 90** — each in light and dark mode, laid out for desktop and phones
- 🎓 Tutorials by feature, with guided tours on test data that leave the stock as it was

**Planned:** interactive 3D models, the original assembly of every part, bolt sizes and torque values, diagnostics for common issues and reference prices. A vehicle spec sheet (fuel consumption, equipment) is still to be scheduled.

### Status

🚧 In development: download the [latest release](https://github.com/ChrisCamilo/apc-universal-repair/releases/latest). Work is organized in [epics](https://github.com/ChrisCamilo/apc-universal-repair/issues?q=label%3Aepic), each with its tasks as sub-issues; an epic stays open on GitHub while its area takes new tasks.

| Epic | Tasks done | Left |
|---|---|---|
| [Setup](https://github.com/ChrisCamilo/apc-universal-repair/issues/1) | 46 of 49 | Holding Babel 8 back until React Native supports it, proving whether the desktop app can move from Electron to Tauri, and keeping CI's PostgreSQL image in GitHub's registry |
| [Design System](https://github.com/ChrisCamilo/apc-universal-repair/issues/2) | 30 of 30 | — |
| [Auth](https://github.com/ChrisCamilo/apc-universal-repair/issues/3) | 6 of 6 | — |
| [Dashboard](https://github.com/ChrisCamilo/apc-universal-repair/issues/4), with the Catalog tab | 20 of 20 | — |
| [Inventory](https://github.com/ChrisCamilo/apc-universal-repair/issues/20) | 53 of 55 | The stock's starting categories and part brands, and checking the vehicle lists against SENATRAN's fleet data |
| [Mobile Redesign](https://github.com/ChrisCamilo/apc-universal-repair/issues/348) | 20 of 20 | — |
| [Notifications & Toasts](https://github.com/ChrisCamilo/apc-universal-repair/issues/182) | 10 of 10 | — |
| [Backend](https://github.com/ChrisCamilo/apc-universal-repair/issues/211): sessions, SQLite or PostgreSQL, pairing | 19 of 19 | — |
| [Internationalization](https://github.com/ChrisCamilo/apc-universal-repair/issues/542) | 8 of 8 | — |
| [Offline Mode](https://github.com/ChrisCamilo/apc-universal-repair/issues/400) | 12 of 13 | Testing the sync between the computer and two phones |
| [QA & Test Quality](https://github.com/ChrisCamilo/apc-universal-repair/issues/325) | 49 of 49 | — |
| [Optimizations & Genericity](https://github.com/ChrisCamilo/apc-universal-repair/issues/132) | 13 of 13 | Ongoing, between feature epics |
| [Car Specs](https://github.com/ChrisCamilo/apc-universal-repair/issues/5) | No tasks yet | To be scheduled |
| Later: 3D viewer, maintenance specs, diagnostics, pricing | — | Not started |

The MVP was estimated at 228 story points and closed on October 8, 2026, four weeks after the epics were opened, together with the Catalog tab and the style refactor:

| Epic | Tasks done | Story points |
|---|---|---|
| Design System | 27 | 130 |
| Auth | 6 | 21 |
| Dashboard (with the Catalog tab) | 6 | 31 |
| Inventory | 18 | 96 |
| Optimizations | 9 | 43 |
| **Total** | **66** | **321** |

### Tech Stack

A **pnpm** + **Turborepo** monorepo:

| Package | What it is |
|---|---|
| `apps/web` | Web app — React 19, Vite 8, Tailwind CSS 4, React Router 8 and Storybook 11 |
| `apps/mobile` | Mobile app — React Native 0.88, with VisionCamera to read the server's QR code |
| `apps/desktop` | Windows desktop app — Electron 45 with the web build, packaged by electron-builder |
| `apps/api` | API — Fastify 5, Zod, Prisma 7 on SQLite or PostgreSQL, with sharp to reduce the photos |
| `packages/tokens` | Design tokens: theme, typography, icons and style ids, shared by web and mobile |
| `packages/ui-spec` | Component contracts the web and mobile components follow alike |
| `packages/domain` | Zod schemas, rules, texts and types shared by web, mobile and API, with the API's route list |

Each layer's tests, tools and where they run are in [Test strategy](#test-strategy). CI (GitHub Actions) also runs the lint, the typecheck, the build and the license audit on each pull request and on each push to main.

| Doc | What it covers |
|---|---|
| [Architecture](docs/architecture.md) | How the apps and packages fit together, and the technologies of each |
| [Database](docs/database.md) | The tables, their relations and the migrations |
| [Testing](docs/testing.md) | How to run the tests, read their reports and keep them up |
| [Inventory by section](docs/specs/inventory-by-section.md) | The spec of the Inventory's view by section, its A4 cards and their tasks |
| [QA process](https://chriscamilo.github.io/apc-universal-repair/qa.html) | How each change is checked, from its task to the installed app, as an interactive page: test layers, CI gates, checklists, bugs, releases and known gaps |
| [Home server](docs/home-server.md) | Installing the desktop app and the phone at home, backups and troubleshooting |
| [Desktop app](apps/desktop/README.md) · [Phone app](apps/mobile/README.md) · [Web app](apps/web/README.md) | Building, releasing and each app's own scripts |
| [Licenses](docs/licenses.md) | The license audit of every package |

### Getting Started

**Requirements:** Node.js 22.13 or newer and pnpm 12 (`corepack enable` picks the right version). The database is a SQLite file by default, with nothing to install; PostgreSQL works too, set in `DATABASE_URL` ([database docs](docs/database.md#sqlite)).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # SQLite by default
pnpm --filter @apc/api db:migrate         # creates the tables
pnpm --filter @apc/api db:seed            # test users, default lists and sample items
pnpm dev                                  # API on :3333 (its docs at /docs), web on :5173
pnpm --filter @apc/web exec playwright install chromium   # once, before the first test run
```

Log in with a test user from `packages/domain/src/auth/testUsers.ts`, such as `test.user` / `opala4100` (test values only), or create an account with *Criar conta*.

| Command | What it does |
|---|---|
| `pnpm dev` | Runs every app in development mode |
| `pnpm build` | Builds every package |
| `pnpm lint` | Lints every package |
| `pnpm typecheck` | Typechecks the code the build doesn't check (API and shared tests, mobile) |
| `pnpm test` | Runs the unit and component tests (shared, API, web in Chromium, mobile, desktop) |
| `pnpm test:coverage` | Runs them measuring each package's coverage, then prints it as a table |
| `pnpm --filter @apc/web test:e2e` | Runs the web E2E tests at 1280×720 and 360×780, starting the API and the web app; port 3333 must be free |
| `pnpm test:e2e` | Builds every package, then runs the web, desktop and phone E2E; the phone's needs its APKs built and an Android emulator running ([how](docs/testing.md#how-the-phone-e2e-run)) |
| `pnpm --filter @apc/api start` | Starts the built API with Node (run `pnpm build` first) |
| `pnpm --filter @apc/api photos:compress` | Reduces photos stored before photos were reduced on saving (once; safe to run again) |

### Contributing

Commit messages, branch names, pull request titles, epics, tasks and the code, style and test rules are in [AGENTS.md](AGENTS.md). Outside contributions are only taken with a signed assignment of their rights (CLA), so the code keeps one author.

### License

All rights reserved. The code is public to be read and evaluated: anyone may clone it and build, run and test it on their own computer to evaluate it, but reusing it in another project, distributing or publishing it, running it as a service for others, commercial use and derived works need the author's written permission ([LICENSE](LICENSE)). The third-party software it ships keeps its own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## 🇧🇷 Português (Brasil)

Um estoque de peças e um catálogo de veículos para oficinas mecânicas: um app desktop para Windows com o servidor dentro, um app Android pareado com ele no Wi-Fi da oficina que também funciona offline, e um app web, em português e inglês. **Hoje** ele controla o estoque, com fotos, busca e exportação por CSV e para o Mercado Livre, e navega pelos veículos da marca até a ficha de cada motor. **Planejado:** modelos 3D, a montagem original de cada peça, torque, diagnósticos e valores de referência.

🌐 **Experimente:** a [demo interativa](https://chriscamilo.github.io/apc-universal-repair/demo/) é o app web de verdade, já logado com o estoque de uma oficina de exemplo, sem servidor: tudo fica no seu navegador e volta ao início ao recarregar. O [Storybook](https://chriscamilo.github.io/apc-universal-repair/storybook/?path=/story/screens--dashboard&panel=false) mostra o design system e as telas em todos os estilos, de dia e de noite.

### Estratégia de testes

Cada camada pega o que a de baixo não pega, e todas rodam no CI, o E2E do celular antes de cada release. Os números são das execuções do CI, cada uma com o link: [CI](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51442551512) e [Pages](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51444243577) na main depois do [#749](https://github.com/ChrisCamilo/apc-universal-repair/pull/749), o [workflow Desktop](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872822) no [#749](https://github.com/ChrisCamilo/apc-universal-repair/pull/749), e a [última execução](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/49965826163) do E2E do celular:

| Camada | Ferramenta | Testes | Onde roda |
|---|---|---|---|
| Unitário: pacotes compartilhados | test runner do Node | 414 | CI, em todo pull request e push na main |
| Unitário: API | test runner do Node, pelo tsx | 95 | CI |
| API com banco de dados | test runner do Node, no SQLite e no PostgreSQL | 95 em cada | CI, um job por banco |
| Processo principal do desktop | test runner do Node | 85 | CI |
| Componente (web) | Vitest Browser Mode, no Chromium | 919 | CI |
| Screenshot (web) | O `toMatchScreenshot` do Vitest, contra referências feitas na imagem do Playwright | 56 | CI |
| Celular | Jest com `react-test-renderer` | 773 | CI |
| E2E da web | Playwright em 1280×720 e 360×780, os fluxos `@smoke` em 21 cenários Gherkin, em 8 features | 257 | CI |
| E2E da demo | Playwright, no site do Pages | 12 | Pages, nos pushes na main |
| E2E do desktop | O suporte a Electron do Playwright, no Windows | 27 | Desktop, nos pull requests que mexem nele e antes de cada release |
| Atualização do desktop | Um script que instala a última release e depois o build novo por cima, no Windows | 1 | Desktop, antes de cada release e nos pull requests que mexem no instalador ou nos dados |
| E2E do celular | Detox, num emulador Android | 11 | Android, à mão e antes de cada release |

As contagens incluem os poucos testes que uma execução pula onde não se aplicam, e os E2E da web e da demo contam cada teste uma vez por tamanho de tela. Num pull request, o CI leva uns 9 minutos, e o workflow Desktop, quando o pull request mexe no desktop, 5,5 ([o CI do #749](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872361), [o Desktop do #749](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51440872822)). O [relatório do E2E da web](https://chriscamilo.github.io/apc-universal-repair/report/) da última execução verde da main está no site do Pages, com cada teste, as tags, o tamanho de tela e a duração. As principais decisões:

- **Nenhuma API de verdade no E2E da web:** um substituto responde cada chamada, e um teste confere cada substituto contra a lista de rotas e os schemas da API. Uma chamada sem resposta recebe um 501 de uma guarda que reprova o teste; só o health check chega na API de verdade.
- **Fixtures, locators e tags compartilhados:** um teste parte das fixtures (`signedIn`, `stock`), acha os elementos pelo papel deles por um arquivo de locators por área, e leva uma tag de área e tags de tipo (`@smoke`, `@a11y`, `@layout`…) de uma lista só, que escolhem o que roda.
- **Teste instável derruba o build:** o `failOnFlakyTests` reprova o job quando um teste só passa numa nova tentativa, guardando o trace dela para a correção, e o `forbidOnly` reprova um `test.only` esquecido.
- **Acessibilidade:** cada tela tem uma conferência do axe dos rótulos, papéis ARIA e contraste.
- **Regressão visual:** os componentes base são comparados com screenshots de referência em cada estilo e modo, feitos na imagem Linux do Playwright para valerem no CI.
- **Cobertura:** as linhas, os branches e as funções de cada pacote estão no resumo de cada execução do CI, e o CI reprova quando as linhas de um pacote ficam abaixo do piso dele, definido menos de um ponto abaixo da sua parcela. As linhas que os testes unitários e de componente rodam, e na API também os testes de banco, sem o código que o Prisma gera: `@apc/ui-spec` 100%, `@apc/tokens` 99,0%, `@apc/domain` 98,8%, `@apc/desktop` 98,0%, `@apc/api` 95,9%, `@apc/mobile` 96,0% e `@apc/web` 89,7% ([o resumo da execução da main depois do #749](https://github.com/ChrisCamilo/apc-universal-repair/actions/runs/51442551512)).

Mais na página do [Processo de QA](https://chriscamilo.github.io/apc-universal-repair/qa.html), no [docs/testing.md](docs/testing.md#-português-brasil) e nas [últimas execuções do CI na main](https://github.com/ChrisCamilo/apc-universal-repair/actions/workflows/ci.yml?query=branch%3Amain).

### Como a IA entra

O código é escrito com o [Claude Code](https://claude.com/claude-code), num processo em que uma pessoa decide o que vai para o app:

1. **Especificação:** cada task no GitHub lista as Entregas, os Testes e a Definição de Pronto.
2. **Implementação:** o Claude Code a constrói seguindo o [AGENTS.md](AGENTS.md), com as regras de commit, branch, código, estilo e testes, e abre o pull request.
3. **Revisão:** durante o prompt, no pull request enquanto o CI roda, e testando o app construído; o que precisa mudar volta como feedback numa sessão nova.
4. **Um teste que falha é corrigido, nunca enfraquecido:** nenhuma asserção é afrouxada, e nenhum teste é pulado ou ganha uma espera maior para passar. Quando o app está errado, o teste fica vermelho e o bug ganha a sua issue.

### Funcionalidades

**Estoque**

- 📦 Peças com categoria, os veículos em que servem, posição, lado, estoque mínimo e códigos originais, cada uma feita por uma ou mais marcas de peça com o próprio código, cor, local, quantidade, valor (R$) e até 3 fotos
- 🧭 Busca por nome ou código, filtros, ordenação, paginação e as colunas que cada aparelho mostra; linhas com estoque baixo e esgotado em cor, e − e + ao lado de cada quantidade
- 🗂️ O estoque por seção: as peças agrupadas pelo local, cada seção com a sua cor, com − e + para mudar uma quantidade, e cartões A4 coloridos das seções para imprimir
- 🔢 Um código de peça já usado apontado enquanto é digitado ("CB4500" é "CB-4500"), e o *Duplicar* para começar uma peça como cópia de outra
- 🏷️ Categorias, marcas de peça e modelos de veículo criados no formulário e renomeados, juntados ou excluídos nas próprias listas; as listas de veículos começam com as 30 marcas mais vendidas no Brasil ([lista](docs/vehicle-lists.md#-português-brasil))
- ❔ Valores de que ninguém tem certeza marcados para conferir, no app e no CSV, até alguém confirmar
- 📄 Importação e exportação por CSV, o estoque por seção numa planilha do Excel, e uma exportação pronta para a ferramenta de anúncios em massa do Mercado Livre
- 🔃 A lista se atualiza sozinha quando outro aparelho a muda

**Catálogo**

- 📚 Veículos por marca, modelo, geração, versão, anos e motor, guardados no servidor e editados no lugar, no computador e no celular, começando com 30 modelos pesquisados ([pesquisa](docs/catalog-research/README.md))
- 🔎 Busca por marca, modelo ou código de uma peça do estoque, e o *Só com peças* para mostrar só os modelos em que alguma peça serve
- 🔗 O estoque escolhe a geração e a versão de uma peça entre as do Catálogo

**Apps**

- 🖥️ App desktop para Windows que roda o servidor para o celular, se atualiza sozinho pelas GitHub Releases e guarda os dados num arquivo SQLite criptografado ou no PostgreSQL
- 📱 App Android pareado com esse servidor por HTTPS, com um QR code, e cada aparelho novo autorizado no computador
- 📴 Offline no celular: uma cópia criptografada do estoque e do catálogo, editada longe do servidor e sincronizada nos dois sentidos, com os conflitos resolvidos no celular
- 🔐 Contas com senhas em hash, uma sessão conferida em toda chamada e tentativas de login limitadas

**Em todo lugar**

- 🔔 Avisos (toasts) por tipo, um sino com as últimas notificações, avisos de estoque baixo e notificações do Windows e do Android
- 🌐 Português e inglês, escolhidos no menu do usuário de cada aparelho
- 🎨 Quatro estilos visuais — **Anos 80**, **GT4**, **BMW 90** e **Fiat 90** — cada um com modo claro e escuro, diagramados para desktop e celular
- 🎓 Tutoriais por funcionalidade, com tours guiados em dados de teste que deixam o estoque como estava

**Planejado:** modelos 3D interativos, a montagem original de cada peça, medidas de parafusos e torque, diagnósticos de problemas comuns e valores de referência. Uma ficha técnica do veículo (consumo, equipamentos) ainda está sem data.

### Status

🚧 Em desenvolvimento: baixe a [última release](https://github.com/ChrisCamilo/apc-universal-repair/releases/latest). O trabalho é organizado em [épicos](https://github.com/ChrisCamilo/apc-universal-repair/issues?q=label%3Aepic), cada um com as suas tasks como sub-issues; um épico fica aberto no GitHub enquanto a área dele recebe tasks novas.

| Épico | Tasks concluídas | Falta |
|---|---|---|
| [Setup](https://github.com/ChrisCamilo/apc-universal-repair/issues/1) | 46 de 49 | Segurar o Babel 8 até o React Native ter suporte a ele, provar se o app desktop pode trocar o Electron pelo Tauri, e guardar a imagem do PostgreSQL do CI no registro do GitHub |
| [Design System](https://github.com/ChrisCamilo/apc-universal-repair/issues/2) | 30 de 30 | — |
| [Auth](https://github.com/ChrisCamilo/apc-universal-repair/issues/3) | 6 de 6 | — |
| [Dashboard](https://github.com/ChrisCamilo/apc-universal-repair/issues/4), com a aba Catálogo | 20 de 20 | — |
| [Estoque](https://github.com/ChrisCamilo/apc-universal-repair/issues/20) | 53 de 55 | As categorias e marcas de peça iniciais do estoque, e conferir as listas de veículos com os dados da frota do SENATRAN |
| [Redesign para celular](https://github.com/ChrisCamilo/apc-universal-repair/issues/348) | 20 de 20 | — |
| [Notificações e avisos](https://github.com/ChrisCamilo/apc-universal-repair/issues/182) | 10 de 10 | — |
| [Backend](https://github.com/ChrisCamilo/apc-universal-repair/issues/211): sessões, SQLite ou PostgreSQL, pareamento | 19 de 19 | — |
| [Internacionalização](https://github.com/ChrisCamilo/apc-universal-repair/issues/542) | 8 de 8 | — |
| [Modo offline](https://github.com/ChrisCamilo/apc-universal-repair/issues/400) | 12 de 13 | Testar a sincronização entre o computador e dois celulares |
| [QA e qualidade dos testes](https://github.com/ChrisCamilo/apc-universal-repair/issues/325) | 49 de 49 | — |
| [Otimizações e generalização](https://github.com/ChrisCamilo/apc-universal-repair/issues/132) | 13 de 13 | Contínuo, entre os épicos de funcionalidade |
| [Ficha técnica](https://github.com/ChrisCamilo/apc-universal-repair/issues/5) | Sem tasks ainda | Sem data |
| Depois: visualizador 3D, ficha de manutenção, diagnósticos, valores de referência | — | Não começado |

O MVP foi estimado em 228 story points e concluído em 8 de outubro de 2026, quatro semanas depois de os épicos serem abertos, junto com a aba Catálogo e a reorganização dos estilos:

| Épico | Tasks concluídas | Story points |
|---|---|---|
| Design System | 27 | 130 |
| Auth | 6 | 21 |
| Dashboard (com a aba Catálogo) | 6 | 31 |
| Estoque | 18 | 96 |
| Otimizações | 9 | 43 |
| **Total** | **66** | **321** |

### Tecnologias

Monorepo com **pnpm** + **Turborepo**:

| Pacote | O que é |
|---|---|
| `apps/web` | App web — React 19, Vite 8, Tailwind CSS 4, React Router 8 e Storybook 11 |
| `apps/mobile` | App para celular — React Native 0.88, com o VisionCamera para ler o QR code do servidor |
| `apps/desktop` | App desktop para Windows — Electron 45 com o build da web, empacotado pelo electron-builder |
| `apps/api` | API — Fastify 5, Zod, Prisma 7 com SQLite ou PostgreSQL, e sharp para reduzir as fotos |
| `packages/tokens` | Tokens do design system: tema, tipografia, ícones e ids de estilo, compartilhados entre web e celular |
| `packages/ui-spec` | Contratos dos componentes que os componentes da web e do celular seguem igual |
| `packages/domain` | Schemas Zod, regras, textos e tipos compartilhados entre web, celular e API, com a lista de rotas da API |

Os testes de cada camada, as ferramentas e onde rodam estão em [Estratégia de testes](#estratégia-de-testes). O CI (GitHub Actions) também roda o lint, a checagem de tipos, o build e a auditoria de licenças em cada pull request e em cada push na main.

| Documento | O que cobre |
|---|---|
| [Arquitetura](docs/architecture.md#-português-brasil) | Como os apps e pacotes se encaixam, e as tecnologias de cada um |
| [Banco de dados](docs/database.md#-português-brasil) | As tabelas, como se relacionam e as migrações |
| [Testes](docs/testing.md#-português-brasil) | Como rodar os testes, ler os relatórios e mantê-los |
| [Estoque por seção](docs/specs/inventory-by-section.md#-português-brasil) | A spec da visão por seção do Estoque, dos cartões A4 e das suas tasks |
| [Processo de QA](https://chriscamilo.github.io/apc-universal-repair/qa.html) | Como cada mudança é verificada, da task ao app instalado, numa página interativa: camadas de teste, gates do CI, checklists, bugs, releases e riscos conhecidos |
| [Servidor em casa](docs/home-server.md#-português-brasil) | Instalar o app desktop e o celular em casa, backup e solução de problemas |
| [App desktop](apps/desktop/README.md#-português-brasil) · [App do celular](apps/mobile/README.md#-português-brasil) · [App web](apps/web/README.md#-português-brasil) | Build, publicação e os scripts de cada app |
| [Licenças](docs/licenses.md#-português-brasil) | A auditoria da licença de cada pacote |

### Como Rodar

**Requisitos:** Node.js 22.13 ou mais novo e pnpm 12 (`corepack enable` escolhe a versão certa). O banco é um arquivo SQLite por padrão, sem nada para instalar; o PostgreSQL também funciona, indicado no `DATABASE_URL` ([documentação do banco](docs/database.md#sqlite-1)).

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # SQLite por padrão
pnpm --filter @apc/api db:migrate         # cria as tabelas
pnpm --filter @apc/api db:seed            # usuários de teste, listas padrão e itens de exemplo
pnpm dev                                  # API na porta 3333 (a documentação em /docs), web na 5173
pnpm --filter @apc/web exec playwright install chromium   # uma vez, antes de rodar os testes
```

Entre com um usuário de teste de `packages/domain/src/auth/testUsers.ts`, como `test.user` / `opala4100` (valores só de teste), ou crie uma conta em *Criar conta*.

| Comando | O que faz |
|---|---|
| `pnpm dev` | Roda todos os apps em modo de desenvolvimento |
| `pnpm build` | Gera o build de todos os pacotes |
| `pnpm lint` | Roda o lint em todos os pacotes |
| `pnpm typecheck` | Checa os tipos do código que o build não checa (testes da API e do shared, celular) |
| `pnpm test` | Roda os testes unitários e de componente (shared, API, web no Chromium, celular, desktop) |
| `pnpm test:coverage` | Roda-os medindo a cobertura de cada pacote, e depois a mostra numa tabela |
| `pnpm --filter @apc/web test:e2e` | Roda os testes E2E da web em 1280×720 e 360×780, subindo a API e o app web; a porta 3333 precisa estar livre |
| `pnpm test:e2e` | Faz o build de todos os pacotes e depois roda os E2E da web, do desktop e do celular; o do celular precisa dos APKs gerados e de um emulador Android rodando ([como](docs/testing.md#como-o-e2e-do-celular-roda)) |
| `pnpm --filter @apc/api start` | Sobe a API compilada com o Node (rode `pnpm build` antes) |
| `pnpm --filter @apc/api photos:compress` | Reduz as fotos guardadas antes de as fotos serem reduzidas ao salvar (uma vez; pode rodar de novo) |

### Como Contribuir

Mensagens de commit, nomes de branch, títulos de pull request, épicos, tasks e as regras de código, estilo e testes estão no [AGENTS.md](AGENTS.md). Contribuições de fora só são aceitas com uma cessão dos direitos delas assinada (CLA), para o código manter um só autor.

### Licença

Todos os direitos reservados. O código é público para ser lido e avaliado: qualquer pessoa pode cloná-lo e compilar, executar e testar no próprio computador para avaliá-lo, mas reaproveitá-lo em outro projeto, distribuí-lo ou publicá-lo, executá-lo como serviço para outras pessoas, o uso comercial e as obras derivadas pedem a autorização por escrito do autor ([LICENSE](LICENSE)). Os softwares de terceiros que ele leva mantêm as próprias licenças, listadas no [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
