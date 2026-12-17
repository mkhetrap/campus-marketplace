// Photos are resized in the browser and stored inside Firestore documents
// (Firebase Storage needs a billing account). A Firestore document can hold
// about 1 MB, so photos are kept small.

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

function draw(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

// Returns { full, thumb } data URLs.
export async function preparePhoto(file) {
  if (!file.type.startsWith("image/")) {
    const err = new Error("not-image");
    err.userMessage = `"${file.name}" isn't a photo. Use a JPG, PNG or HEIC image.`;
    throw err;
  }
  let img;
  try {
    img = await loadImage(file);
  } catch {
    const err = new Error("unreadable");
    err.userMessage = `We couldn't open "${file.name}". Try a JPG or PNG.`;
    throw err;
  }
  return { full: draw(img, 900, 0.7), thumb: draw(img, 360, 0.62) };
}

export const PHOTO_BUDGET = 900_000; // characters, leaves room for the rest of the document

export function photosSize(photos) {
  return photos.reduce((sum, p) => sum + p.full.length, 0);
}

// Rebuild a small cover thumbnail from a stored full-size photo (used when reopening a draft).
export async function thumbFromDataUrl(dataUrl) {
  const img = await new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = dataUrl;
  });
  return draw(img, 360, 0.62);
}
