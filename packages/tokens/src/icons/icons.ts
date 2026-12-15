// Icon geometry shared by the web and mobile renderers. Each icon is a list of stroke-only shapes on a
// 16×16 grid with no color of its own: renderers draw them with the current text color.
// Import only the icons you use, so the others are left out of the bundle.

export const alertIcon: IconShape[] = [
  { kind: "path", d: "M8 2.2l6.2 10.9H1.8L8 2.2z" },
  { kind: "path", d: "M8 6.4v3.2M8 11.4v.1" },
];
// An arrow pointing left: back to the screen before.
export const backIcon: IconShape[] = [{ kind: "path", d: "M12.7 8H3.3M7.3 4l-4 4 4 4" }];
// A bell: the notifications.
export const bellIcon: IconShape[] = [
  { kind: "path", d: "M4.2 11.2V7.4a3.8 3.8 0 0 1 7.6 0v3.8l1.3 1.4H2.9z" },
  { kind: "path", d: "M6.6 14a1.5 1.5 0 0 0 2.8 0" },
];
// A camera: a photo taken now, such as a brand's Tirar foto on a phone.
export const cameraIcon: IconShape[] = [
  { kind: "path", d: "M2.7 5.3h2l1.3-2h4l1.3 2h2v7.4H2.7z" },
  { kind: "circle", cx: 8, cy: 8.7, r: 2.7 },
];
export const checkIcon: IconShape[] = [{ kind: "path", d: "M3.5 8.4l3 3 6-6.4" }];
// A check inside a ring: something done, such as a success toast.
export const checkRingIcon: IconShape[] = [
  { kind: "circle", cx: 8, cy: 8, r: 6.2 },
  { kind: "path", d: "M5.4 8.2l1.8 1.8 3.4-3.6" },
];
export const chevronIcon: IconShape[] = [{ kind: "path", d: "M6 3.5l4.5 4.5L6 12.5" }];
export const closeIcon: IconShape[] = [{ kind: "path", d: "M3.5 3.5l9 9M12.5 3.5l-9 9" }];
// An X inside a ring: something that failed, such as an error toast.
export const closeRingIcon: IconShape[] = [
  { kind: "circle", cx: 8, cy: 8, r: 6.2 },
  { kind: "path", d: "M6 6l4 4M10 6l-4 4" },
];
// A traffic cone: the mark of a part of the app still being built.
export const coneIcon: IconShape[] = [
  { kind: "path", d: "M6.6 2.5h2.8l2.6 9.5H4z" },
  { kind: "path", d: "M5.6 6.2h4.8M4.8 9h6.4M2.5 12h11" },
];
// A sheet over another: a copy, such as an item's Duplicar.
export const copyIcon: IconShape[] = [
  { kind: "rect", x: 5.3, y: 5.3, width: 8, height: 8, rx: 1.3 },
  { kind: "path", d: "M10.7 5.3V2.7H2.7v8h2.6" },
];
export const cubeIcon: IconShape[] = [
  { kind: "path", d: "M2.5 5L8 2.4 13.5 5v6L8 13.6 2.5 11V5z" },
  { kind: "path", d: "M2.5 5L8 7.6 13.5 5M8 7.6v6" },
];
export const documentIcon: IconShape[] = [
  { kind: "path", d: "M4 1.8h5.5l3 3v9.4H4z" },
  { kind: "path", d: "M9.5 1.8v3h3M6 8.5h4.5M6 11h4.5" },
];
export const eyeIcon: IconShape[] = [
  { kind: "path", d: "M1.5 8S4 3.6 8 3.6 14.5 8 14.5 8 12 12.4 8 12.4 1.5 8 1.5 8z" },
  { kind: "circle", cx: 8, cy: 8, r: 2.1 },
];
// An arrow up out of a tray: something sent out, such as a CSV file exported.
export const exportIcon: IconShape[] = [{ kind: "path", d: "M8 10V2M4.7 5.3L8 2l3.3 3.3M2.7 11.3v2h10.6v-2" }];
export const filterIcon: IconShape[] = [{ kind: "path", d: "M2 3h12l-4.6 5.4v4.4l-2.8 1.4V8.4L2 3z" }];
// A gear: the settings.
export const gearIcon: IconShape[] = [
  {
    kind: "path",
    d: "M12.8 6.8L14.4 7.2L14.4 8.8L12.8 9.2L12.2 10.5L13.1 12L12 13.1L10.5 12.2L9.2 12.8L8.8 14.4L7.2 14.4L6.8 12.8L5.5 12.2L4 13.1L2.9 12L3.8 10.5L3.2 9.2L1.6 8.8L1.6 7.2L3.2 6.8L3.8 5.5L2.9 4L4 2.9L5.5 3.8L6.8 3.2L7.2 1.6L8.8 1.6L9.2 3.2L10.5 3.8L12 2.9L13.1 4L12.2 5.5z",
  },
  { kind: "circle", cx: 8, cy: 8, r: 2.1 },
];
// Six dots in two columns: the handle a reorderable tab is dragged by.
export const gripIcon: IconShape[] = [6, 10].flatMap((cx) =>
  [4, 8, 12].map((cy) => ({ kind: "circle" as const, cx, cy, r: 0.6 })),
);
export const imageIcon: IconShape[] = [
  { kind: "rect", x: 2, y: 3, width: 12, height: 10, rx: 1.6 },
  { kind: "circle", cx: 5.8, cy: 6.4, r: 1.2 },
  { kind: "path", d: "M2.5 11.6l3.6-3.4 2.6 2.4 2-1.8 2.8 2.6" },
];
// An arrow down into a tray: something brought in, such as a CSV file imported.
export const importIcon: IconShape[] = [{ kind: "path", d: "M8 2v8M4.7 6.7L8 10l3.3-3.3M2.7 11.3v2h10.6v-2" }];
/** The sizes icons are drawn at, in px, by what the icon does; `body` is the size when none is given. */
export const ICON_SIZES = {
  /** A mark inside a small control: a thumbnail's remove ×, a checkbox's check. */
  mark: 10,
  /** A caret, chevron or check beside a control's text: Select, Combobox, Menu, Pagination. */
  caret: 12,
  /** The icon of a compact button, such as Filtros. */
  compact: 13,
  /** A small icon in a line of text: a link button's icon, a tab's drag grip. */
  inline: 14,
  /** An icon beside a label: a tab's icon, a table row's action. */
  label: 15,
  /** An icon beside body text, the size when none is given. */
  body: 16,
  /** An icon that leads its line: a menu item's, the photo viewer's arrows. */
  prominent: 18,
  /** The picture of a list row's empty thumbnail, and the icon of a phone's bottom bar entry or round toolbar button. */
  thumbnail: 20,
  /** The picture of an upload area, and the icon of a row in a phone's sheet of actions. */
  dropZone: 22,
  /** The icon of a round floating button, such as the Inventory's "+" on a phone, and of a phone header's "⋯". */
  fab: 24,
  /** The picture of an empty image frame. */
  frame: 28,
  /** The picture of an empty state. */
  emptyState: 40,
  /** The picture of the photo viewer when an item has no photos. */
  viewer: 56,
} as const;
/** Stroke width on the 16×16 grid. */
export const ICON_STROKE = 1.3;
/** Size of the grid every icon is drawn on. */
export const ICON_VIEWBOX = 16;
// An "i" inside a ring: something to know, such as an info toast.
export const infoIcon: IconShape[] = [
  { kind: "circle", cx: 8, cy: 8, r: 6.2 },
  { kind: "path", d: "M8 7.4v3.6M8 5.1v.1" },
];
// Three lines, each with a dot: lists, such as the item lists Gerenciar listas edits.
export const listIcon: IconShape[] = [{ kind: "path", d: "M6 4h7.3M6 8h7.3M6 12h7.3M2.7 4h.3M2.7 8h.3M2.7 12h.3" }];
export const lockIcon: IconShape[] = [
  { kind: "rect", x: 3, y: 7, width: 10, height: 7, rx: 1.6 },
  { kind: "path", d: "M5.4 7V5.2a2.6 2.6 0 015.2 0V7" },
];
// A mechanic leaning over the open hood of a car, wrench in hand: the illustration of a screen still being built.
export const mechanicIcon: IconShape[] = [
  { kind: "path", d: "M1.9 12.5H.9V10l1.5-2.6h3.4l1.6 2.2h3.2c.5 0 .9.4.9.9v2h-1.2M4.3 12.5h3.6" },
  { kind: "path", d: "M7.4 9.6L9 6.2" },
  { kind: "circle", cx: 3.1, cy: 12.5, r: 1.2 },
  { kind: "circle", cx: 9.1, cy: 12.5, r: 1.2 },
  { kind: "circle", cx: 12.4, cy: 3.6, r: 1.1 },
  { kind: "path", d: "M13 4.8c.6 1 1.3 2.2 1.6 3.5M14.6 8.3l-.9 4.5M14.6 8.3l.9 4.5M13.4 6l-1.6 1.6-1 1.6M10.4 8.6l.8.5" },
];
export const minusIcon: IconShape[] = [{ kind: "path", d: "M3.5 8h9" }];
// Three dots, one over the other: more actions, such as the Inventory's "⋯" on a phone.
export const moreIcon: IconShape[] = [3.5, 8, 12.5].map((cy) => ({ kind: "circle" as const, cx: 8, cy, r: 0.7 }));
export const pencilIcon: IconShape[] = [{ kind: "path", d: "M10.6 2.8l2.6 2.6-7.7 7.7-3.2.6.6-3.2 7.7-7.7z" }];
// A triangle pointing right inside a ring: something that starts, such as a guided tour.
export const playIcon: IconShape[] = [
  { kind: "circle", cx: 8, cy: 8, r: 6.2 },
  { kind: "path", d: "M6.7 5.5l3.9 2.5-3.9 2.5z" },
];
export const plusIcon: IconShape[] = [{ kind: "path", d: "M8 3.5v9M3.5 8h9" }];
// A printer, its paper going in and coming out: the sections' cards.
export const printerIcon: IconShape[] = [
  { kind: "path", d: "M4.7 5.8V2.2h6.6v3.6M4.7 11.2H2.3V5.8h11.4v5.4h-2.4" },
  { kind: "rect", x: 4.7, y: 9.2, width: 6.6, height: 4.6 },
];
// A QR code: three corner squares, each with its dot, and a few squares in the fourth corner, such as the phone's
// Conectar a outro servidor, which reads the computer's code.
export const qrIcon: IconShape[] = [
  { kind: "rect", x: 2.2, y: 2.2, width: 4.4, height: 4.4, rx: 0.8 },
  { kind: "rect", x: 9.4, y: 2.2, width: 4.4, height: 4.4, rx: 0.8 },
  { kind: "rect", x: 2.2, y: 9.4, width: 4.4, height: 4.4, rx: 0.8 },
  { kind: "path", d: "M4.4 4.3v.2M11.6 4.3v.2M4.4 11.5v.2M9.6 9.6h1.6v1.6M13.8 9.6v.1M9.6 13.8h.1M12.4 12.4h1.4v1.4" },
];
export const searchIcon: IconShape[] = [
  { kind: "circle", cx: 7, cy: 7, r: 4.6 },
  { kind: "path", d: "M10.4 10.4L14 14" },
];
// An arrow up beside an arrow down: the order of a list, such as the Inventory's Ordenar on a phone.
export const sortIcon: IconShape[] = [{ kind: "path", d: "M4.7 13.3V2.7M2 5.3l2.7-2.6 2.6 2.6M11.3 2.7v10.6M8.7 10.7l2.6 2.6 2.7-2.6" }];
export const trashIcon: IconShape[] = [{ kind: "path", d: "M2.8 4.4h10.4M6.4 4.4V2.9h3.2v1.5M4.2 4.4l.7 8.7h6.2l.7-8.7" }];
export const userIcon: IconShape[] = [
  { kind: "circle", cx: 8, cy: 5.2, r: 2.8 },
  { kind: "path", d: "M2.6 14c.5-3 2.7-4.5 5.4-4.5S12.9 11 13.4 14" },
];
/** Every icon by name, for catalogs such as Storybook and tests; app code imports single icons. */
export const ICONS = {
  alert: alertIcon,
  back: backIcon,
  bell: bellIcon,
  camera: cameraIcon,
  check: checkIcon,
  checkRing: checkRingIcon,
  chevron: chevronIcon,
  close: closeIcon,
  closeRing: closeRingIcon,
  cone: coneIcon,
  copy: copyIcon,
  cube: cubeIcon,
  document: documentIcon,
  eye: eyeIcon,
  export: exportIcon,
  filter: filterIcon,
  gear: gearIcon,
  grip: gripIcon,
  image: imageIcon,
  import: importIcon,
  info: infoIcon,
  list: listIcon,
  lock: lockIcon,
  mechanic: mechanicIcon,
  minus: minusIcon,
  more: moreIcon,
  pencil: pencilIcon,
  play: playIcon,
  plus: plusIcon,
  printer: printerIcon,
  qr: qrIcon,
  search: searchIcon,
  sort: sortIcon,
  trash: trashIcon,
  user: userIcon,
};

export type IconShape =
  | { kind: "path"; d: string }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number };
export type IconName = keyof typeof ICONS;
