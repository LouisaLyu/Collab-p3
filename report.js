import { airlineName, airportName } from "./data.js";
import { canvasBlob, loadImage, photoTimes, photoURL } from "./photos.js";

export function tripDetails(bag) {
  return [
    ["Airline", airlineName(bag.airline)], ["Trip date", bag.date],
    ["Arrival airport", bag.airport && `${bag.airport} · ${airportName(bag.airport)}`],
    ["Flight", bag.flight], ["Baggage tag", bag.tag], ["Weight", bag.weight && `${bag.weight} kg`],
  ].filter(([, value]) => value);
}

export function selectedEvidence(bag, ids) {
  const picked = (photo) => ids.includes(photo.id);
  const groups = bag.before.map((before) => [before, bag.after.find((photo) => photo.pair === before.id)]);
  groups.push(...bag.after.filter((photo) => !bag.before.some((before) => before.id === photo.pair)).map((photo) => [null, photo]));
  return groups.map((pair) => pair.map((photo) => photo && picked(photo) ? photo : null)).filter((pair) => pair.some(Boolean));
}

// A simple image-based PDF keeps the browser's Unicode rendering and needs no server.
function encodePDF(pages) {
  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let length = 0;
  function append(value) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    chunks.push(bytes);
    length += bytes.length;
  }
  function object(id, description, stream) {
    offsets[id] = length;
    append(`${id} 0 obj\n${description}\n`);
    if (stream) {
      append("stream\n");
      append(stream);
      append("\nendstream\n");
    }
    append("endobj\n");
  }
  append("%PDF-1.4\n%âãÏÓ\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${3 + index * 3} 0 R`).join(" ")}] >>`);
  pages.forEach((image, index) => {
    const page = 3 + index * 3;
    const commands = encoder.encode("q 612 0 0 792 0 0 cm /PageImage Do Q");
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /PageImage ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>`);
    object(page + 1, `<< /Length ${commands.length} >>`, commands);
    object(page + 2, `<< /Type /XObject /Subtype /Image /Width 1224 /Height 1584 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image);
  });
  const xref = length;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  offsets.slice(1).forEach((offset) => append(`${String(offset).padStart(10, "0")} 00000 n \n`));
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}

export async function buildPDF(bag, report) {
  const pages = [];
  const canvas = document.createElement("canvas");
  canvas.width = 1224;
  canvas.height = 1584;
  const ctx = canvas.getContext("2d");
  const green = "#3d5035";
  const ink = "#22251f";
  let y = 0;
  function text(value, x, top, size = 28, bold = false, color = ink) {
    ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textBaseline = "top";
    ctx.fillText(value, x, top);
  }
  function start(label) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#eef1e5";
    ctx.fillRect(0, 0, canvas.width, 160);
    text("Bagtrace", 84, 56, 40, true, green);
    text(label, 84, 109, 22, false, green);
    y = 204;
  }
  async function finish() {
    ctx.fillStyle = "#d9dfd2";
    ctx.fillRect(84, 1490, 1056, 2);
    text(`Bagtrace  ·  ${bag.sample ? "Sample record  ·  " : ""}Page ${pages.length + 1}`, 84, 1516, 20, false, green);
    pages.push(new Uint8Array(await (await canvasBlob(canvas, 0.88)).arrayBuffer()));
  }
  async function paragraph(value, size = 28, bold = false) {
    for (const line of value.split("\n")) {
      ctx.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
      let row = "";
      for (const char of line) {
        if (ctx.measureText(row + char).width > 1056) {
          if (y > 1410) { await finish(); start("Baggage damage report · continued"); }
          text(row.trimEnd(), 84, y, size, bold);
          y += size + 12;
          row = "";
        }
        row += char;
      }
      if (y > 1410) { await finish(); start("Baggage damage report · continued"); }
      text(row, 84, y, size, bold);
      y += size + 12;
    }
  }

  start("Baggage damage report");
  await paragraph(bag.name, 50, true);
  await paragraph(`Prepared ${report.created.slice(0, 10)}`, 24);
  y += 30;
  for (const [label, value] of tripDetails(bag)) await paragraph(`${label}   ${value}`);
  y += 36;
  await paragraph("Damage description", 32, true);
  await paragraph(report.description);
  if (bag.notes) {
    y += 32;
    await paragraph("Bag notes", 32, true);
    await paragraph(bag.notes);
  }
  await finish();

  const evidence = selectedEvidence(bag, report.ids);
  for (let i = 0; i < evidence.length; i++) {
    if (i % 2 === 0) start("Photo evidence");
    const pair = evidence[i];
    const row = i % 2;
    text(pair.find(Boolean).part, 84, 200 + row * 615, 32, true);
    for (const [side, photo] of pair.entries()) {
      if (!photo) continue;
      const x = 84 + side * 540;
      const top = 258 + row * 615;
      text(side ? "After pickup" : "Before check-in", x, top, 24, true, green);
      const image = await loadImage(photoURL(photo, true));
      const scale = Math.min(516 / image.naturalWidth, 420 / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.fillStyle = "#f3f4ee";
      ctx.fillRect(x, top + 44, 516, 420);
      ctx.drawImage(image, x + (516 - width) / 2, top + 44 + (420 - height) / 2, width, height);
      photoTimes(photo).forEach((time, index) => text(time, x, top + 480 + index * 27, 18));
    }
    if (row || i === evidence.length - 1) await finish();
  }
  return encodePDF(pages);
}
