# @apc/desktop

🇺🇸 [English (US)](#-english-us) | 🇧🇷 [Português (Brasil)](#-português-brasil)

---

## 🇺🇸 English (US)

The Windows desktop app of APC Universal Repair: the web app packaged with Electron, with the API inside, which it runs for the phone. Installing and using it at home — the database, the phone's access, backups, importing an old server, updates and uninstalling — is in the [home server guide](../../docs/home-server.md); how it works inside, in the [architecture doc](../../docs/architecture.md#desktop-app--app-desktop).

### Scripts

Run them from the repository root with `pnpm --filter @apc/desktop <script>`.

| Script | What it does |
|---|---|
| `dev` | Opens the app on the web dev server and the API that `pnpm dev` runs (run `pnpm dev` too) |
| `dist` | Builds the web app and writes the installer, `APC-Universal-Repair-Setup-<version>.exe`, and a portable exe to `release/` |
| `test` | Runs the main process's unit tests |
| `test:e2e` | Runs the smoke test in Electron (build the web app and the desktop app first) |

### Publishing a version

Versions are published on demand as [GitHub Releases](https://github.com/ChrisCamilo/apc-universal-repair/releases), never on their own:

1. In a pull request, raise `version` in `apps/desktop/package.json`, `apps/api/package.json` and `apps/mobile/package.json` to the same one, and add the notes in `docs/releases/v<version>.md`, English then Portuguese. Bring the progress in the project's README and the test numbers, there and on the QA page, up to date too, except in a patch release for an `S1`.
2. Before merging it, run an exploratory session for each area the release changes, with that area's charter from the [QA page](https://chriscamilo.github.io/apc-universal-repair/qa.html#explore) and its timebox, on the installed app or a real phone when the charter asks for one. Paste each session's notes (the page's *Copy as Markdown*) into the pull request, under *Exploratory sessions*.
3. Merge it, then run *Actions → Desktop → Run workflow* on `main`.
4. The workflow builds and smoke-tests the app, runs the phone E2E on an Android emulator and tests an update from the latest release to this one ([how](../../docs/testing.md#how-the-update-test-runs)), a failure in either stopping the release. Then it creates the release `v<version>` with those notes, the installer, `latest.yml` and the blockmap (what the updater reads), the portable exe and the phone's APK, which the *Android* workflow builds signed with the upload key. Without the upload key in the secrets, the release goes out without the APK, since a debug-signed one can't update the phones.
5. Check it on the devices, and write the results in a comment on the release pull request:
   - **The installed app, in 10 minutes:** log in, the Inventory's list, create and edit an item, the Catalog down to an engine sheet, the bell.
   - **The phone:** paired with a server already on the new version, it says the version is out, opens and installs the APK, and still lists the stock after it, without a new QR code. The phone E2E already ran the main flows on an emulator in step 4; this check covers what they can't: the update itself, on a real phone.

What fails, in a session or a check, becomes a bug issue with its severity (AGENTS.md, "Bugs"). An `S1` gets a patch release.

A version already released, or different versions in the three apps, are refused. Pull requests run the smoke test, and the update test when they change the installer, the migrations or the desktop's config.

### Good to know

- **Updates:** the installed app checks the releases when it opens and every 6 hours, downloads only what changed, and installs it on closing or with *Reiniciar agora*. The portable exe and development runs don't update. A computer on v0.1.0, which has no updater, needs v0.2.0 installed once by hand.
- **Update safety:** the builds are unsigned, so the updater accepts a version with no publisher signature after checking it against the sha512 in `latest.yml`. What keeps updates safe is the GitHub account that publishes them, which must have two-factor authentication on.
- ***Sobre esta versão*** shows the version's notes from `docs/releases/v<version>.md`, which the web build takes in (`virtual:apc-release` in `apps/web/vite.config.ts`), so they show offline.
- **Ports and data:** the app's server listens on 3000, apart from the 3333 of a development API, with its data in `%APPDATA%\APC Universal Repair\data` and its logs in `logs\`.
- **A server on another computer:** create `config.json` in `%APPDATA%\APC Universal Repair` with `{ "apiUrl": "http://192.168.0.10:3000" }`, or set `APC_API_URL`. The app then runs no server, and warns when that one answers another version on `/health`.
- **Installer pages:** NSIS rules for `build/installer.nsh` are in [AGENTS.md](../../AGENTS.md#windows-installer-nsis).
- **Icon:** `build/icon.png` is the APC gauge at 512px; `scripts/make-icon.ps1` draws `build/icon.ico` from it, with every size Windows asks for. Run it again when the artwork changes. A run from the clone uses a Windows id of its own, so it never takes the installed app's taskbar icon; if a window shows Electron's atom, delete the `Electron.lnk` a run from before v0.2.1 left in the Start menu.

---

## 🇧🇷 Português (Brasil)

O app desktop para Windows do APC Universal Repair: o app web empacotado com o Electron, com a API dentro, que ele roda para o celular. Instalar e usar em casa — o banco, o acesso pelo celular, backup, importar um servidor antigo, atualizações e desinstalar — está no [guia do servidor em casa](../../docs/home-server.md#-português-brasil); como ele funciona por dentro, no [documento de arquitetura](../../docs/architecture.md#desktop-app--app-desktop).

### Scripts

Rode a partir da raiz do repositório com `pnpm --filter @apc/desktop <script>`.

| Script | O que faz |
|---|---|
| `dev` | Abre o app sobre o servidor de desenvolvimento da web e a API que o `pnpm dev` roda (rode também o `pnpm dev`) |
| `dist` | Gera o build da web e grava o instalador, `APC-Universal-Repair-Setup-<versão>.exe`, e um exe portátil em `release/` |
| `test` | Roda os testes unitários do processo principal |
| `test:e2e` | Roda o smoke test no Electron (gere antes o build da web e do app desktop) |

### Publicar uma versão

As versões são publicadas sob demanda como [GitHub Releases](https://github.com/ChrisCamilo/apc-universal-repair/releases), nunca sozinhas:

1. Num pull request, suba o `version` em `apps/desktop/package.json`, `apps/api/package.json` e `apps/mobile/package.json` para a mesma versão, e escreva as notas em `docs/releases/v<versão>.md`, em inglês e depois em português. Atualize também o progresso no README do projeto e os números dos testes, nele e na página de QA, menos numa release de correção de um `S1`.
2. Antes do merge, faça uma sessão exploratória para cada área que a release muda, com a missão dessa área na [página de QA](https://chriscamilo.github.io/apc-universal-repair/qa.html#explore) e o tempo dela, no app instalado ou num celular de verdade quando a missão pede. Cole as anotações de cada sessão (o *Copiar em Markdown* da página) no pull request, em *Sessões exploratórias*.
3. Faça o merge e rode *Actions → Desktop → Run workflow* na `main`.
4. O workflow gera e testa o app, roda o E2E do celular num emulador Android e testa uma atualização da última release para esta ([como](../../docs/testing.md#como-o-teste-de-atualização-roda)), e uma falha em qualquer um para a release. Depois cria a release `v<versão>` com essas notas, o instalador, o `latest.yml` e o blockmap (o que o atualizador lê), o exe portátil e o APK do celular, que o workflow *Android* gera assinado com a chave de upload. Sem a chave de upload nos secrets, a release sai sem o APK, já que um assinado com a de debug não atualiza os celulares.
5. Confira nos aparelhos e escreva os resultados num comentário no pull request da release:
   - **O app instalado, em 10 minutos:** login, a lista do Estoque, criar e editar um item, o Catálogo até a ficha de um motor, o sino.
   - **O celular:** pareado com um servidor já na versão nova, ele avisa da versão, abre e instala o APK e continua listando o estoque depois, sem um QR code novo. O E2E do celular já rodou os fluxos principais num emulador no passo 4; esta conferência cobre o que eles não cobrem: a própria atualização, num celular de verdade.

O que falhar, numa sessão ou numa conferência, vira uma issue de bug com a severidade (AGENTS.md, "Bugs"). Um `S1` ganha uma release de correção.

Uma versão já publicada, ou versões diferentes nos três apps, são recusadas. Os pull requests rodam o smoke test, e o teste de atualização quando mudam o instalador, as migrations ou a configuração do desktop.

### Bom saber

- **Atualizações:** o app instalado procura as releases quando abre e a cada 6 horas, baixa só o que mudou e instala ao fechar ou com o *Reiniciar agora*. O exe portátil e o app em desenvolvimento não se atualizam. Um computador com a v0.1.0, que não tem atualizador, precisa da v0.2.0 instalada uma vez na mão.
- **Segurança das atualizações:** os builds não são assinados, então o atualizador aceita uma versão sem assinatura de editor depois de conferi-la com o sha512 do `latest.yml`. O que mantém as atualizações seguras é a conta do GitHub que as publica, que precisa estar com a autenticação em dois fatores ligada.
- **O *Sobre esta versão*** mostra as notas da versão, do `docs/releases/v<versão>.md`, que o build da web leva junto (`virtual:apc-release` no `apps/web/vite.config.ts`), então elas aparecem sem internet.
- **Portas e dados:** o servidor do app escuta na 3000, separada da 3333 de uma API de desenvolvimento, com os dados em `%APPDATA%\APC Universal Repair\data` e os logs em `logs\`.
- **Um servidor em outro computador:** crie o `config.json` em `%APPDATA%\APC Universal Repair` com `{ "apiUrl": "http://192.168.0.10:3000" }`, ou defina o `APC_API_URL`. O app então não roda servidor nenhum, e avisa quando esse responde outra versão no `/health`.
- **Páginas do instalador:** as regras do NSIS para o `build/installer.nsh` estão no [AGENTS.md](../../AGENTS.md#windows-installer-nsis).
- **Ícone:** o `build/icon.png` é o velocímetro do APC em 512px; o `scripts/make-icon.ps1` gera dele o `build/icon.ico`, com todos os tamanhos que o Windows pede. Rode de novo quando a arte mudar. Um app rodando do clone usa um id do Windows próprio, para nunca tomar o ícone da barra de tarefas do app instalado; se uma janela mostrar o átomo do Electron, apague o `Electron.lnk` que um app rodando do clone antes da v0.2.1 deixou no menu Iniciar.
