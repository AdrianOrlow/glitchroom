const FALLBACK_ID = "preset";

const NON_DECOMPOSING: Record<string, string> = {
  ł: "l",
  ø: "o",
  đ: "d",
  ð: "d",
  þ: "th",
  ħ: "h",
  ß: "ss",
  æ: "ae",
  œ: "oe",
};

export const toPresetId = (seed: string): string => {
  const transliterated = [...seed.toLowerCase()]
    .map((character) => NON_DECOMPOSING[character] ?? character)
    .join("");

  const slug = transliterated
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug === "" ? FALLBACK_ID : slug;
};
