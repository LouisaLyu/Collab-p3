const urls = new WeakMap();

export function photoURL(photo, original = false) {
  if (photo.asset) return photo.asset;
  const blob = original ? photo.blob : photo.thumbnail || photo.blob;
  if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob));
  return urls.get(blob);
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("This photo format could not be opened by your browser."));
    image.src = src;
  });
}

export const canvasBlob = (canvas, quality) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("The image could not be saved.")), "image/jpeg", quality);
});

function readTiff(view, start) {
  const little = view.getUint16(start) === 0x4949;
  if (!little && view.getUint16(start) !== 0x4d4d) return null;
  const short = (offset) => view.getUint16(offset, little);
  const long = (offset) => view.getUint32(offset, little);
  if (short(start + 2) !== 42) return null;
  const first = start + long(start + 4);
  const entries = (offset) => {
    const tags = new Map();
    const count = short(offset);
    for (let i = 0; i < count; i++) {
      const entry = offset + 2 + i * 12;
      tags.set(short(entry), entry);
    }
    return tags;
  };
  const directory = entries(first);
  const pointer = directory.get(0x8769);
  if (pointer === undefined) return null;
  const exif = entries(start + long(pointer + 8));
  const ascii = (tag) => {
    const offset = exif.get(tag);
    if (offset === undefined || short(offset + 2) !== 2) return "";
    const length = long(offset + 4);
    if (length < 1 || length > 64) return "";
    const data = length <= 4 ? offset + 8 : start + long(offset + 8);
    return new TextDecoder().decode(new Uint8Array(view.buffer, data, length)).replace(/\0/g, "").trim();
  };
  const stamp = ascii(0x9003).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2}:\d{2})$/);
  if (!stamp) return null;
  const tz = ascii(0x9011);
  const zone = /^[+-]\d\d:\d\d$/.test(tz) ? tz : "";
  const value = `${stamp[1]}-${stamp[2]}-${stamp[3]}T${stamp[4]}${zone}`;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

export async function originalCaptureTime(blob) {
  const view = new DataView(await blob.arrayBuffer());
  const size = view.byteLength;
  const signature = (offset, label) => offset >= 0 && offset + label.length <= size && [...label].every((char, i) => view.getUint8(offset + i) === char.charCodeAt(0));
  try {
    if (view.getUint16(0) === 0xffd8) {
      for (let i = 2; i + 4 <= size && view.getUint8(i) === 0xff;) {
        const marker = view.getUint8(i + 1);
        if (marker === 0xff) { i++; continue; }
        if (marker === 0xda || marker === 0xd9) break;
        const length = view.getUint16(i + 2);
        if (length < 2) break;
        if (marker === 0xe1 && signature(i + 4, "Exif\0\0")) return readTiff(view, i + 10);
        i += length + 2;
      }
    } else if (signature(1, "PNG\r\n\x1a\n")) {
      for (let i = 8; i + 12 <= size; i += 12 + view.getUint32(i)) {
        if (signature(i + 4, "eXIf")) return readTiff(view, i + 8);
      }
    } else if (signature(0, "RIFF") && signature(8, "WEBP")) {
      for (let i = 12; i + 8 <= size;) {
        const length = view.getUint32(i + 4, true);
        if (signature(i, "EXIF")) return readTiff(view, i + (signature(i + 8, "Exif\0\0") ? 14 : 8));
        i += 8 + length + (length % 2);
      }
    } else if (signature(0, "II") || signature(0, "MM")) {
      return readTiff(view, 0);
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  return null;
}

export async function preparePhoto(blob, part, cameraTime = null, pair = "") {
  const imported = cameraTime ? null : new Date().toISOString();
  const source = URL.createObjectURL(blob);
  try {
    const [image, captured] = await Promise.all([loadImage(source), cameraTime || originalCaptureTime(blob)]);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 480 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(scale * image.naturalWidth));
    canvas.height = Math.max(1, Math.round(scale * image.naturalHeight));
    const context = canvas.getContext("2d");
    context.fillStyle = "#f7f6f1";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { id: crypto.randomUUID(), blob, thumbnail: await canvasBlob(canvas, 0.84), part, pair, captured, imported };
  } finally {
    URL.revokeObjectURL(source);
  }
}

export function photoTimes(photo) {
  const rows = [];
  if (photo.captured) {
    const noZone = photo.captured.length === 19;
    rows.push(`Captured ${photo.captured.replace("T", " ").replace(/\.\d+(?=Z$)/, "").replace(/Z$/, " UTC")}${noZone ? " (timezone unknown)" : ""}`);
  } else {
    rows.push("Original capture time unavailable");
  }
  if (photo.imported) rows.push(`Imported ${photo.imported.replace("T", " ").replace(/\.\d+Z$/, " UTC")}`);
  return rows;
}
