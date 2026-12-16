import { useState } from 'react';
import type { ItemSection } from '@apc/domain/item-sections';
import type { Item } from '@apc/domain/items';
import { sectionCards, stockSections, type SectionCard } from '@apc/domain/section-cards';

// What the dialogs that take sections of the stock hold (the printed cards and the spreadsheet): the sections chosen,
// and whether the parts with no stock go too, on by default. They choose among the sections of the whole stock,
// whatever the search and the filters.

export type SectionChoice = {
  /** Every section of the stock, in order. */
  sections: ItemSection[];
  /** The keys of those chosen. */
  chosen: ReadonlySet<string>;
  /** Chooses sections by their keys; null chooses them all. */
  choose: (keys: ReadonlySet<string> | null) => void;
  outOfStock: boolean;
  setOutOfStock: (outOfStock: boolean) => void;
  /** How many rows each section gives, by its key; a section left with none isn't there. */
  counts: ReadonlyMap<string, number>;
  /** The sections chosen with the rows that go, without those left with none. */
  cards: SectionCard[];
};

/**
 * Holds the choice of sections of a dialog.
 * @param stock Every item in stock; none while the dialog is closed.
 * @param initial The keys of the sections chosen at first; every section when null.
 * @returns The sections, the choice, and what changes it.
 */
export function useSectionChoice(stock: readonly Item[], initial: ReadonlySet<string> | null): SectionChoice {
  const sections = stockSections(stock);
  const keys = sections.map(({ key }) => key);
  // Null while every section is chosen, so one that comes in meanwhile is too.
  const [picked, setPicked] = useState(initial);
  const [outOfStock, setOutOfStock] = useState(true);
  const chosen = new Set(keys.filter(key => !picked || picked.has(key)));
  const every = sectionCards(stock, new Set(keys), outOfStock);
  return {
    sections,
    chosen,
    choose: setPicked,
    outOfStock,
    setOutOfStock,
    counts: new Map(every.map(({ key, rows }) => [key, rows.length])),
    cards: every.filter(({ key }) => chosen.has(key)),
  };
}
