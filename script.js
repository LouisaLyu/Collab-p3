import { airlineName, airportName, airports, carriers, parts, publishedSource, samples } from "./data.js";
import { readAll, save } from "./storage.js";
import { canvasBlob, photoTimes, photoURL, preparePhoto } from "./photos.js";
import { buildPDF, selectedEvidence, tripDetails } from "./report.js";

const app = document.querySelector("#app");
const tabs = document.querySelector("#tabs");
const dialog = document.querySelector("#overlay");
const toast = document.querySelector("#toast");
const bags = new Map(samples.map((bag) => [bag.id, bag]));
const ratings = new Map();
const filters = { bag: "", carrier: "", airline: "" };
const statuses = { draft: "Draft", documented: "Before saved", pickup: "Pickup added", good: "Good condition", damage: "Damage report" };
let session;
let camera;
let photoBusy = false;
let toastTimer;
let exportFile;

const paths = {
  bag: '<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M9 10v7m6-7v7M8 21v1m8-1v1"/>',
  plane: '<path d="m2 16 7-5V5a3 3 0 0 1 6 0v6l7 5v2l-7-2v3l2 2v1l-5-1-5 1v-1l2-2v-3l-7 2z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 4v2"/>',
  camera: '<path d="M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  filter: '<path d="M4 7h16M4 17h16M9 4v6m6 4v6"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  back: '<path d="m11 5-7 7 7 7m-7-7h16"/>',
  compare: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M6 13l3-3m6 4 3-3"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  report: '<path d="M6 3h8l4 4v14H6zm8 0v5h4M9 12h6m-6 4h6"/>',
  help: '<path d="M3 14v-2a9 9 0 0 1 18 0v2m-16 5H4a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v7Zm14 0h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2h-3v7Zm0 0v1a2 2 0 0 1-2 2h-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  external: '<path d="M13 4h7v7m0-7-9 9m7 0v7H4V6h7"/>',
  star: '<path d="m12 3 2.8 5.6 6.2.9-4.5 4.4 1.1 6.1-5.6-2.9L6.4 20l1.1-6.1L3 9.5l6.2-.9z"/>',
  flag: '<path d="M5 22V3m0 2c6-5 8 4 14 0v11c-6 4-8-5-14 0"/>',
};

const icon = (name, classes = "") => `<svg class="icon ${classes}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
const esc = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const matches = (value, query) => value.toLowerCase().includes(query.trim().toLowerCase());
const button = (label, action, glyph = "", style = "secondary", attrs = "") => `<button type="button" class="btn ${style}" data-action="${action}" ${attrs}>${glyph ? icon(glyph) : ""}${label}</button>`;
const link = (label, href, glyph, style = "secondary") => `<a class="btn ${style}" href="${href}">${icon(glyph)}${label}</a>`;
const back = (label, href) => `<a class="back" href="${href}">${icon("back")}${label}</a>`;
const external = (label, href, style = "secondary") => `<a class="btn ${style}" target="_blank" rel="noopener noreferrer" href="${href}">${label}${icon("external")}</a>`;
const status = (bag) => `<span class="status ${bag.status}"><span></span>${statuses[bag.status]}</span>`;
const option = (value, label, selected) => `<option value="${esc(value)}" ${value === selected ? "selected" : ""}>${esc(label)}</option>`;
const airlineOptions = (code, blank = "Select an airline") => option("", blank, code) + carriers.map((carrier) => option(carrier.code, `${carrier.name} (${carrier.code})`, code)).join("");
const airportOptions = (code, blank = "Select an airport") => option("", blank, code) + airports.map((airport) => option(airport.code, `${airport.code} · ${airport.name}`, code)).join("") + (code && !airports.some((airport) => airport.code === code) ? option(code, code, code) : "");
const dateLabel = (date) => date ? new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)) : "Date not set";
const today = () => new Intl.DateTimeFormat("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const search = (id, value, placeholder, label = placeholder) => `<label class="search">${icon("search")}<input id="${id}" type="search" aria-label="${label}" placeholder="${placeholder}" value="${esc(value)}" autocomplete="off"></label>`;
const tag = (label) => `<span class="eyebrow">${label}</span>`;

function notify(message) {
  toast.textContent = message;
  toast.classList.add("shown");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("shown"), 4200);
}

function route() {
  const [path, query = ""] = (location.hash.slice(1) || "bags").split("?");
  const [view, id] = path.split("/");
  return { view, id, params: new URLSearchParams(query) };
}

function navigate(href) {
  if (location.hash === href) render();
  else location.hash = href;
}

function filteredBags() {
  const visible = [...bags.values()].filter((bag) => (!filters.carrier || filters.carrier === bag.airline) && [bag.name, airlineName(bag.airline), bag.airline].some((value) => matches(value, filters.bag)));
  return visible.sort((a, b) => Number(!!a.sample) - Number(!!b.sample) || (b.updated || b.date || "").localeCompare(a.updated || a.date || ""));
}

function bagRows() {
  const visible = filteredBags();
  document.querySelector("#bag-count").textContent = `${visible.length} ${visible.length === 1 ? "record" : "records"}`;
  document.querySelector("#bag-rows").innerHTML = visible.length ? visible.map((bag) => `<a class="bag-row" href="#${bag.status === "draft" ? "document" : "bag"}/${bag.id}">
    <div class="thumbnail">${bag.before[0] ? `<img src="${photoURL(bag.before[0])}" alt="">` : icon("bag")}</div>
    <div class="row-copy"><h3>${esc(bag.name || "Untitled bag")}</h3><p>${esc(airlineName(bag.airline))}<span aria-hidden="true"> · </span>${dateLabel(bag.date)}</p>${bag.sample ? '<span class="sample-label">Sample record</span>' : ""}</div>
    ${status(bag)}${icon("right", "row-arrow")}</a>`).join("") : `<div class="empty">${icon("bag")}<h3>No matching bags</h3><p>Try another name or airline.</p></div>`;
}

function home() {
  app.innerHTML = `<div class="page-intro"><h1>My Bags</h1><p>A photo record for every checked bag.</p></div>
    <section class="hero" aria-labelledby="hero-title"><img class="hero-image" src="assets/luggage.jpg" alt=""><div class="hero-copy">
      <div class="hero-icon">${icon("camera")}</div><h2 id="hero-title">Before you<br>check it in.</h2>
      <p>Capture your bag’s condition before it leaves your hands.</p>${link("Document a bag", "#document", "camera", "primary")}</div>
    </section>
    <section class="history" aria-labelledby="history-title"><div class="section-heading"><h2 id="history-title">Bag history</h2><span id="bag-count" class="count"></span></div>
    <div class="filters">${search("bag-search", filters.bag, "Search bags or airlines", "Search by bag or airline")}<label class="filter-select">${icon("filter")}<select id="bag-filter" aria-label="Filter by airline">${option("", "All airlines", filters.carrier)}${carriers.map((carrier) => option(carrier.code, carrier.name, filters.carrier)).join("")}</select>${icon("down")}</label></div>
    <div class="bag-rows" id="bag-rows"></div></section>`;
  bagRows();
}

function field(label, name, value, type = "text", attrs = "") {
  return `<label class="field">${label}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
}

