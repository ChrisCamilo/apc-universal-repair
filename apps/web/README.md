# @apc/web

🇺🇸 [English (US)](#-english-us) | 🇧🇷 [Português (Brasil)](#-português-brasil)

---

## 🇺🇸 English (US)

Web app of APC Universal Repair: React 19, Vite and Tailwind 4, styled only through the theme tokens in `@apc/tokens/theme`.

### Scripts

Run them from the repository root with `pnpm --filter @apc/web <script>`, or from this folder with `pnpm <script>`.

| Script | What it does |
|---|---|
| `dev` | Starts the app on http://localhost:5173 (calls to `/api` go to the API on :3333) |
| `build` | Type-checks and builds the app into `dist/` |
| `lint` | Lints with oxlint, then the style and text guards |
| `test` | Runs the component tests with Vitest Browser Mode in Chromium |
| `test:screenshots` | Compares the base components' screenshots with their references, in every style and mode; the references are Linux images, made on CI ([docs/testing.md](../../docs/testing.md#screenshot-tests)) |
| `test:e2e` | Runs the Playwright E2E tests at 1280×720 and 360×780, starting the API and the app |
| `test:e2e:ui` | Opens the Playwright UI to run and debug the E2E tests |
| `storybook` | Opens Storybook on http://localhost:6006 |
| `build-storybook` | Builds a static Storybook into `storybook-static/` |
| `build:demo` | Builds the demo, which answers its API in the browser, into `dist-demo/` |
| `test:e2e:demo` | Runs the demo's E2E tests on the Pages site put together in `site/`, as Pages serves it |

The tests need Chromium once: `pnpm exec playwright install chromium`. Every merge that changes the web app or the shared packages publishes the Storybook in `/storybook/` and the demo in `/demo/` on [GitHub Pages](https://chriscamilo.github.io/apc-universal-repair/) (`.github/workflows/pages.yml`), and CI passing on main publishes the E2E report in `/report/`.

### Storybook

- The toolbar has a **style** switcher (`eighties`, `gt4`, `bmw90`, `fiat90`) and a **mode** switcher (`night`, `day`), so every story can be seen in all eight combinations.
- The **viewport** menu has the supported sizes: Desktop 1280×720, Mobile design 390×844 and Mobile minimum 360×780.
- **Foundations** shows the tokens as the active style and mode resolve them: palette, type scale, spacing, radii and motion.
- **Screens** rebuilds the wireframe screens from the design system alone: the Login, and the Dashboard on its Catalog and Inventory tabs, with sample data.
- Stories live next to the code as `*.stories.tsx` and use the same Tailwind setup as the app.

---

## 🇧🇷 Português (Brasil)

App web do APC Universal Repair: React 19, Vite e Tailwind 4, com estilo vindo só dos tokens de tema em `@apc/tokens/theme`.

### Scripts

Rode a partir da raiz do repositório com `pnpm --filter @apc/web <script>`, ou desta pasta com `pnpm <script>`.

| Script | O que faz |
|---|---|
| `dev` | Sobe o app em http://localhost:5173 (as chamadas para `/api` vão para a API na porta 3333) |
| `build` | Confere os tipos e gera o build do app em `dist/` |
| `lint` | Roda o lint com o oxlint, e depois as guardas de estilo e de texto |
| `test` | Roda os testes de componente com o Vitest Browser Mode no Chromium |
| `test:screenshots` | Compara os screenshots dos componentes base com as referências, em todos os estilos e modos; as referências são imagens Linux, feitas no CI ([docs/testing.md](../../docs/testing.md#testes-de-screenshot)) |
| `test:e2e` | Roda os testes E2E do Playwright em 1280×720 e 360×780, subindo a API e o app |
| `test:e2e:ui` | Abre a interface do Playwright para rodar e depurar os testes E2E |
| `storybook` | Abre o Storybook em http://localhost:6006 |
| `build-storybook` | Gera um Storybook estático em `storybook-static/` |
| `build:demo` | Gera a demo, que responde a API no navegador, em `dist-demo/` |
| `test:e2e:demo` | Roda os testes E2E da demo no site do Pages montado em `site/`, como o Pages o serve |

Os testes precisam do Chromium uma vez: `pnpm exec playwright install chromium`. Todo merge que muda o app web ou os pacotes compartilhados publica o Storybook em `/storybook/` e a demo em `/demo/` no [GitHub Pages](https://chriscamilo.github.io/apc-universal-repair/) (`.github/workflows/pages.yml`), e o CI passando na main publica o relatório do E2E em `/report/`.

### Storybook

- A barra de ferramentas tem um seletor de **estilo** (`eighties`, `gt4`, `bmw90`, `fiat90`) e um de **modo** (`night`, `day`), para ver qualquer story nas oito combinações.
- O menu de **viewport** tem os tamanhos suportados: Desktop 1280×720, Mobile design 390×844 e Mobile mínimo 360×780.
- **Foundations** mostra os tokens como o estilo e o modo ativos os resolvem: paleta, escala tipográfica, espaçamento, raios e movimento.
- **Screens** remonta as telas do wireframe só com o design system: o Login e o Dashboard nas abas Catálogo e Estoque, com dados de exemplo.
- As stories ficam junto do código como `*.stories.tsx` e usam o mesmo Tailwind do app.
