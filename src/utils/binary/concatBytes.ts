export const concatBytes = (chunks: readonly Uint8Array[]): Uint8Array => {
  let total = 0;

  for (const chunk of chunks) {
    total += chunk.length;
  }

  const result = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
};
