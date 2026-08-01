const REVOKE_DELAY_MS = 30_000;

export const downloadBytes = (
  content: Uint8Array | string,
  fileName: string,
  type: string,
): void => {
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";

  document.body.append(anchor);
  anchor.click();
  anchor.remove();

  globalThis.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
};

export const withFileNameSuffix = (
  fileName: string,
  suffix: string,
): string => {
  const dot = fileName.lastIndexOf(".");

  return dot <= 0
    ? `${fileName}${suffix}`
    : `${fileName.slice(0, dot)}${suffix}${fileName.slice(dot)}`;
};
