// The licenses of the packages the project installs, and what the product owes them (#252). The project itself is
// all rights reserved (LICENSE, "UNLICENSED"), so nothing it ships may ask to open its code:
// - `node scripts/licenses.mjs check` (CI) fails when an installed package, development ones included, has a license
//   outside ALLOWED that isn't one of the REVIEWED exceptions, and when THIRD_PARTY_NOTICES.md misses a package that
//   ships;
// - `node scripts/licenses.mjs write` writes THIRD_PARTY_NOTICES.md, with the license text of every package that
//   ships, as MIT, BSD and Apache ask, copied into the installer and the APK, and docs/licenses.md, the audit's
//   report. Run it after adding or upgrading a dependency.
// What ships: the production dependencies of the apps (the web build, the desktop app with the server it bundles, and
// the phone app) and of the shared packages, the native modules the desktop server installs on its own, and the
// Android libraries in the phone app's release, which `gradlew :app:writeLicenses` writes to
// apps/mobile/android/licenses.json with the licenses their POMs name, since resolving them takes the Android SDK (the
// Android workflow checks the file is up to date). Electron and Chromium ship their own notices beside the app
// (LICENSE.electron.txt and LICENSES.chromium.html). The npm lists come from `pnpm licenses list`.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The licenses allowed without review: permissive ones, which ask only to keep their notice. */
export const ALLOWED = new Set([
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC-BY-4.0",
  "CC0-1.0",
  "ISC",
  "MIT",
  "OFL-1.1",
  "Python-2.0",
  "Unlicense",
  "WTFPL",
]);
/** The repository's folder. */
const ROOT = path.join(import.meta.dirname, "..");
/** The phone app's release libraries and the licenses their POMs name, as `gradlew :app:writeLicenses` writes them. */
const ANDROID_LICENSES_FILE = path.join(ROOT, "apps", "mobile", "android", "licenses.json");
/** The notices' copy in the phone app, which Android packs into the APK. */
const NOTICES_ANDROID = path.join(ROOT, "apps", "mobile", "android", "app", "src", "main", "assets", "THIRD_PARTY_NOTICES.md");
/** The notices shipped with the installer and the APK. */
export const NOTICES_FILE = path.join(ROOT, "THIRD_PARTY_NOTICES.md");
/**
 * The SPDX id of each license name the Android libraries' POMs use, which they spell their own way. A name none of
 * them matches is kept as it is, so the check fails on it until it's added here or reviewed.
 */
const POM_LICENSES = [
  { name: /^(the )?apache( software)? license,? version 2\.0$|^apache[- ]2(\.0)?$/i, spdx: "Apache-2.0" },
  // Bolts-Android's: the BSD license with three clauses (https://github.com/BoltsFramework/Bolts-Android).
  { name: /^bsd license$/i, spdx: "BSD-3-Clause" },
  { name: /^(the )?mit( license)?$/i, spdx: "MIT" },
];
/** The audit's report. */
const REPORT_FILE = path.join(ROOT, "docs", "licenses.md");
/**
 * The packages outside ALLOWED, each reviewed: what it is, why it is fine, in English and Portuguese, and the license
 * it may carry.
 */