function documentBag(bag) {
  if (!bag) bag = { id: crypto.randomUUID(), name: "", airline: "", date: today(), airport: "", flight: "", notes: "", before: [], after: [], status: "draft" };
  session = { bag, photos: [...bag.before], side: "before" };
  app.innerHTML = `${back("My Bags", "#bags")}<div class="page-intro"><h1>${bag.status === "draft" && bags.has(bag.id) ? "Continue draft" : bag.status !== "draft" ? "Edit bag details" : "Document a bag"}</h1><p>Save one record for each bag you check in.</p></div>
    <form id="bag-form" class="stack" data-form="bag">
      <section class="panel stack"><h2>Trip details</h2>
        ${field("Bag name", "name", bag.name, "text", 'placeholder="e.g. Olive hard shell" maxlength="80" required')}
        <div class="form-grid"><label class="field">Airline<select name="airline" required>${airlineOptions(bag.airline)}</select></label>${field("Trip date", "date", bag.date, "date", "required")}</div>
        <label class="field">Arrival airport <small>Optional</small><select id="trip-airport" name="airport">${airportOptions(bag.airport, "No airport selected")}${option("custom", "Other airport…", bag.airport && !airports.some((airport) => airport.code === bag.airport) ? null : bag.airport)}</select></label>
        <div id="airport-custom" hidden>${field("Airport code", "customAirport", "", "text", 'maxlength="3" pattern="[A-Za-z]{3}" placeholder="e.g. CDG"')}</div>
        ${button("Use my location", "locate", "pin", "subtle")}<p class="muted small" id="location-result" role="status" hidden></p>
        <div class="form-grid">${field("Flight number <small>Optional</small>", "flight", bag.flight, "text", 'maxlength="20" placeholder="e.g. AC 104"')}${field("Baggage tag <small>Optional</small>", "tag", bag.tag, "text", 'maxlength="32" placeholder="Printed on your bag receipt"')}</div>
        ${field("Weight in kg <small>Optional</small>", "weight", bag.weight, "number", 'step="0.1" min="0" max="999" placeholder="e.g. 21.5"')}
        <label class="field">Notes <small>Optional</small><textarea name="notes" rows="3" maxlength="2000" placeholder="Describe existing marks or anything to remember.">${esc(bag.notes)}</textarea></label>
      </section>
      ${capturePanel("Before check-in", "Photograph any parts you may want to compare later.")}
      <div class="actions"><button type="submit" class="btn primary">${icon("check")}${bag.status === "draft" ? "Save bag record" : "Save changes"}</button>${bag.status === "draft" ? button("Save draft", "draft") : ""}</div>
    </form>`;
  captureRows();
}

