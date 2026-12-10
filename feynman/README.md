# Feynman listening room

A build-free, static player at `/feynman/`, compatible with the repository's
existing GitHub Pages deployment from `main` at the repository root. No backend,
account, API key, paid service, or runtime dependency is needed. All URLs for
scripts, styles, and catalog data are relative, so the folder also works below a
GitHub Pages project path.

Audio streams directly from Caltech's original MP4/OGG URLs. This project contains
only the player and recording metadata (identifiers, titles, dates, and chapter
references). It does not host, proxy, download for offline use, or cache any
recordings, images, transcripts, or textbook content. The recordings remain
subject to Caltech's terms. This is an independent project with a link to the
[original site](https://www.feynmanlectures.caltech.edu/flptapes.html).

## Listening progress

The host-only `feynman-progress` cookie contains a version, a stable recording ID,
and elapsed seconds. It is scoped to this project's directory, uses `SameSite=Lax`
and `Secure` on HTTPS, and expires one year after the last save. It is written
every five seconds during playback, after seeking or pausing, when switching
lectures, when the page becomes hidden, and when leaving the page.

Returning loads the last recording and seeks after audio metadata is available.
Press Play to continue; browsers commonly prevent audible autoplay. An unloaded
recording keeps the pending timestamp so leaving before metadata arrives does
not reset progress to zero. Lecture selection starts the chosen recording at
zero. Finishing retains the current lecture near its end; Next selects the next
recording without autoplay. Only the most recent lecture is remembered.

Forget my progress removes the cookie and suppresses further saves until Play
or another lecture selection. Storage and playback errors appear on the page.
Cookies are local to the browser profile and may be cleared or blocked by
browser settings; progress is not synchronized across devices. A browser crash
can lose the most recent five seconds. GitHub Pages receives the cookie on
requests within its path, as with any first-party cookie; no analytics or custom
service consumes it.

## Maintaining the catalog

Run `node feynman/update-catalog.mjs` from the repository root to refresh metadata
from Caltech. The script parses data without executing remote JavaScript and
fails if the expected format changes. A local copy of `flptapes.js` can be supplied
as an argument. Never add that upstream script or audio to the repository.

The initial metadata was extracted from a public snapshot of Caltech's
`flptapes.js` in
[`auteursoft/feynman-reeper`](https://github.com/auteursoft/feynman-reeper/blob/main/_flptapes.js).
The player uses ordinary cross-origin HTML audio without a CORS attribute; no CORS API,
proxy, or modified request headers are required by the client. If Caltech
restricts third-party playback, this page cannot override that restriction;
use the original-site link.

## Local checks

Run `node --test feynman/progress.test.mjs` for cookie-format tests. To preview,
serve the repository root with an existing static HTTP server and visit
`/feynman/`. Opening `index.html` via `file://` does not support module loading
and cookies reliably.
