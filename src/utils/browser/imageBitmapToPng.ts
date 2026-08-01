export const imageBitmapToPng = (bitmap: ImageBitmap): Promise<Uint8Array> => {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const context = canvas.getContext("2d");

  if (context === null) {
    return Promise.reject(new Error("Could not obtain a 2d export context."));
  }

  context.drawImage(bitmap, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error("The browser could not encode the safe PNG."));
        return;
      }

      void blob
        .arrayBuffer()
        .then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, "image/png");
  });
};