function capturePanel(title, description) {
  const bag = session.bag;
  const beforeOptions = session.side === "after" && bag.before.length ? `<label class="field">Pair with a before photo<select id="photo-pair">${option("", "No pairing", "")}${bag.before.filter((before) => !bag.after.some((after) => after.pair === before.id)).map((photo, i) => option(photo.id, `${photo.part} · Photo ${bag.before.indexOf(photo) + 1}`, i === 0 ? photo.id : "")).join("")}</select></label><div id="pair-preview"></div>` : "";
  return `<section class="panel stack"><div><h2>${title}</h2><p class="muted">${description}</p></div>${beforeOptions}
    <label class="field">Photo angle <small>Optional</small><select id="photo-part">${option("", "Choose a part", "")}${parts.map((part) => option(part, part, "")).join("")}</select></label>
    <div class="actions">${button("Take photo", "camera", "camera")}${button("Choose from library", "library", "image")}</div>
    <input type="file" accept="image/*" id="photo-library" hidden>
    <p class="inline-status" id="photo-message" role="status" hidden></p><div class="photo-grid" id="capture-rows"></div>
  </section>`;
}

function photoCard(photo, options = {}) {
  if (!photo) return '<div class="missing-photo">No paired photo yet</div>';
  return `<div class="photo-card"><button type="button" class="photo-open" data-action="enlarge" data-photo="${photo.id}" aria-label="Enlarge ${esc(photo.part)} photo"><img src="${photoURL(photo)}" alt="${esc(photo.part)} of bag"></button><div class="photo-caption"><strong>${esc(photo.part)}</strong>${options.times ? photoTimes(photo).map((stamp) => `<span>${esc(stamp)}</span>`).join("") : ""}${options.remove ? button("Remove", "remove-photo", "", "subtle", `data-photo="${photo.id}"`) : ""}</div></div>`;
}

function captureRows() {
  document.querySelector("#capture-rows").innerHTML = session.photos.map((photo) => photoCard(photo, { times: true, remove: session.side === "after" || !session.bag.after.some((after) => after.pair === photo.id) })).join("");
  updatePair();
}

function updatePair() {
  const select = document.querySelector("#photo-pair");
  if (!select) return;
  const picked = select.value;
  const available = session.bag.before.filter((before) => ![...session.bag.after, ...session.photos].some((after) => after.pair === before.id));
  const value = available.some((photo) => photo.id === picked) ? picked : picked ? available[0]?.id || "" : "";
  select.innerHTML = option("", "No pairing", value) + available.map((photo) => option(photo.id, `${photo.part} · Photo ${session.bag.before.indexOf(photo) + 1}`, value)).join("");
  const before = available.find((photo) => photo.id === value);
  const part = document.querySelector("#photo-part");
  if (before) part.value = before.part;
  part.disabled = !!before;
  document.querySelector("#pair-preview").innerHTML = before ? `<div class="pair-reference"><button type="button" class="reference-photo" data-action="enlarge" data-photo="${before.id}" aria-label="Enlarge before reference"><img src="${photoURL(before)}" alt=""></button><span>Match this angle <strong>${esc(before.part)}</strong></span></div>` : "";
}

function pickup(bag) {
  session = { bag, photos: [], side: "after" };
  app.innerHTML = `${back("Bag record", `#bag/${bag.id}`)}<div class="page-intro"><h1>Add pickup photos</h1><p>Match your before photos to see what changed.</p></div>
    <form data-form="pickup" class="stack">${capturePanel("After pickup", "Use a before photo as a reference or add an unpaired angle.")}
    <div class="actions"><button class="btn primary" type="submit">${icon("check")}Save pickup photos</button></div></form>`;
  captureRows();
}

function record(bag) {
  const support = bag.airline ? `#airline/${bag.airline}?airport=${encodeURIComponent(bag.airport || "")}&bag=${bag.id}` : "";
  const tracker = carriers.find((carrier) => carrier.code === bag.airline)?.tracker;
  app.innerHTML = `${back("My Bags", "#bags")}<div class="page-intro"><div class="record-title"><h1>${esc(bag.name || "Untitled bag")}</h1>${status(bag)}</div><p>${esc(airlineName(bag.airline))} · ${dateLabel(bag.date)}${bag.sample ? " · Sample record" : ""}</p></div>
    <div class="stack"><section class="panel stack"><div class="section-heading compact"><h2>Trip details</h2><a class="text-link" href="#document/${bag.id}">Edit details</a></div>${details(bag)}${bag.notes ? `<div><h3>Notes</h3><p class="preserve muted">${esc(bag.notes)}</p></div>` : ""}${bag.tag && tracker ? `<div>${external("Open airline tracker", tracker)}</div>` : ""}</section>
    <section class="panel stack"><div class="section-heading compact"><h2>Before check-in</h2><span class="count">${bag.before.length}</span></div>${bag.before.length ? `<div class="photo-grid">${bag.before.map((photo) => photoCard(photo, { times: true })).join("")}</div>` : '<p class="muted">No before photos saved.</p>'}</section>
    <section class="panel stack"><div class="section-heading compact"><h2>After pickup</h2><span class="count">${bag.after.length}</span></div>${bag.after.length ? `<div class="photo-grid">${bag.after.map((photo) => photoCard(photo, { times: true })).join("")}</div>` : '<p class="muted">Add pickup photos when you get your bag back.</p>'}<div class="actions">${link("Add pickup photos", `#pickup/${bag.id}`, "camera", "primary")}${link("Compare photos", `#compare/${bag.id}`, "compare")}</div></section>
    <section class="panel stack"><h2>Pickup outcome</h2><div class="actions">${bag.status !== "good" ? button("Mark received in good condition", "good", "check") : '<p class="good-note">Received in good condition.</p>'}${link(bag.report ? "Open damage report" : "Create damage report", `#report/${bag.id}`, "report")}${support ? link("Find baggage support", support, "help") : ""}</div></section></div>`;
}

function details(bag) {
  return `<dl class="details">${tripDetails(bag).map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(label === "Trip date" ? dateLabel(value) : value)}</dd></div>`).join("")}</dl>`;
}

