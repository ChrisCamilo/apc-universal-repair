# @apc/mobile

🇺🇸 [English (US)](#-english-us) | 🇧🇷 [Português (Brasil)](#-português-brasil)

---

## 🇺🇸 English (US)

The Android app of APC Universal Repair, in React Native. In development it talks to the API that `pnpm dev` runs, which the emulator reaches at `10.0.2.2:3333`. A release APK runs without Metro and pairs with the desktop app's server by a QR code, then talks to it over HTTPS: which phones it runs on, pairing, authorizing a device and updating are in the [home server guide](../../docs/home-server.md#5-the-phone); how it works inside, in the [architecture doc](../../docs/architecture.md#phone-pairing--pareamento-do-celular).

### Scripts

Run them from the repository root with `pnpm --filter @apc/mobile <script>`.

| Script | What it does |
|---|---|
| `start` | Starts the Metro bundler |
| `android` | Runs the app on the phone or emulator `adb` sees |
| `test` | Runs the Jest tests |
| `build:e2e` | Builds the release APK and its test APK for an x86_64 emulator, which `test:e2e` installs |
| `test:e2e` | Runs the Detox end-to-end tests on an Android emulator, and closes it if it booted it; `--screenshots` saves each step's screen ([docs/testing.md](../../docs/testing.md#how-the-phone-e2e-run)) |
| `android:apk` | Builds the release APK in `android/app/build/outputs/apk/release/app-release.apk` |
| `android:aab` | Builds `app-release.aab`, for the Play Store (not published) |
| `android:install` | Installs the release APK on the phone or emulator `adb` sees |

### Building a release

1. **The Android SDK:** install Android Studio, set the user variable `ANDROID_HOME` to the SDK (`%LOCALAPPDATA%\Android\Sdk`) and add its `platform-tools` and `emulator` folders to the `PATH`. In the SDK Manager (*SDK Tools*, *Show Package Details*), install NDK `28.2.13676358`, the one React Native asks for, and CMake `3.31.6`, whose ninja handles the monorepo's long paths on Windows. It needs JDK 17 or newer in `JAVA_HOME`.
2. **The upload key,** made once and kept out of the repository, with a backup: without it, a new version can't update the installed app.
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore apc-upload.keystore -alias apc-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   Point Gradle at it in `%USERPROFILE%\.gradle\gradle.properties`, or in environment variables of the same names:
   ```properties
   APC_UPLOAD_STORE_FILE=C:/Users/you/keys/apc-upload.keystore
   APC_UPLOAD_STORE_PASSWORD=the keystore's password
   APC_UPLOAD_KEY_ALIAS=apc-upload
   APC_UPLOAD_KEY_PASSWORD=the key's password
   ```
   Without them, the release is signed with the debug key and Gradle warns: it installs, but can't update an app signed with the upload key, which then has to be uninstalled once.
3. **Build and install** with `android:apk` and `android:install`.

The app is built for `arm64-v8a`, and `x86_64` for the emulator.

### Good to know

- **Version:** `package.json`'s, the same as the desktop app's ([publishing a version](../desktop/README.md#publishing-a-version)). The version code Android compares is `major*10000 + minor*100 + patch`, unless `APC_VERSION_CODE` sets it.
- **CI:** the *Android* workflow builds the release APK. On pull requests that touch the app it only checks the APK builds; run by hand, it also uploads it as an artifact for 14 days; the *Desktop* workflow's release calls it for the APK it carries. Run by hand and for the release, its `e2e` job also runs the phone E2E on an emulator, and a failure stops the release. With the secrets `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS` and `ANDROID_UPLOAD_KEY_PASSWORD` it signs with the upload key; without them, with the debug key, and the artifact's name ends in `-debug-signed`.
- **Licenses:** after adding or upgrading a native module, run `./gradlew :app:writeLicenses` in `android/`, which writes the release's Android libraries to `licenses.json`, then `pnpm licenses:write`. The workflow fails when the file is out of date.
- **Icon:** the APC gauge, as an adaptive icon (`res/mipmap-anydpi-v26`); the PNGs for Android 7 come from `scripts/make-icon.ps1`.

---

## 🇧🇷 Português (Brasil)

O app Android do APC Universal Repair, em React Native. Em desenvolvimento, ele fala com a API que o `pnpm dev` roda, que o emulador alcança em `10.0.2.2:3333`. Um APK de release roda sem o Metro e pareia com o servidor do app desktop por um QR code, e depois fala com ele por HTTPS: em quais celulares ele roda, o pareamento, a autorização de um aparelho e as atualizações estão no [guia do servidor em casa](../../docs/home-server.md#5-o-celular); como ele funciona por dentro, no [documento de arquitetura](../../docs/architecture.md#phone-pairing--pareamento-do-celular).

### Scripts

Rode a partir da raiz do repositório com `pnpm --filter @apc/mobile <script>`.

| Script | O que faz |
|---|---|
| `start` | Inicia o bundler Metro |
| `android` | Roda o app no celular ou emulador que o `adb` vê |
| `test` | Roda os testes do Jest |
| `build:e2e` | Gera o APK de release e o APK de teste para um emulador x86_64, que o `test:e2e` instala |
| `test:e2e` | Roda os testes de ponta a ponta do Detox num emulador Android, e o fecha se foi ele que ligou; `--screenshots` salva a tela de cada passo ([docs/testing.md](../../docs/testing.md#como-o-e2e-do-celular-roda)) |
| `android:apk` | Gera o APK de release em `android/app/build/outputs/apk/release/app-release.apk` |
| `android:aab` | Gera o `app-release.aab`, para a Play Store (não publicado) |
| `android:install` | Instala o APK de release no celular ou emulador que o `adb` vê |

### Gerar uma release

1. **O Android SDK:** instale o Android Studio, defina a variável de usuário `ANDROID_HOME` com o SDK (`%LOCALAPPDATA%\Android\Sdk`) e coloque as pastas `platform-tools` e `emulator` dele no `PATH`. No SDK Manager (*SDK Tools*, *Show Package Details*), instale o NDK `28.2.13676358`, o que o React Native pede, e o CMake `3.31.6`, cujo ninja aceita os caminhos longos do monorepo no Windows. Ele precisa de um JDK 17 ou mais novo no `JAVA_HOME`.
2. **A chave de upload,** criada uma vez e guardada fora do repositório, com uma cópia de segurança: sem ela, uma versão nova não consegue atualizar o app instalado.
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore apc-upload.keystore -alias apc-upload -keyalg RSA -keysize 2048 -validity 10000
   ```
   Aponte o Gradle para ela no `%USERPROFILE%\.gradle\gradle.properties`, ou em variáveis de ambiente com os mesmos nomes:
   ```properties
   APC_UPLOAD_STORE_FILE=C:/Users/voce/keys/apc-upload.keystore
   APC_UPLOAD_STORE_PASSWORD=a senha do keystore
   APC_UPLOAD_KEY_ALIAS=apc-upload
   APC_UPLOAD_KEY_PASSWORD=a senha da chave
   ```
   Sem elas, o release é assinado com a chave de debug e o Gradle avisa: ele instala, mas não consegue atualizar um app assinado com a chave de upload, que então precisa ser desinstalado uma vez.
3. **Gere e instale** com o `android:apk` e o `android:install`.

O app é compilado para `arm64-v8a`, e `x86_64` para o emulador.

### Bom saber

- **Versão:** a do `package.json`, a mesma do app desktop ([publicar uma versão](../desktop/README.md#publicar-uma-versão)). O código de versão que o Android compara é `major*10000 + minor*100 + patch`, a não ser que o `APC_VERSION_CODE` o defina.
- **CI:** o workflow *Android* gera o APK de release. Nos pull requests que mexem no app, ele só confere que o APK é gerado; rodado à mão, também o envia como artefato por 14 dias; a release do workflow *Desktop* o chama para o APK que ela leva. Rodado à mão e para a release, o job `e2e` dele também roda o E2E do celular num emulador, e uma falha para a release. Com os secrets `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_UPLOAD_STORE_PASSWORD`, `ANDROID_UPLOAD_KEY_ALIAS` e `ANDROID_UPLOAD_KEY_PASSWORD` ele assina com a chave de upload; sem eles, com a de debug, e o nome do artefato termina em `-debug-signed`.
- **Licenças:** depois de adicionar ou atualizar um módulo nativo, rode o `./gradlew :app:writeLicenses` em `android/`, que grava as bibliotecas Android do release no `licenses.json`, e depois o `pnpm licenses:write`. O workflow falha quando o arquivo está desatualizado.
- **Ícone:** o medidor do APC, como ícone adaptável (`res/mipmap-anydpi-v26`); os PNGs para o Android 7 vêm do `scripts/make-icon.ps1`.
