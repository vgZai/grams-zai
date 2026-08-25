function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that photo."));
    img.src = src;
  });
}

function encodeJpeg(
  img: HTMLImageElement,
  maxEdge: number,
  quality: number,
): string {
  let { width, height } = img;
  const longest = Math.max(width, height);
  if (longest > maxEdge) {
    const scale = maxEdge / longest;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process that photo.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

export async function compressPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    return encodeJpeg(await loadImage(url), 768, 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function makeThumbnail(dataUrl: string): Promise<string> {
  return encodeJpeg(await loadImage(dataUrl), 180, 0.62);
}
