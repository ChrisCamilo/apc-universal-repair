import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { testItem } from "@apc/domain/test-items";
import { TEST_TAGS } from "@apc/domain/test-tags";
import { TEST_USERS } from "@apc/domain/test-users";
import { printCards, sectionView } from "../../web/e2e/locators/inventory.ts";
import { expect, logIn, test } from "./support/fixtures.ts";

// The sections printed as cards in the desktop app, which saves their PDF where the user picks, with no print dialog
// (src/window/pdf.ts). Windows' own dialog can't be driven, so the main process's is stood in by an answer.

/** A section of two sheets, and one of one item, which fits under its end. */
const STOCK = Array.from({ length: 51 }, (_, index) =>
  testItem({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    name: `Peça ${String(index + 1).padStart(2, "0")}`,
    code: `P-${index + 1}`,
    location: index < 50 ? "Seção 01" : "Seção 02",
  }),
);

test.use({ stubStock: { items: STOCK } });

// Closes the save dialog and checks no file is written and the cards' dialog stays; then saves and checks the PDF is
// at the path picked, named after the day, with the two A4 pages the cards take. A name with a folder in it is
// refused, so the page can't choose where the file goes.
test("Desktop: the sections' cards are saved as a PDF with no print dialog", { tag: [TEST_TAGS.inventory] }, async ({ launchApp }) => {
  const { app, userData } = await launchApp();
  const page = await app.firstWindow();
  const file = path.join(userData, "cards.pdf");
  /** Answers the next save dialogs, and keeps the name each one offers. */
  const answer = (filePath: string) =>
    app.evaluate(({ dialog }, picked) => {
      dialog.showSaveDialog = ((...args: unknown[]) => {
        (globalThis as { offered?: string }).offered = (args.at(-1) as { defaultPath: string }).defaultPath;
        return Promise.resolve({ canceled: !picked, filePath: picked });
      }) as typeof dialog.showSaveDialog;
    }, filePath);
  await logIn(page, TEST_USERS[0]);
  await sectionView(page).bySection.click();
  const cards = printCards(page);
  await cards.open.click();

  await test.step("closing the save dialog writes nothing and keeps the cards' dialog", async () => {
    await answer("");
    await cards.submit.click();
    await expect.poll(() => app.evaluate(() => (globalThis as { offered?: string }).offered)).toMatch(/[\\/]cartoes-estoque-\d{4}-\d{2}-\d{2}\.pdf$/);
    await expect(cards.submit).toBeEnabled();
    await expect(cards.root).toBeVisible();
    expect(existsSync(file)).toBe(false);
  });

  await test.step("saving writes the PDF, an A4 page for each sheet", async () => {
    await answer(file);
    await cards.submit.click();
    await expect(cards.saved).toBeVisible();
    await expect(cards.root).toBeHidden();
    const pdf = readFileSync(file, "latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    const sizes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(([, width, height]) => [Math.round(Number(width)), Math.round(Number(height))]);
    expect(sizes).toEqual([
      [595, 842],
      [595, 842],
    ]);
  });

  await test.step("a name with a folder in it is refused", async () => {
    const refused = await page.evaluate(() =>
      (window as unknown as { apcDesktop: { savePdf: (name: string) => Promise<string> } }).apcDesktop.savePdf("../cards.pdf").then(
        () => false,
        () => true,
      ),
    );
    expect(refused).toBe(true);
  });
});
