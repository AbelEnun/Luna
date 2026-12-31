/**
 * Converts and compresses an image File to a lightweight base64/dataURL string.
 * Preserves transparent backgrounds when `preserveTransparency` is true for PNG/WebP/SVG files,
 * allowing logos and photos to be saved in Firestore without paid Cloud Storage.
 */
export async function fileToDataUrl(
  file,
  maxWidth = 900,
  maxHeight = 900,
  quality = 0.8,
  preserveTransparency = false
) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (readerEvent) => {
      const rawUrl = readerEvent.target.result;
      if (preserveTransparency && file.type === "image/svg+xml" && typeof rawUrl === "string" && rawUrl.length < 180000) {
        resolve(rawUrl);
        return;
      }

      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const keepAlpha =
          preserveTransparency && (file.type === "image/png" || file.type === "image/webp");
        const mimeType = keepAlpha ? "image/png" : "image/jpeg";
        const dataUrl = keepAlpha ? canvas.toDataURL(mimeType) : canvas.toDataURL(mimeType, quality);
        resolve(dataUrl);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Shrinks a photo before upload so shoppers on slow connections are not sent the camera original.
 * Falls back to the original file if the browser cannot read it.
 */
export async function shrinkPhoto(file, maxSide = 1400, quality = 0.8) {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; // JPEG has no transparency
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}
