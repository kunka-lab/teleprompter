# Kunka Teleprompter 0.1.0

A standalone, local-first browser reader. Paste a script, choose its spoken
language, start reading and use the microphone button. Grant access and wait for
the listening status. Tap the text to resume there. If audio is unavailable,
scroll manually.

On a phone (up to 620 px wide or 560 px high) the text takes the screen and the
settings are a closed sheet. Upright, the buttons form one row at the bottom over
the dimmed text;
sideways, they sit in the right column and a handle at the bottom opens the
sheet.

## Local setup

Use Node.js 22.13+ (22.x) or 24, npm, Python 3.9+, curl and tar.

```sh
npm ci
npm run models
npm run dev
```

Open the root URL on localhost. A phone needs HTTPS. For Russian only, use
`npm run models -- ru`. Model preparation downloads the pinned Alpha Cephei ZIPs,
checks their size and SHA-256, then repacks them locally. Each prepared language
adds about 30–75 MiB to the static build. Without the matching archive the
reader still works manually.

`just quality` runs `npm test` and `npm run build` (typecheck and production
build). Run `just release-build` to prepare all pinned models before building for
release. Run
`npm run preview` to serve `dist/`. Only distribute the production output at
the origin root. Serve .tar.gz files as binary downloads without transparent
decompression. The production footer links to a source archive made from the
build inputs, including the model preparation script. Publish that archive with
each build and retain it with the corresponding release.

## Updates

Pages are loaded from the network, with the precached build as the fallback when
offline or after 3 seconds, so reopening the reader gets the latest release. A
tab left open compares its bundles with the server's when it becomes visible,
on return to the form and every 15 minutes, then offers an update on the form.
Nothing reloads on its own, and the reading view shows no notice. Serve
`index.html` and `sw.js` without long-lived HTTP caching.

A browser still running a build from before this behavior picks it up on the
second load: the first one installs the new service worker.

## Open a script from a link

Use `/?ui=de&lang=pl#text=Dzie%C5%84%20dobry` to open Polish text in a German
interface. The `ui` parameter sets the interface language. The standalone
language selector remembers an explicit choice and the default is English.
Interface catalogs live in `src/locales` and cover `en`, `es`, `de`, `fr`,
`pt-BR`, `ru`, `uk`, `pl`, `et`, `it`, and `ja`. English is bundled as a
fallback. The selected translation is loaded separately and can be cached
after use.

`lang` independently sets the language of the spoken script.
Construct the fragment with `'#text=' + encodeURIComponent(text)` or
`new URLSearchParams({ text, lang: 'pl' })` after the hash. Fragment text is
visible to anyone with the URL and can appear in browser history. The browser
does not send it to the HTTP server. The reader accepts up to 100,000 UTF-16
code units. Browsers and messaging apps may impose shorter URL limits.

`/?lang=uk` preselects a language on the paste form. Supported base codes are
`en`, `es`, `de`, `fr`, `pt`, `ru`, `uk`, `pl`, `it`, and `ja`. BCP 47
tags such as `pl-PL` and `pt-BR` also work. Query `lang` takes priority over
fragment `lang`, then the API's language. A linked script with missing or
unsupported language opens in manual mode. Estonian voice tracking is pending
device validation. The microphone always requires an explicit tap.

For `/s/:shareId`, set the public build variable `VITE_KUNKA_API_BASE_URL`
to the HTTPS API base (including any path prefix). Local HTTP loopback is
supported for development. Configure the static host to rewrite `/s/:shareId`
to `/index.html` on direct navigation. Exclude these paths from request logs.
The reader requests `GET /public/teleprompter/scripts/:shareId` without
credentials and expects JSON such as `{"text":"Hello","language":"en-US"}`.
IDs use 1–256 ASCII letters, digits, underscores or hyphens. The API must
allow the reader origin, check sharing on every request, send
`Cache-Control: no-store`, and return 404 for closed or unknown links.
Share routes ignore fragment text. Returning to the form clears the linked
script and keeps the selected interface language.

## Voice and privacy

- AudioWorklet sends mono samples to the Vosk WASM worker. One language model
  loads on demand. The browser may cache its files in IndexedDB. No cloud
  transcription, camera capture, accounts or analytics.
- The script stays in the current page. The reader writes font size, brightness,
  theme and explicitly selected interface language to local storage. The service worker caches
  the app shell, excluding model archives and the speech runtime.
- Say “restart” or “рестарт” by itself to return to the beginning. The reader
  suppresses the command when either word appears near the reading position.
  The brightness control dims the reader with CSS.
- This is a standalone prototype. Browser and mobile support, external
  microphones, language accuracy and long sessions need real-device checks.

## Origin and notices

Forked from [kosuvorov/VoicePrompter](https://github.com/kosuvorov/VoicePrompter/tree/24733f72322e32dce8dfa67a5d012dc2a404f1f3)
at `24733f72322e32dce8dfa67a5d012dc2a404f1f3` (2026-12-12, package 0.0.0).
Original code by VoicePrompter contributors. Modified by Kunka Lab on
2026-12-13. Adapted the word matcher, renderer and Vite PWA for a single
script. Replaced the UI, browser speech provider and release workflow.
The unmodified web build was checked with a paste-and-start smoke test.

Distributed under [GPL-3.0](LICENSE). See [third-party notices](static/NOTICE.txt)
and [model licenses](static/models/LICENSE.txt). Model identifiers and upstream
archive checksums are listed in [the registry](src/models.json).

### Vosk Browser

The browser bundle includes Vosk Browser 0.0.8, published from
[commit `adf09505`](https://github.com/ccoreilly/vosk-browser/tree/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9).
The release archive preserves its original [NOTICE](static/licenses/vosk-browser/NOTICE.txt)
and [COPYING](static/licenses/vosk-browser/COPYING.txt). The pinned Vosk API
submodule is [`7012103b`](https://github.com/alphacep/vosk-api/tree/7012103b3bc7a3da67faf9eb452991e60fcd8af7).

To build the WASM and library from the upstream source, use Docker, make and npm.
The [pinned Makefile](https://github.com/ccoreilly/vosk-browser/blob/adf09505c686e1be31dd3bcf1e1ab7604c27b4b9/Makefile)
uses the builder recipe and patches in its `builder/` directory.

```sh
git clone https://github.com/ccoreilly/vosk-browser.git
cd vosk-browser
git checkout --detach adf09505c686e1be31dd3bcf1e1ab7604c27b4b9
git submodule update --init --recursive
make builder
make binary
npm ci --prefix lib
make library
```