function comparison(bag) {
  const pairs = bag.before.map((before) => [before, bag.after.find((after) => after.pair === before.id)]);
  pairs.push(...bag.after.filter((after) => !bag.before.some((before) => before.id === after.pair)).map((after) => [null, after]));
  const available = bag.before.filter((before) => !bag.after.some((after) => after.pair === before.id));
  app.innerHTML = `${back("Bag record", `#bag/${bag.id}`)}<div class="page-intro"><h1>Compare photos</h1><p>${esc(bag.name)} · Tap a photo to enlarge it.</p></div><div class="stack">
    ${pairs.map(([before, after]) => `<section class="panel stack"><h2>${esc((before || after).part)}</h2><div class="comparison"><div><h3>Before check-in</h3>${photoCard(before, { times: true })}</div><div><h3>After pickup</h3>${photoCard(after, { times: true })}</div></div>
    ${!before && available.length ? `<form class="actions pair-form" data-form="pair" data-photo="${after.id}"><label class="field">Pair this pickup photo<select name="pair" required>${option("", "Select a before photo", "")}${available.map((photo) => option(photo.id, `${photo.part} · Photo ${bag.before.indexOf(photo) + 1}`, "")).join("")}</select></label><button class="btn secondary" type="submit">Save pair</button></form>` : ""}</section>`).join("") || '<div class="empty"><h2>No photos to compare</h2><p>Add before and pickup photos to see them side by side.</p></div>'}
    ${link("Add pickup photos", `#pickup/${bag.id}`, "camera", "primary")}</div>`;
}

const allPhotos = (bag) => [...bag.before, ...bag.after];

function reportForm(bag) {
  const report = bag.report;
  const checks = (photos, label) => `<fieldset><legend>${label}</legend>${photos.length ? photos.map((photo) => `<label class="photo-check"><input type="checkbox" name="evidence" value="${photo.id}" ${!report || report.ids.includes(photo.id) ? "checked" : ""}><img src="${photoURL(photo)}" alt=""><span><strong>${esc(photo.part)}</strong><small>${esc(photoTimes(photo)[0])}</small></span></label>`).join("") : '<p class="muted small">No photos saved.</p>'}</fieldset>`;
  app.innerHTML = `${back("Bag record", `#bag/${bag.id}`)}<div class="page-intro"><h1>Damage report</h1><p>${esc(bag.name)} · Select the evidence to include.</p></div>
    <form class="stack" data-form="report"><section class="panel stack"><h2>Describe the damage</h2><label class="field">What changed?<textarea name="description" rows="4" required maxlength="3000" placeholder="e.g. The left wheel is cracked and no longer turns.">${esc(report?.description || "")}</textarea></label></section>
    <section class="panel stack"><h2>Photo evidence</h2><div class="comparison report-choices">${checks(bag.before, "Before check-in")}${checks(bag.after, "After pickup")}</div></section>
    <div class="actions"><button type="submit" class="btn primary">${icon("report")}Preview report</button></div></form>`;
}

async function previewReport(bag) {
  if (!bag.report) { navigate(`#report/${bag.id}`); return; }
  const report = bag.report;
  const pairs = selectedEvidence(bag, report.ids);
  app.innerHTML = `${back("Edit report", `#report/${bag.id}`)}<div class="page-intro"><h1>Report preview</h1><p>Review the details before sharing or downloading.</p></div>
    <div class="stack"><section class="panel stack">${tag(bag.sample ? "SAMPLE BAGGAGE DAMAGE REPORT" : "BAGGAGE DAMAGE REPORT")}<h2>${esc(bag.name)}</h2>${details(bag)}
    <div><h3>Damage description</h3><p class="preserve">${esc(report.description)}</p></div>${bag.notes ? `<div><h3>Bag notes</h3><p class="preserve">${esc(bag.notes)}</p></div>` : ""}</section>
    ${pairs.map((pair) => `<section class="panel stack"><h2>${esc(pair.find(Boolean).part)}</h2><div class="comparison">${pair.map((photo, i) => photo ? `<div><h3>${i ? "After pickup" : "Before check-in"}</h3>${photoCard(photo, { times: true })}</div>` : "<div></div>").join("")}</div></section>`).join("")}
    <div class="actions" id="export-actions"><p class="muted" role="status">Preparing PDF…</p></div></div>`;
  const container = document.querySelector("#export-actions");
  try {
    const pdf = await buildPDF(bag, report);
    if (!container.isConnected) return;
    const filename = `bagtrace-${bag.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bag"}-${bag.date || "report"}.pdf`;
    exportFile = new File([pdf], filename, { type: "application/pdf" });
    const shareable = navigator.canShare?.({ files: [exportFile] });
    container.innerHTML = `${button("Download PDF", "download", "report", "primary")}${shareable ? button("Share PDF", "share", "external") : ""}`;
  } catch (error) {
    console.error("Could not prepare report PDF", error);
    if (container.isConnected) container.innerHTML = '<p class="inline-status" role="alert">The PDF could not be prepared. Reopen the preview to try again.</p>';
  }
}

