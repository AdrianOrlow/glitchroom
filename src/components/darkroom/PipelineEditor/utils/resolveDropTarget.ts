export const resolveDropTarget = (
  fromIndex: number,
  dropGap: number,
): number | undefined => {
  const target = dropGap > fromIndex ? dropGap - 1 : dropGap;

  return target === fromIndex ? undefined : target;
};
