export const parts = ["Front", "Back", "Wheels", "Handles", "Existing marks", "Other"];

export const airports = [
  { code: "YYZ", name: "Toronto Pearson", lat: 43.6777, lon: -79.6248 },
  { code: "YVR", name: "Vancouver International", lat: 49.1967, lon: -123.1815 },
  { code: "YUL", name: "Montréal–Trudeau", lat: 45.4678, lon: -73.7423 },
  { code: "JFK", name: "New York JFK", lat: 40.6413, lon: -73.7781 },
  { code: "ATL", name: "Atlanta Hartsfield–Jackson", lat: 33.6407, lon: -84.4277 },
  { code: "ORD", name: "Chicago O’Hare", lat: 41.9742, lon: -87.9073 },
  { code: "LAX", name: "Los Angeles International", lat: 33.9416, lon: -118.4085 },
  { code: "SFO", name: "San Francisco International", lat: 37.6213, lon: -122.379 },
  { code: "LHR", name: "London Heathrow", lat: 51.4700, lon: -0.4543 },
];

export const publishedSource = "https://www.transportation.gov/sites/dot.gov/files/2025-03/February%202025%20ATCR.pdf#page=41";
export const carriers = [
  { code: "AC", name: "Air Canada", handling: 4.2, support: 3.6, count: 128, phone: "+1 416-555-0101", desks: { YYZ: ["Terminal 1 · Arrivals baggage hall", "06:00–23:00 local time"], YVR: ["Domestic arrivals · Baggage hall", "06:00–22:00 local time"] }, claim: "https://www.aircanada.com/ca/en/aco/home/plan/baggage/delayed-damaged-baggage.html" },
  { code: "DL", name: "Delta Air Lines", handling: 4.5, support: 4.1, count: 164, phone: "+1 404-555-0102", figure: 0.44, desks: { ATL: ["Domestic terminal · Baggage claim", "05:00–00:00 local time"], JFK: ["Terminal 4 · Arrivals baggage hall", "06:00–23:00 local time"] }, claim: "https://www.delta.com/us/en/baggage/delayed-lost-damaged-baggage", tracker: "https://www.delta.com/ca/en/baggage/checked-baggage/track-checked-baggage" },
  { code: "UA", name: "United Airlines", handling: 4.0, support: 3.7, count: 113, phone: "+1 312-555-0103", figure: 0.66, desks: { ORD: ["Terminal 1 · Lower level baggage claim", "06:00–23:00 local time"], SFO: ["Terminal 3 · Baggage claim", "06:00–23:00 local time"] }, claim: "https://www.united.com/en/us/baggage/bag-help", tracker: "https://www.united.com/en/us/baggage-tracing/" },
  { code: "AA", name: "American Airlines", handling: 3.8, support: 3.5, count: 142, phone: "+1 212-555-0104", figure: 0.79, desks: { JFK: ["Terminal 8 · Arrivals baggage hall", "06:00–23:00 local time"] }, claim: "https://www.aa.com/web/i18n/travel-info/baggage/delayed-or-damaged-baggage.html", tracker: "https://www.aa.com/travelInformation/bag/tracker/" },
];

export const airlineName = (code) => carriers.find((carrier) => carrier.code === code)?.name || "Airline not selected";
export const airportName = (code) => airports.find((airport) => airport.code === code)?.name || code;

export const samples = [
  { id: "sample-field", sample: true, name: "Olive hard shell", airline: "AC", date: "2026-11-28", airport: "YYZ", flight: "AC 104", notes: "Small scuff near the front lower corner before check-in.", status: "documented", before: [{ id: "sample-olive-front", part: "Front", asset: "assets/field-case.jpg", captured: "2026-11-28T09:10:00-05:00" }], after: [] },
  { id: "sample-weekender", sample: true, name: "Black weekender", airline: "DL", date: "2026-11-19", airport: "ATL", flight: "DL 1153", notes: "Bag arrived in good condition.", status: "good", before: [{ id: "sample-black-front", part: "Front", asset: "assets/weekender.jpg", captured: "2026-11-19T08:24:00-05:00" }], after: [] },
];