function carrierRows() {
  const results = carriers.filter((carrier) => matches(carrier.name, filters.airline) || matches(carrier.code, filters.airline));
  document.querySelector("#carrier-rows").innerHTML = results.length ? results.map((carrier) => `<a class="bag-row airline-row" href="#airline/${carrier.code}"><span class="airline-code">${carrier.code}</span><div class="row-copy"><h3>${carrier.name}</h3><p>Baggage support &amp; ratings</p></div>${icon("right", "row-arrow")}</a>`).join("") : '<div class="empty"><h3>No matching airlines</h3><p>Search by name or two-letter code.</p></div>';
}

function airlineList() {
  app.innerHTML = `<div class="page-intro"><h1>Airlines</h1><p>Find baggage support at your arrival airport.</p></div>
    <section class="airline-hero"><div class="hero-icon">${icon("compare")}</div><div><h2>Compare airlines</h2><p>See traveler ratings and published baggage figures.</p></div>${link("Compare airlines", "#compare-airlines", "compare", "primary")}</section>
    <section class="history"><div class="section-heading"><h2>Airline directory</h2></div>${search("airline-search", filters.airline, "Search by airline name or code")}<div class="bag-rows" id="carrier-rows"></div></section>`;
  carrierRows();
}

function ratingStats(carrier) {
  const own = ratings.get(carrier.code);
  const count = carrier.count + Number(!!own);
  const average = (key) => ((carrier[key] * carrier.count + (own?.[key] || 0)) / count).toFixed(1);
  return { handling: average("handling"), support: average("support"), count, own };
}