export const REVIEWED = [
  {
    name: /^@img\/sharp-(?!libvips)/,
    license: "LGPL-3.0-or-later",
    en: "sharp's prebuilt binary, with libvips under the LGPL as its own DLLs (libvips-42.dll). They ship unchanged, as separate libraries the user can replace, with their notice and their source at https://github.com/libvips/libvips, which the LGPL allows in a closed product.",
    pt: "O binário pronto do sharp, com a libvips sob a LGPL nas próprias DLLs (libvips-42.dll). Elas vão sem mudanças, como bibliotecas separadas que o usuário pode trocar, com o aviso delas e o código-fonte em https://github.com/libvips/libvips, o que a LGPL permite num produto fechado.",
  },
  {
    name: /^@img\/sharp-libvips/,
    license: "LGPL-3.0-or-later",
    en: "libvips itself, prebuilt for sharp, under the LGPL: the same as above.",
    pt: "A própria libvips, pronta para o sharp, sob a LGPL: o mesmo que acima.",
  },
  {
    name: /^lightningcss/,
    license: "MPL-2.0",
    en: "Tailwind's CSS compiler, used only while building: the CSS it writes is the project's own, and the compiler doesn't ship.",
    pt: "O compilador de CSS do Tailwind, usado só no build: o CSS que ele escreve é do projeto, e o compilador não vai junto.",
  },
  {
    name: /^(@axe-core\/playwright|axe-core)$/,
    license: "MPL-2.0",
    en: "The accessibility rules the web E2E run on each screen, unchanged and used only by the tests: they don't ship.",
    pt: "As regras de acessibilidade que o E2E da web roda em cada tela, sem mudanças e usadas só pelos testes: elas não vão junto.",
  },
  {
    name: /^exeunt$/,
    license: "MPL-2.0",
    en: "A helper of bunyan, the logger of Detox's CLI, which runs the phone app's E2E, unchanged and used only by the tests: it doesn't ship.",
    pt: "Um auxiliar do bunyan, o logger do CLI do Detox, que roda o E2E do app do celular, sem mudanças e usado só pelos testes: ele não vai junto.",
  },
  {
    name: /^@wix-pilot\/detox$/,
    license: "Unknown",
    en: "Detox's adapter for Pilot, its natural-language test writer, which Detox brings along and the phone app's E2E don't use. Its package names no license; its repository (https://github.com/wix-incubator/pilot) is MIT. Used only by the tests: it doesn't ship.",
    pt: "O adaptador do Detox para o Pilot, o escritor de testes em linguagem natural dele, que o Detox traz junto e o E2E do app do celular não usa. O pacote não nomeia licença; o repositório dele (https://github.com/wix-incubator/pilot) é MIT. Usado só pelos testes: ele não vai junto.",
  },
  {
    name: /^multi-sort-stream$/,
    license: "bsd",
    en: "A stream helper of Detox's logs, under the BSD license with two clauses, as its LICENSE says, though its package spells it bsd. Used only by the phone app's E2E: it doesn't ship.",
    pt: "Um auxiliar de streams dos logs do Detox, sob a licença BSD de duas cláusulas, como o LICENSE dele diz, embora o pacote a escreva bsd. Usado só pelo E2E do app do celular: ele não vai junto.",
  },
  {
    name: /^elkjs$/,
    license: "EPL-2.0",
    en: "The graph layout of Prisma Studio, in the Prisma CLI, a development tool: it doesn't ship.",
    pt: "O layout de grafos do Prisma Studio, no CLI do Prisma, uma ferramenta de desenvolvimento: ele não vai junto.",
  },
  {
    name: /^com\.google\.(mlkit:|android\.gms:play-services-mlkit-)/,
    license: "ML Kit Terms of Service",
    en: "Google's ML Kit barcode scanner, which the phone app's camera uses to read the server's QR code on Conectar ao servidor, free under the ML Kit Terms of Service (https://developers.google.com/ml-kit/terms), part of the Google APIs Terms of Service. It reads the codes on the phone and sends Google no image; it does send usage and performance metrics, which the app's privacy notice must mention. Its code and models may not be reverse engineered.",
    pt: "O leitor de códigos do ML Kit do Google, que a câmera do app do celular usa para ler o QR code do servidor em Conectar ao servidor, gratuito sob os Termos de Serviço do ML Kit (https://developers.google.com/ml-kit/terms), parte dos Termos de Serviço das APIs do Google. Ele lê os códigos no celular e não envia imagem nenhuma ao Google; envia métricas de uso e de desempenho, que o aviso de privacidade do app precisa citar. O código e os modelos dele não podem passar por engenharia reversa.",
  },
  {
    name: /^com\.google\.android\.(gms:play-services-(base|basement|tasks)|odml:image)$/,
    license: "Android Software Development Kit License",
    en: "The Google Play services pieces ML Kit runs on (base, basement, tasks) and its image class, under the Android Software Development Kit License (https://developer.android.com/studio/terms.html), which lets apps ship them, closed and sold ones included.",
    pt: "As partes do Google Play services sobre as quais o ML Kit roda (base, basement, tasks) e a classe de imagem dele, sob a Licença do Android Software Development Kit (https://developer.android.com/studio/terms.html), que deixa os apps levá-las, fechados e vendidos inclusive.",
  },
];
/** The workspace packages whose production dependencies ship. */
const SHIPPED = ["@apc/api", "@apc/desktop", "@apc/domain", "@apc/mobile", "@apc/tokens", "@apc/ui-spec", "@apc/web"];
/** What ships besides them: sharp's binary for Windows, an optional dependency the desktop server installs. */
const SHIPPED_EXTRA = /^@img\/sharp-(win32-x64|libvips-win32-x64)$/;

