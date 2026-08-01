export const SOFTWARE_CREDIT = "glitchroom <glitchroom.orlow.me>";

const SOFTWARE_SEPARATOR = "; ";

export const appendSoftwareCredit = (previous?: string): string => {
  const existing = previous?.trim() ?? "";

  if (existing === "") {
    return SOFTWARE_CREDIT;
  }

  return existing.includes(SOFTWARE_CREDIT)
    ? existing
    : `${existing}${SOFTWARE_SEPARATOR}${SOFTWARE_CREDIT}`;
};