function profile(carrier, params) {
  const airport = params.get("airport") || "";
  const bagId = params.get("bag");
  const rating = ratingStats(carrier);
  const choices = (key) => option("", "Select a rating", "") + [5, 4, 3, 2, 1].map((value) => option(String(value), `${value} / 5`, String(rating.own?.[key] || ""))).join("");
  app.innerHTML = `${back(bagId && bags.has(bagId) ? "Bag record" : "Airlines", bagId && bags.has(bagId) ? `#bag/${bagId}` : "#airlines")}
    <div class="page-intro"><div class="record-title"><span class="airline-code">${carrier.code}</span><h1>${carrier.name}</h1></div><p>Baggage contacts and traveler ratings.</p></div>
    <div class="stack"><section class="panel stack"><h2>Baggage support</h2><label class="field">Arrival airport<select id="support-airport">${airportOptions(airport, "General baggage support")}</select></label><div id="airport-support"></div>
    <div class="support-contact"><h3>General baggage support</h3><p>${carrier.phone} <span class="sample-label">Sample contact · display only</span></p></div>
    <div class="actions">${external("Open official claim page", carrier.claim, "primary")}${carrier.tracker ? external("Track checked baggage", carrier.tracker) : ""}</div></section>
    <section class="panel stack"><div class="section-heading compact"><h2>Traveler ratings</h2><span class="sample-label">Sample ratings</span></div>
    <p class="muted small">${rating.count} ratings on this device (${carrier.count} sample${rating.own ? " + 1 yours" : ""}).</p>
    <div class="rating-pair"><div><span>Baggage handling</span><strong>${rating.handling} <small>/ 5</small></strong></div><div><span>Claim support</span><strong>${rating.support} <small>/ 5</small></strong></div></div>
    <form class="stack" data-form="rating"><h3>${rating.own ? "Update your rating" : "Leave a rating"}</h3><div class="form-grid"><label class="field">Baggage handling<select name="handling" required>${choices("handling")}</select></label><label class="field">Claim support<select name="support" required>${choices("support")}</select></label></div><div><button class="btn secondary" type="submit">${icon("star")}Save rating</button></div></form></section></div>`;
  airportSupport(carrier, airport);
}

function airportSupport(carrier, airport) {
  const desk = carrier.desks[airport];
  document.querySelector("#airport-support").innerHTML = desk ? `<div class="desk">${icon("pin")}<div><h3>${esc(airportName(airport))} baggage desk</h3><p>${desk[0]}<br>${desk[1]}</p><span class="sample-label">Sample desk details</span></div></div>` : airport ? `<p class="inline-status">No local desk information for ${esc(airport)}. Use general baggage support below.</p>` : "";
}

function airlineComparison(params) {
  const a = carriers.find((carrier) => carrier.code === params.get("a")) || carriers[1];
  const b = carriers.find((carrier) => carrier.code === params.get("b") && carrier !== a) || carriers.find((carrier) => carrier !== a && carrier.code === "UA") || carriers[1];
  const [left, right] = [ratingStats(a), ratingStats(b)];
  const compareOptions = (value, exclude) => carriers.filter((carrier) => carrier.code !== exclude).map((carrier) => option(carrier.code, carrier.name, value)).join("");
  const comparable = a.figure !== undefined && b.figure !== undefined;
  app.innerHTML = `${back("Airlines", "#airlines")}<div class="page-intro"><h1>Compare airlines</h1><p>Compare two airlines’ baggage handling and claim support.</p></div>
    <div class="stack"><section class="panel comparison"><label class="field">First airline<select id="compare-a">${compareOptions(a.code, b.code)}</select></label><label class="field">Second airline<select id="compare-b">${compareOptions(b.code, a.code)}</select></label></section>
    <section class="panel stack"><div class="section-heading compact"><h2>Traveler ratings</h2><span class="sample-label">Sample ratings</span></div>
    ${compareTable(a, b, [["Baggage handling", `${left.handling} / 5`, `${right.handling} / 5`], ["Claim support", `${left.support} / 5`, `${right.support} / 5`], ["Review count", `${left.count} (${a.count} sample)`, `${right.count} (${b.count} sample)`]])}</section>
    <section class="panel stack"><h2>Published statistics</h2>${comparable ? `${compareTable(a, b, [["Mishandled bags", a.figure.toFixed(2), b.figure.toFixed(2)]])}<p class="muted small">Mishandled bags per 100 bags enplaned · Jan–Dec 2024 · U.S. reporting carrier networks.</p><a class="text-link" href="${publishedSource}" target="_blank" rel="noopener noreferrer">U.S. Department of Transportation ${icon("external")}</a>` : '<p class="muted">No comparable published baggage figure is available in this prototype for this pair.</p>'}</section></div>`;
}

function compareTable(a, b, rows) {
  return `<table class="compare-table"><thead><tr><td></td><th scope="col">${a.name}</th><th scope="col">${b.name}</th></tr></thead><tbody>${rows.map(([label, left, right]) => `<tr><th scope="row">${label}</th><td>${left}</td><td>${right}</td></tr>`).join("")}</tbody></table>`;
}

function openDialog(title, content) {
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title">${title}</h2><button type="button" class="icon-button" data-action="close" aria-label="Close dialog">${icon("close")}</button></div>${content}`;
  if (!dialog.open) dialog.showModal();
}

function photoStatus(message) {
  const result = document.querySelector("#photo-message");
  if (!result) return;
  result.hidden = !message;
  result.textContent = message;
}

function setPhotoBusy(value) {
  photoBusy = value;
  app.querySelectorAll('[data-action="library"], [data-action="camera"], [data-action="draft"], button[type="submit"]').forEach((control) => { control.disabled = value; });
}

async function addPhoto(blob, cameraTime) {
  const active = session;
  if (!active || photoBusy) return;
  const pair = document.querySelector("#photo-pair")?.value || "";
  const part = document.querySelector("#photo-part").value || "Other";
  setPhotoBusy(true);
  photoStatus("Preparing photo…");
  try {
    const photo = await preparePhoto(blob, part, cameraTime, pair);
    if (active !== session) return;
    active.photos.push(photo);
    captureRows();
    photoStatus("Photo added. Save the record to keep it.");
  } catch (error) {
    if (active === session) photoStatus(error.message);
  } finally {
    if (active === session) setPhotoBusy(false);
  }
}

async function openCamera() {
  openDialog("Take photo", `<p class="muted" id="camera-status" role="status">Requesting camera access…</p><video id="camera-view" autoplay playsinline muted hidden></video><div class="actions">${button("Capture photo", "capture", "camera", "primary", 'id="capture-button" disabled')}${button("Choose from library", "camera-library", "image")}</div>`);
  const video = document.querySelector("#camera-view");
  const statusLabel = document.querySelector("#camera-status");
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera requires HTTPS or localhost.");
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    if (!dialog.open || !video.isConnected) { stream.getTracks().forEach((track) => track.stop()); return; }
    camera = stream;
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    if (video.isConnected && dialog.open) {
      statusLabel.textContent = "Fit the bag in the frame.";
      document.querySelector("#capture-button").disabled = false;
    }
  } catch {
    if (video.isConnected && dialog.open) statusLabel.textContent = "Camera unavailable. You can still choose a photo from your library.";
  }
}

function stopCamera() {
  camera?.getTracks().forEach((track) => track.stop());
  camera = null;
}

