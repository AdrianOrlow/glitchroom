import type { IconDefinition, IconName } from "./Icon.types";

export const ICON_TEST_ID = "icon";

export const ICONS: Record<IconName, IconDefinition> = {
  "arrow-down": { paths: ["M12 5v14", "m19 12-7 7-7-7"] },
  "arrow-up": { paths: ["M12 19V5", "m5 12 7-7 7 7"] },
  check: { paths: ["m5 13 4 4 10-10"] },
  "chevron-down": { paths: ["m6 9 6 6 6-6"] },
  close: { paths: ["M18 6 6 18", "m6 6 12 12"] },
  dice: {
    paths: [
      "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z",
      "M8.5 8.5h.01",
      "M12 12h.01",
      "M15.5 15.5h.01",
    ],
    strokeWidth: 2.25,
  },
  download: {
    paths: [
      "M12 3v11",
      "m7 9 5 5 5-5",
      "M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3",
    ],
  },
  duplicate: {
    paths: [
      "M9 9a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z",
      "M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1",
    ],
  },
  grip: {
    paths: [
      "M9 6h.01",
      "M9 12h.01",
      "M9 18h.01",
      "M15 6h.01",
      "M15 12h.01",
      "M15 18h.01",
    ],
    strokeWidth: 2.5,
  },
  hidden: {
    paths: [
      "M10.7 6.2A10.6 10.6 0 0 1 12 6c5.5 0 9.4 4.6 10 6a15.3 15.3 0 0 1-3.1 3.8",
      "M6.6 6.9A15.4 15.4 0 0 0 2 12c.6 1.4 4.5 6 10 6a10 10 0 0 0 3.4-.6",
      "M9.9 9.9a3 3 0 0 0 4.2 4.2",
      "m3 3 18 18",
    ],
  },
  marquee: {
    paths: [
      "M4 8V6a2 2 0 0 1 2-2h2",
      "M16 4h2a2 2 0 0 1 2 2v2",
      "M20 16v2a2 2 0 0 1-2 2h-2",
      "M8 20H6a2 2 0 0 1-2-2v-2",
      "M11 4h2",
      "M11 20h2",
      "M4 11v2",
      "M20 11v2",
    ],
  },
  plus: { paths: ["M12 5v14", "M5 12h14"] },
  restore: { paths: ["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"] },
  shield: {
    paths: ["M12 3.5 5 6v5.5c0 4.2 2.9 7.5 7 9 4.1-1.5 7-4.8 7-9V6z"],
  },
  shuffle: {
    paths: [
      "M3 18h1.6c1.3 0 2.5-.6 3.3-1.7l6-8.6c.8-1.1 2-1.7 3.3-1.7H21",
      "m17 3 4 4-4 4",
      "M3 6h1.6c1.3 0 2.5.6 3.3 1.7l.6.8",
      "M21 18h-2.8c-1.3 0-2.5-.6-3.3-1.7l-.6-.8",
      "m17 14 4 4-4 4",
    ],
  },
  sliders: {
    paths: [
      "M4 6h5",
      "M13 6h7",
      "M11 4v4",
      "M4 12h9",
      "M17 12h3",
      "M15 10v4",
      "M4 18h3",
      "M11 18h9",
      "M9 16v4",
    ],
  },
  trash: {
    paths: [
      "M4 7h16",
      "M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2",
      "M18 7v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7",
      "M10 11v6",
      "M14 11v6",
    ],
  },
  upload: {
    paths: [
      "M12 14V3",
      "m7 8 5-5 5 5",
      "M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3",
    ],
  },
  visible: {
    paths: [
      "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6",
      "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
    ],
  },
};
