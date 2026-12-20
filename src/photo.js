// Load an actual image element first. It handles camera orientation and works
// on browsers that do not offer createImageBitmap on the main thread.
async function decode(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = url;
    });
    return img;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function openPhoto(file) {
  try {
    return await decode(file);
  } catch {
    const brand = await file.slice(8, 12).text();
    const heif =
      /^(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand) ||
      /hei[cf]/i.test(file.type);
    if (heif && location.protocol !== "file:") {
      try {
        const path = "./heic.js";
        const { heicTo } = await import(path);
        return await decode(
          await heicTo({ blob: file, type: "image/jpeg", quality: 0.96 }),
        );
      } catch {
        throw Error(
          "This HEIC photo couldn’t be opened. Try sharing it as a JPEG or taking a screenshot.",
        );
      }
    }
    throw Error(
      "This image couldn’t be opened. Try a JPEG, PNG or a screenshot of the page.",
    );
  }
}
export async function photoCanvas(file, maxEdge = 2400) {
  if (!file.size)
    throw Error(
      "That photo was empty. Take another photo or choose one from your library.",
    );
  const image = await openPhoto(file);
  try {
    const scale = Math.min(
      1,
      maxEdge / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const g = canvas.getContext("2d", { willReadFrequently: true });
    if (!g)
      throw Error(
        "There’s too little memory for this photo. Try a smaller image.",
      );
    g.fillStyle = "white";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(image.src);
    image.removeAttribute("src");
  }
}
export function png(canvas) {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(Error("This photo is too large. Try a smaller image.")),
      "image/png",
    ),
  );
}