async function capturePhoto() {
  const video = document.querySelector("#camera-view");
  if (!video?.videoWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const captured = new Date().toISOString();
  canvas.getContext("2d").drawImage(video, 0, 0);
  const active = session;
  dialog.close();
  stopCamera();
  const blob = await canvasBlob(canvas, 0.96);
  if (active === session) await addPhoto(blob, captured);
}

function locate() {
  const result = document.querySelector("#location-result");
  const select = document.querySelector("#trip-airport");
  result.hidden = false;
  result.textContent = "Looking for a nearby airport…";
  if (!navigator.geolocation) { result.textContent = "Location is unavailable. Select an airport manually."; return; }
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (!select.isConnected) return;
    const rad = Math.PI / 180;
    const distance = (airport) => {
      const a = Math.sin((airport.lat - coords.latitude) * rad / 2) ** 2 + Math.cos(coords.latitude * rad) * Math.cos(airport.lat * rad) * Math.sin((airport.lon - coords.longitude) * rad / 2) ** 2;
      return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
    };
    const nearest = [...airports].sort((a, b) => distance(a) - distance(b))[0];
    if (distance(nearest) > 75 || coords.accuracy > 50000) { result.textContent = "No nearby airport found. Select your arrival airport manually."; return; }
    select.value = nearest.code;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    result.textContent = `Selected ${nearest.name}. Confirm this is your arrival airport.`;
  }, () => { result.textContent = "Location is unavailable. Select an airport manually."; }, { timeout: 10000, maximumAge: 60000 });
}

async function putBag(bag) {
  const updated = { ...bag, updated: new Date().toISOString() };
  await save("bags", updated);
  bags.set(updated.id, updated);
}

async function submitBag(form, draft = false) {
  if (photoBusy) return;
  const values = Object.fromEntries(new FormData(form).entries());
  const name = values.name.trim();
  if (!draft && !name) { notify("Enter a bag name."); form.elements.name.focus(); return; }
  if (!draft && !session.photos.length) { notify("Add at least one before photo, or save a draft."); document.querySelector('[data-action="camera"]').focus(); return; }
  if (values.airport === "custom" && !/^[a-z]{3}$/i.test(values.customAirport) && (!draft || values.customAirport)) {
    notify("Enter a three-letter airport code."); form.elements.customAirport.focus(); return;
  }
  const airport = values.airport === "custom" ? values.customAirport.toUpperCase() : values.airport;
  const bag = { ...session.bag, ...values, airport, name, before: session.photos, status: draft ? "draft" : session.bag.status === "draft" ? "documented" : session.bag.status };
  delete bag.customAirport;
  setPhotoBusy(true);
  try {
    await putBag(bag);
    navigator.storage?.persist?.().catch(() => {});
    notify(draft ? "Draft saved on this device." : "Bag record saved.");
    navigate(draft ? "#bags" : `#bag/${bag.id}`);
  } finally {
    setPhotoBusy(false);
  }
}

function currentPhotos() {
  const bag = session?.bag || bags.get(route().id);
  return bag ? [...allPhotos(bag), ...(session?.photos || [])] : [];
}

const clickActions = {
  camera: openCamera,
  capture: capturePhoto,
  library: () => document.querySelector("#photo-library").click(),
  "camera-library": () => { dialog.close(); stopCamera(); document.querySelector("#photo-library").click(); },
  close: () => dialog.close(),
  locate,
  draft: () => submitBag(document.querySelector("#bag-form"), true),
  "remove-photo": (control) => {
    session.photos = session.photos.filter((photo) => photo.id !== control.dataset.photo);
    captureRows();
  },
  enlarge: (control) => {
    const photo = currentPhotos().find((item) => item.id === control.dataset.photo);
    if (photo) openDialog(esc(photo.part), `<img class="enlarged" src="${photoURL(photo, true)}" alt="${esc(photo.part)} of bag"><div class="enlarged-time">${photoTimes(photo).map((item) => `<p>${esc(item)}</p>`).join("")}</div>`);
  },
  good: () => openDialog("Received in good condition", `<p class="muted">Complete this record for a bag that arrived without damage.</p><div class="actions">${button("Confirm good condition", "confirm-good", "check", "primary")}${button("Cancel", "close")}</div>`),
  "confirm-good": async () => {
    const bag = bags.get(route().id);
    await putBag({ ...bag, status: "good" });
    dialog.close();
    render();
    notify("Marked received in good condition.");
  },
  download: () => {
    if (!exportFile) return;
    const url = URL.createObjectURL(exportFile);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = exportFile.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  },
  share: async () => {
    try { await navigator.share({ files: [exportFile], title: "Bagtrace damage report" }); }
    catch (error) { if (error.name !== "AbortError") notify("Sharing is unavailable. You can download the PDF instead."); }
  },
};

document.addEventListener("click", async (event) => {
  const control = event.target.closest("[data-action]");
  if (!control || control.disabled) return;
  try { await clickActions[control.dataset.action]?.(control); }
  catch { notify("The action could not be completed. Check your device storage and try again."); }
});

app.addEventListener("input", (event) => {
  if (event.target.id === "bag-search") { filters.bag = event.target.value; bagRows(); }
  if (event.target.id === "airline-search") { filters.airline = event.target.value; carrierRows(); }
});