/**
 * Tells whether an SPDX license expression is allowed without review: one of its OR choices with every AND part in
 * ALLOWED, e.g. "(MIT OR Apache-2.0)" or "MIT AND ISC".
 * @param expression The package's license, as package.json says it.
 * @returns True when allowed.
 */
export function allowed(expression) {
  return expression
    .replace(/[()]/g, "")
    .split(/\s+or\s+/i)
    .some((choice) => choice.split(/\s+and\s+/i).every((part) => ALLOWED.has(part.trim())));
}

/**
 * Reads the phone app's release Android libraries, as `gradlew :app:writeLicenses` wrote them.
 * @returns Each library by name ("group:artifact") and version, with its license as an SPDX expression ("NONE" when
 *   its POM names none) and the link its POM gives for the license's text.
 */
export function androidLibraries() {
  return JSON.parse(readFileSync(ANDROID_LICENSES_FILE, "utf8")).map(({ module, version, licenses }) => ({
    name: module,
    version,
    license: licenses.map(({ name }) => pomLicense(name)).join(" AND ") || "NONE",
    source: licenses[0]?.url ?? "",
  }));
}

/**
 * Lists the installed packages, as `pnpm licenses list` does.
 * @param options Whether to list only production dependencies, and of which workspace package.
 * @returns Each package once per version: its name, version, license, folder, author and home page.
 */
