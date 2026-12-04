# Bagtrace

Bagtrace is a mobile-first web app for photographing checked baggage, comparing it after pickup, and preparing a damage report. It uses the project’s existing HTML, CSS, and JavaScript stack.

## Launch

1. Install Node.js 20 or later.
2. Run `npm start` and open [http://localhost:4173](http://localhost:4173). No package installation is needed.
3. Run `npm run check` for JavaScript syntax checks.

The development server only listens on the local machine. For phone testing, serve the static app over HTTPS. The app shell is cached after the first successful online load. On the same browser and origin, records, original images, thumbnails, drafts, and ratings are stored in IndexedDB. Clearing browser site data removes them. Claim and tracker pages need a connection.

## GitHub Pages

In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Push to `main` to run the Pages workflow. GitHub Actions runs `npm run check` and `npm run build`, then publishes the generated `dist/` folder at [louisalyu.github.io/Collab-p3/](https://louisalyu.github.io/Collab-p3/). Commit the source and workflow files. `dist/` is generated and ignored by Git.

The site uses relative asset URLs and hash navigation, so the same output works at `/Collab-p3/` without a custom base URL or route redirects.

## Try the main flows

- **Before check-in** — Document a bag, import a photo, save a draft, then reopen and finish it. Refresh offline and open the same record from My Bags.
- **Pickup and report** — Open the bag, add a pickup photo with the matching before photo selected, then open Compare photos and tap an image. Create a damage report, select both photos, preview it, and download the PDF.
- **Baggage support** — Follow Find baggage support from the record and confirm the arrival airport. Search for the same airline by code in Airlines. Choose an airport without an example desk to see general support.
- **Compare airlines** — Compare Delta and United. Traveler scores and counts include labeled sample ratings. Published figures are shown separately using the [U.S. DOT calendar-year 2024 report](https://www.transportation.gov/sites/dot.gov/files/2025-03/February%202025%20ATCR.pdf#page=41). Sample contacts and desk hours are display only.

Verified in desktop Chrome with a 390 px mobile viewport, a full browser restart while offline, denied camera permission, and a simulated camera. The two exported PDF pages were rendered and inspected.

## Physical-device checks

On iOS Safari and Android Chrome, check rear camera selection, permission prompts and denial recovery, library imports (including HEIC and orientation), optional location, and native PDF sharing where the browser offers it. The library fallback preserves the file the browser supplies. Embedded EXIF capture dates are read for JPEG, PNG, WebP, and TIFF if present and supported by the browser. Imports always record a separate import time. The PDF uses rendered pages and includes the selected evidence images, with a download option when native sharing is unavailable.

Sample luggage photos were generated with the built-in ImageGen tool. The three prompts were for a studio hero of a tilted olive hard-shell suitcase, a front-facing olive hard-shell suitcase on a sage backdrop, and a charcoal suitcase on a warm tan backdrop.