app.addEventListener("change", (event) => {
  const control = event.target;
  if (control.id === "bag-filter") { filters.carrier = control.value; bagRows(); }
  if (control.id === "photo-pair") updatePair();
  if (control.id === "photo-library" && control.files[0]) {
    const file = control.files[0];
    control.value = "";
    addPhoto(file);
  }
  if (control.id === "trip-airport") {
    const custom = document.querySelector("#airport-custom");
    custom.hidden = control.value !== "custom";
    custom.querySelector("input").disabled = custom.hidden;
  }
  if (control.id === "support-airport") {
    const { id, params } = route();
    params.set("airport", control.value);
    history.replaceState(null, "", `#airline/${id}?${params}`);
    airportSupport(carriers.find((carrier) => carrier.code === id), control.value);
  }
  if (control.id === "compare-a" || control.id === "compare-b") {
    const params = new URLSearchParams({ a: document.querySelector("#compare-a").value, b: document.querySelector("#compare-b").value });
    history.replaceState(null, "", `#compare-airlines?${params}`);
    airlineComparison(params);
    document.querySelector(`#${control.id}`).focus();
  }
});

app.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const action = form.dataset.form;
  if (action === "bag") {
    try { await submitBag(form); } catch { notify("The bag could not be saved. Check your device storage and try again."); }
    return;
  }
  const { id, params } = route();
  const bag = bags.get(id);
  const data = new FormData(form);
  const submitter = event.submitter;
  if (submitter) submitter.disabled = true;
  try {
    if (action === "pickup") {
      if (photoBusy || !session.photos.length) { notify("Add a pickup photo first."); return; }
      await putBag({ ...bag, after: [...bag.after, ...session.photos], status: bag.status === "documented" ? "pickup" : bag.status });
      notify("Pickup photos saved.");
      navigate(`#bag/${id}`);
    } else if (action === "pair") {
      const before = bag.before.find((photo) => photo.id === data.get("pair"));
      if (!before || bag.after.some((photo) => photo.pair === before.id)) return;
      await putBag({ ...bag, after: bag.after.map((photo) => photo.id === form.dataset.photo ? { ...photo, pair: before.id, part: before.part } : photo) });
      comparison(bags.get(id));
      notify("Photos paired.");
    } else if (action === "report") {
      const description = data.get("description").trim();
      if (!description) { notify("Enter a description of the damage."); return; }
      const report = { description, ids: data.getAll("evidence"), created: new Date().toISOString() };
      await putBag({ ...bag, report, status: "damage" });
      navigate(`#preview/${id}`);
    } else if (action === "rating") {
      const rating = { code: id, handling: Number(data.get("handling")), support: Number(data.get("support")) };
      await save("ratings", rating);
      ratings.set(id, rating);
      profile(carriers.find((carrier) => carrier.code === id), params);
      document.querySelector('[data-form="rating"] button').focus();
      notify("Rating saved on this device.");
    }
  } catch {
    notify("The changes could not be saved. Check your device storage and try again.");
  } finally {
    if (submitter?.isConnected) submitter.disabled = false;
  }
});

function render() {
  const { view, id, params } = route();
  const bag = bags.get(id);
  const carrier = carriers.find((item) => item.code === id);
  const airlineTab = ["airlines", "airline", "compare-airlines"].includes(view);
  if (dialog.open) dialog.close();
  stopCamera();
  session = null;
  photoBusy = false;
  exportFile = null;
  tabs.innerHTML = [["bags", "My Bags", "bag", !airlineTab], ["airlines", "Airlines", "plane", airlineTab]].map(([path, label, glyph, active]) => `<a href="#${path}" ${active ? 'aria-current="page"' : ""}>${icon(glyph)}<span>${label}</span></a>`).join("");
  switch (view) {
    case "document": if (!id || bag) { documentBag(bag); break; } home(); break;
    case "bag": if (bag && bag.status !== "draft") record(bag); else if (bag) documentBag(bag); else home(); break;
    case "pickup": bag && bag.status !== "draft" ? pickup(bag) : home(); break;
    case "compare": bag && bag.status !== "draft" ? comparison(bag) : home(); break;
    case "report": bag && bag.status !== "draft" ? reportForm(bag) : home(); break;
    case "preview": bag && bag.status !== "draft" ? previewReport(bag) : home(); break;
    case "airline": carrier ? profile(carrier, params) : airlineList(); break;
    case "compare-airlines": airlineComparison(params); break;
    case "airlines": airlineList(); break;
    default: home();
  }
  document.title = `Bagtrace — ${app.querySelector("h1")?.textContent || "My Bags"}`;
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}

dialog.addEventListener("close", stopCamera);
document.querySelector("#local-label").insertAdjacentHTML("afterbegin", icon("lock"));

try {
  const [savedBags, savedRatings] = await Promise.all([readAll("bags"), readAll("ratings")]);
  savedBags.forEach((bag) => bags.set(bag.id, bag));
  savedRatings.forEach((rating) => ratings.set(rating.code, rating));
} catch {
  notify("Device storage is unavailable. Records cannot be saved in this browser session.");
}

window.addEventListener("hashchange", render);
render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