function installed(options = {}) {
  const flags = ["--json", options.prod ? "--prod" : "", options.filter ? `--filter ${options.filter}` : ""].filter(Boolean);
  const text = execSync(`pnpm licenses list ${flags.join(" ")}`, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return Object.entries(JSON.parse(text)).flatMap(([license, packages]) =>
    packages.flatMap((entry) =>
      entry.versions.map((version, index) => ({
        name: entry.name,
        version,
        license,
        folder: entry.paths[index] ?? entry.paths[0],
        author: entry.author,
        homepage: entry.homepage,
      })),
    ),
  );
}

/**
 * Reads a package's license text from its folder.
 * @param folder The package's folder.
 * @returns The text of its LICENSE, LICENCE, COPYING or NOTICE file, or undefined when it has none.
 */
function licenseText(folder) {
  const file = existsSync(folder) ? readdirSync(folder).find((name) => /^(licen[cs]e|copying|notice)(\.|-|$)/i.test(name)) : undefined;
  return file ? readFileSync(path.join(folder, file), "utf8").trim() : undefined;
}

/**
 * Writes THIRD_PARTY_NOTICES.md: every package that ships, with its license text.
 * @param shipped The packages that ship, sorted.
 * @param android The phone app's release Android libraries.
 * @returns The file's text.
 */
function noticesText(shipped, android) {
  const fence = "~~~~";
  const packages = shipped.map(({ name, version, license, folder, author, homepage }) => {
    const text =
      licenseText(folder) ??
      [
        `${license}${author ? `, by ${author}` : ""}. The package has no license file; its package.json names the license.`,
        `License text: https://spdx.org/licenses/${license.replace(/[()]/g, "").split(/\s+/)[0]}.html`,
        ...(homepage ? [`Source: ${homepage}`] : []),
      ].join("\n");
    return `### ${name} ${version}\n\n${license}\n\n${fence}text\n${text}\n${fence}`;
  });
  return [
    "# Third-party notices",
    "",
    "APC Universal Repair is © Christian Camilo, all rights reserved (see LICENSE). It ships the open-source software below, each under its own license, whose notice is kept here as that license asks. Electron and Chromium ship their notices beside the app, in LICENSE.electron.txt and LICENSES.chromium.html.",
    "",
    "O APC Universal Repair é © Christian Camilo, todos os direitos reservados (veja o LICENSE). Ele leva os softwares de código aberto abaixo, cada um sob a própria licença, cujo aviso fica aqui como essa licença pede. O Electron e o Chromium levam os avisos deles ao lado do app, no LICENSE.electron.txt e no LICENSES.chromium.html.",
    "",
    "Written by `node scripts/licenses.mjs write`; don't edit by hand.",
    "",
    "## npm packages",
    "",
    packages.join("\n\n"),
    "",
    "## Android libraries",
    "",
    "Every library in the phone app's release, from its Gradle tree; each one's license text is at its link.",
    "",
    "| Library | License | License text |",
    "|---|---|---|",
    ...android.map(({ name, version, license, source }) => `| ${name} ${version} | ${license} | ${source} |`),
    "",
  ].join("\n");
}

/**
 * Turns the license name a POM gives into its SPDX id, through POM_LICENSES.
 * @param name The name, e.g. "The Apache Software License, Version 2.0".
 * @returns The SPDX id, e.g. "Apache-2.0", or the name as it is when POM_LICENSES doesn't know it.
 */
export function pomLicense(name) {
  return POM_LICENSES.find((each) => each.name.test(name.trim()))?.spdx ?? name;
}

/**
 * Lists what an installed set breaks: each package whose license is neither allowed nor reviewed for it.
 * @param packages The installed packages, with their licenses.
 * @returns A line for each, e.g. "left-pad 1.0.0: GPL-3.0"; empty when nothing breaks.
 */
export function problems(packages) {
  return packages
    .filter(({ name, license }) => !allowed(license) && !REVIEWED.some((review) => review.name.test(name) && license.includes(review.license)))
    .map(({ name, version, license }) => `${name} ${version}: ${license}`);
}

/**
 * Writes docs/licenses.md: the audit, in English and Portuguese.
 * @param all Every installed package, development ones included.
 * @param shipped The packages that ship.
 * @param android The phone app's release Android libraries.
 * @returns The file's text.
 */
function reportText(all, shipped, android) {
  const counts = (packages) =>
    Object.entries(Object.groupBy(packages, ({ license }) => license))
      .map(([license, group]) => [license, group.length])
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .map(([license, count]) => `| ${license} | ${count} |`);
  const reviewed = (language) =>
    all
      .filter(({ license }) => !allowed(license))
      .map(({ name, version, license }) => {
        const review = REVIEWED.find((each) => each.name.test(name));
        return `| ${name} ${version} | ${license} | ${shipped.some((each) => each.name === name) ? (language === "en" ? "yes" : "sim") : language === "en" ? "no" : "não"} | ${review?.[language] ?? ""} |`;
      });
  return [
    "# Licenses · Licenças",
    "",
    "[🇺🇸 English](#-english-us) · [🇧🇷 Português](#-português-brasil)",
    "",
    "Written by `node scripts/licenses.mjs write`; don't edit by hand · Escrito pelo `node scripts/licenses.mjs write`; não edite à mão.",
    "",
    "---",
    "",
    "## 🇺🇸 English (US)",
    "",
    "APC Universal Repair is all rights reserved ([LICENSE](../LICENSE), `UNLICENSED` in every `package.json`). This is the audit of every package it installs, so a sold, closed product meets their licenses. `node scripts/licenses.mjs check` keeps it true in CI.",
    "",
    "- **Permissive** (MIT, ISC, BSD, Apache-2.0, 0BSD, BlueOak, Unlicense, CC0, WTFPL, Python-2.0, CC-BY-4.0, and OFL-1.1 for the fonts): fine in a closed, sold product. They ask to keep their notice, which [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) does, shipped with the installer and the APK. OFL fonts can't be sold on their own, only inside the product.",
    "- **Weak copyleft** (LGPL, MPL, EPL): only as reviewed below, unchanged and as separate libraries, or in tools that don't ship.",
    "- **Strong copyleft** (GPL, AGPL, SSPL): none is installed. One in what ships would ask to open the project's code, so CI refuses any new one.",
    `- **Shipped:** ${shipped.length} npm packages, the ${android.length} Android libraries of the phone app's release, and Electron with Chromium, which ship their own notices.`,
    "",
    "### Every installed package, by license",
    "",
    `${all.length} packages, development ones included:`,
    "",
    "| License | Packages |",
    "|---|---|",
    ...counts(all),
    "",
    "### Outside the permissive licenses",
    "",
    "| Package | License | Ships | Why it's fine |",
    "|---|---|---|---|",
    ...reviewed("en"),
    "",
    "### Android libraries",
    "",
    `Every library in the phone app's release, ${android.length} of them, from its Gradle tree: \`gradlew :app:writeLicenses\` writes them, with the licenses their POMs name, to \`apps/mobile/android/licenses.json\`, and the Android workflow fails when the file is out of date. THIRD_PARTY_NOTICES.md lists each one.`,
    "",
    "| License | Libraries |",
    "|---|---|",
    ...counts(android),
    "",
    "### Vehicle data",
    "",
    "The vehicle brands and models a server starts with (`STARTING_VEHICLE_BRANDS` in `@apc/domain/vehicle-lists`) are names only: facts, which no license covers. They were gathered from reliable, free sources whose terms allow this use, and only to confirm that each model exists and was sold in Brazil. Nothing was paid for, licensed or taken from members-only data, no site was scraped against its terms, and no text, photo, description or price was copied.",
    "",
    "- **Wikipedia in Portuguese:** each model's article, or its brand's article, read through the Wikimedia API one request at a time, as its etiquette asks, to confirm the model was sold in Brazil. The [Wikimedia Terms of Use](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) let facts be reused freely, without attribution; the articles' text (CC BY-SA 4.0) wasn't copied.",
    "- **FENABRAVE's public report of December 2025:** the names of the 21 brands most sold in Brazil in 2025, to choose the brands. No figure was kept.",
    "- **Left out:** a model no such source confirmed. Not used: FIPE (all rights reserved, and its full table is sold), the APIs and copies of its table that others publish, TecDoc, Car2DB, Teoalida and FENABRAVE's members-only data.",
    "",
    "The researched vehicles the Catalog gets in migrations (`20261202000000_catalog_vehicles` and the ones after it, from `docs/catalog-research/catalog-vehicles.json`) are facts too. Their generations and years, version names, and engines (displacement, cylinders, drive, power and torque) come with a short summary of each engine, written for APC from those numbers. No license covers facts, and Brazil has no right over databases as such. The [research report](catalog-research/README.md#fontes) lists the pages read, one page at a time, with no site copied in bulk. A small script opened Lumax's product pages and a few press articles; the rest was read page by page or through a web search:",
    "",
    "- **Wikipedia in Portuguese and English:** each vehicle's articles, used for the facts only, under the same Terms of Use as above. No sentence, table or photo of theirs was copied.",
    "- **The automotive press and spec sheets** (Autopapo, iCarros, Motor Show, AutoEntusiastas, O Mecânico, Webmotors, Garagem360, Gazeta SP, Autoo, Shopcar, Guia Carros, Olho no Carro, auto-data.net, and the others the report lists): single articles and sheets, for the years, versions and powers the Wikipedias lack or disagree on. A few model years (such as the Celta's 2016 and the 207's 2015) were checked on pages that show FIPE's values; no value was kept. Their terms restrict reproducing their content, and none of it was reproduced: only facts confirmed in them were kept.",
    "- **Part makers and shops** (Lumax, Loja do Mecânico, Bite): the years a bumper is sold for, only to check a generation's years. No photo, price or description was kept.",
    "- **Brand and model names** are trademarks, used only to say which vehicle a part fits, which the Brazilian industrial property law allows to makers and sellers of parts and accessories (Lei 9.279/96, art. 132). No logo is used, and nothing says APC is tied to a carmaker.",
    "",
    "### Contributions",
    "",
    "Outside contributions are only taken with a signed assignment of their rights (CLA), so the code keeps one author and can be relicensed or sold.",
    "",
    "This isn't legal advice: before selling the product, have a lawyer review the license and this audit.",
    "",
    "---",
    "",
    "## 🇧🇷 Português (Brasil)",
    "",
    "O APC Universal Repair tem todos os direitos reservados ([LICENSE](../LICENSE), `UNLICENSED` em todo `package.json`). Esta é a auditoria de todos os pacotes que ele instala, para que um produto fechado e vendido cumpra as licenças deles. O `node scripts/licenses.mjs check` a mantém verdadeira no CI.",
    "",
    "- **Permissivas** (MIT, ISC, BSD, Apache-2.0, 0BSD, BlueOak, Unlicense, CC0, WTFPL, Python-2.0, CC-BY-4.0, e a OFL-1.1 das fontes): servem num produto fechado e vendido. Elas pedem que o aviso delas seja mantido, o que o [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) faz, levado com o instalador e o APK. As fontes OFL não podem ser vendidas sozinhas, só dentro do produto.",
    "- **Copyleft fraco** (LGPL, MPL, EPL): só como revisado abaixo, sem mudanças e como bibliotecas separadas, ou em ferramentas que não vão junto.",
    "- **Copyleft forte** (GPL, AGPL, SSPL): nenhuma está instalada. Uma no que vai junto pediria para abrir o código do projeto, então o CI recusa qualquer nova.",
    `- **O que vai junto:** ${shipped.length} pacotes npm, as ${android.length} bibliotecas Android do release do app do celular, e o Electron com o Chromium, que levam os próprios avisos.`,
    "",
    "### Todos os pacotes instalados, por licença",
    "",
    `${all.length} pacotes, os de desenvolvimento inclusive:`,
    "",
    "| Licença | Pacotes |",
    "|---|---|",
    ...counts(all),
    "",
    "### Fora das licenças permissivas",
    "",
    "| Pacote | Licença | Vai junto | Por que serve |",
    "|---|---|---|---|",
    ...reviewed("pt"),
    "",
    "### Bibliotecas Android",
    "",
    `Todas as bibliotecas do release do app do celular, ${android.length} delas, da árvore do Gradle: o \`gradlew :app:writeLicenses\` as grava, com as licenças que os POMs delas indicam, no \`apps/mobile/android/licenses.json\`, e o workflow Android falha quando o arquivo está desatualizado. O THIRD_PARTY_NOTICES.md lista cada uma.`,
    "",
    "| Licença | Bibliotecas |",
    "|---|---|",
    ...counts(android),
    "",
    "### Dados de veículos",
    "",
    "As marcas e modelos de veículos com que um servidor começa (`STARTING_VEHICLE_BRANDS` em `@apc/domain/vehicle-lists`) são só nomes: fatos, que nenhuma licença cobre. Eles foram reunidos de fontes confiáveis e gratuitas cujos termos permitem esse uso, e só para confirmar que cada modelo existe e foi vendido no Brasil. Nada foi pago, licenciado ou tirado de dados exclusivos de associados, nenhum site foi raspado contra os termos dele, e nenhum texto, foto, descrição ou preço foi copiado.",
    "",
    "- **Wikipédia em português:** o artigo de cada modelo, ou o da marca dele, lido pela API da Wikimedia uma requisição por vez, como a etiqueta dela pede, para confirmar que o modelo foi vendido no Brasil. Os [Termos de Uso da Wikimedia](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) deixam os fatos serem reusados livremente, sem atribuição; o texto dos artigos (CC BY-SA 4.0) não foi copiado.",
    "- **O informativo público da FENABRAVE de dezembro de 2025:** os nomes das 21 marcas mais vendidas no Brasil em 2025, para escolher as marcas. Nenhum número foi guardado.",
    "- **Deixados de fora:** um modelo que nenhuma dessas fontes confirmou. Não usados: a FIPE (todos os direitos reservados, e a tabela completa dela é vendida), as APIs e cópias da tabela dela que outros publicam, TecDoc, Car2DB, Teoalida e os dados exclusivos de associados da FENABRAVE.",
    "",
    "Os veículos pesquisados que o Catálogo recebe em migrações (`20261202000000_catalog_vehicles` e as seguintes, a partir do `docs/catalog-research/catalog-vehicles.json`) também são fatos. As gerações e os anos delas, os nomes das versões e os motores (cilindrada, cilindros, tração, potência e torque) vêm com um resumo curto de cada motor, escrito para o APC a partir desses números. Nenhuma licença cobre fatos, e o Brasil não tem um direito sobre bases de dados em si. O [relatório da pesquisa](catalog-research/README.md#fontes) lista as páginas lidas, uma página por vez, sem copiar nenhum site em massa. Um script pequeno abriu as páginas de produto da Lumax e alguns artigos da imprensa; o resto foi lido página por página ou por uma busca na web:",
    "",
    "- **Wikipédia em português e em inglês:** os artigos de cada veículo, usados só pelos fatos, sob os mesmos Termos de Uso de acima. Nenhuma frase, tabela ou foto deles foi copiada.",
    "- **A imprensa automotiva e fichas técnicas** (Autopapo, iCarros, Motor Show, AutoEntusiastas, O Mecânico, Webmotors, Garagem360, Gazeta SP, Autoo, Shopcar, Guia Carros, Olho no Carro, auto-data.net, e os outros que o relatório lista): matérias e fichas avulsas, para os anos, as versões e as potências que as Wikipédias não têm ou em que discordam. Alguns anos-modelo (como o 2016 do Celta e o 2015 do 207) foram conferidos em páginas que mostram valores da FIPE; nenhum valor foi guardado. Os termos delas restringem a reprodução do conteúdo, e nada dele foi reproduzido: só ficaram fatos confirmados nelas.",
    "- **Fabricantes e lojas de peças** (Lumax, Loja do Mecânico, Bite): os anos para os quais um para-choque é vendido, só para conferir os anos de uma geração. Nenhuma foto, preço ou descrição foi guardado.",
    "- **Os nomes das marcas e dos modelos** são marcas registradas, usadas só para dizer a que veículo uma peça serve, o que a Lei da Propriedade Industrial permite a quem faz e vende peças e acessórios (Lei 9.279/96, art. 132). Nenhum logotipo é usado, e nada diz que o APC tem ligação com uma montadora.",
    "",
    "### Contribuições",
    "",
    "Contribuições de fora só são aceitas com uma cessão dos direitos delas assinada (CLA), para o código manter um só autor e poder ter a licença trocada ou ser vendido.",
    "",
    "Isto não é aconselhamento jurídico: antes de vender o produto, peça a um advogado que revise a licença e esta auditoria.",
    "",
  ].join("\n");
}

/**
 * Lists the packages that ship: the production dependencies of the workspace packages, and SHIPPED_EXTRA.
 * @param all Every installed package, to find SHIPPED_EXTRA in.
 * @returns Each once, by name and version, sorted, the workspace's own left out.
 */
function shippedPackages(all) {
  const found = new Map();
  for (const filter of SHIPPED) {
    for (const entry of installed({ prod: true, filter })) {
      found.set(`${entry.name}@${entry.version}`, entry);
    }
  }
  for (const entry of all.filter(({ name }) => SHIPPED_EXTRA.test(name))) {
    found.set(`${entry.name}@${entry.version}`, entry);
  }
  return [...found.values()].filter(({ name }) => !name.startsWith("@apc/")).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.version < b.version ? -1 : 1));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const command = process.argv[2];
  const all = installed();
  const android = androidLibraries();
  if (command === "check") {
    const found = [...problems(all), ...problems(android)];
    // Git may check the file out with CRLF line ends, on Windows.
    const notices = existsSync(NOTICES_FILE) ? readFileSync(NOTICES_FILE, "utf8").replace(/\r\n/g, "\n") : "";
    // The notices are written on Windows, whose optional native packages differ from Linux's: only what every
    // platform installs is checked.
    const missing = shippedPackages(all)
      .filter(({ name }) => !SHIPPED_EXTRA.test(name))
      .filter(({ name, version }) => !notices.includes(`### ${name} ${version}\n`))
      .map(({ name, version }) => `${name} ${version}`);
    for (const line of found) {
      console.error(
        `License not allowed: ${line}. Replace the package, or review it in scripts/licenses.mjs (REVIEWED); for an ` +
          "Android library whose POM spells a permissive license its own way, add the name to POM_LICENSES.",
      );
    }
    for (const line of missing) {
      console.error(`Not in THIRD_PARTY_NOTICES.md: ${line}. Run \`node scripts/licenses.mjs write\` on Windows.`);
    }
    console.log(
      `${all.length} packages and ${android.length} Android libraries checked, ${found.length} with a license not allowed, ` +
        `${missing.length} missing from the notices.`,
    );
    process.exitCode = found.length + missing.length > 0 ? 1 : 0;
  } else if (command === "write") {
    const shipped = shippedPackages(all);
    const notices = noticesText(shipped, android);
    writeFileSync(NOTICES_FILE, notices);
    writeFileSync(NOTICES_ANDROID, notices);
    writeFileSync(REPORT_FILE, reportText(all, shipped, android));
    console.log(
      `Wrote the notices of ${shipped.length} shipped packages and ${android.length} Android libraries, and the report of ${all.length}.`,
    );
  } else {
    console.error("Usage: node scripts/licenses.mjs <check | write>");
    process.exitCode = 1;
  }
}
