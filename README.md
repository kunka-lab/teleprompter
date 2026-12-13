# Kunka Teleprompter 0.1.0

A standalone, local-first browser reader. Paste a script, choose its spoken
language, start reading and use the microphone button. Grant access and wait for
«Слушаю». Tap a word to resume there. If audio is unavailable, scroll manually.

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
adds about 40–78 MB to the static build. Without the matching archive the reader
still works manually.

`just quality` runs `npm test` and `npm run build` (typecheck and production
build). Prepare models **before** building for microphone use. Run
`npm run preview` to serve `dist/`. Only distribute the production output at
the origin root. Serve .tar.gz files as binary downloads without transparent
decompression. The production footer links to a source archive made from the
build inputs, including the model preparation script. Publish that archive with
each build and retain it with the corresponding release.

## Voice and privacy

- AudioWorklet sends mono samples to the Vosk WASM worker. One language model
  loads on demand. The browser may cache its files in IndexedDB. No cloud
  transcription, camera capture, accounts or analytics.
- The script stays in the current page. The only reader preferences written to
  local storage are font size, brightness and theme. The service worker caches
  the app shell, excluding model archives and the speech runtime.
- Say an isolated “kunka” to advance, “dash” to go back or “restart” to return
  to the beginning. Commands depend on model vocabulary and recognition.
  Matching suppresses command words near the reading position. A step is 80%
  of the reading area. The brightness control dims the reader with CSS.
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
