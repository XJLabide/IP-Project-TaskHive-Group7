const maxSourceImageBytes = 8 * 1024 * 1024;
const maxFunctionImageBytes = 4 * 1024 * 1024;
const maxDimension = 3000;
const minDimension = 1800;
const jpegQualities = [0.9, 0.84, 0.78, 0.72, 0.66, 0.6];

export async function prepareIdImageForUpload(file: File): Promise<File> {
  if (file.size > maxSourceImageBytes) {
    throw new Error("ID image must be 8 MB or smaller.");
  }
  if (file.size <= maxFunctionImageBytes) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not prepare this image. Choose a JPG, PNG, or WebP under 8 MB.");
  }

  try {
    const originalMaxDimension = Math.max(bitmap.width, bitmap.height);
    let targetMaxDimension = Math.min(maxDimension, originalMaxDimension);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("This browser could not prepare the ID image. Try a smaller JPG.");

    while (true) {
      const scale = targetMaxDimension / originalMaxDimension;
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of jpegQualities) {
        const blob = await canvasToJpeg(canvas, quality);
        if (blob.size <= maxFunctionImageBytes) {
          const baseName = file.name.replace(/\.[^.]+$/, "") || "id-verification";
          return new File([blob], `${baseName}.jpg`, {
            type: "image/jpeg",
            lastModified: file.lastModified,
          });
        }
      }

      if (targetMaxDimension <= minDimension) break;
      targetMaxDimension = Math.max(minDimension, Math.floor(targetMaxDimension * 0.85));
    }

    throw new Error("This image could not be optimized to fit the production upload limit. Choose a smaller JPG, PNG, or WebP.");
  } finally {
    bitmap.close();
  }
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not prepare this image for upload."));
    }, "image/jpeg", quality);
  });
}
