# English Learning (Obsidian runtime)

An own app that borrows Obsidian's shell: Obsidian supplies the Mac/iPad/iPhone
runtime, the WebView and vault sync; everything inside the leaf — navigation,
library, practice, settings — is ours. This is not a note-taking plugin and does
not follow Obsidian's note conventions on purpose.

## What works in M1

- One full-screen leaf: library → practice. Settings live in Obsidian's own
  settings pane (Settings → English Learning), not in the app.
- Create a lesson from a pasted transcript. The model splits it into short
  sentences and adds Simplified Chinese, so a text lesson needs an API key
  (audio-only lessons will not, once M2 lands).
- Practice one sentence at a time: Chinese prompt (or audio range, once a lesson
  has timings), type the sentence, word-level diff and accuracy.
- Attempts are appended to a per-lesson JSONL file.
- Settings → English Learning: API key / Base URL / Model with a connection
  test; Whisper model download and selection (Tiny through Large v3 Turbo, all
  listed with size warnings); Kokoro voice selection and model download. Models
  are cached per device, never written to the vault.

## Model caches

Whisper and Kokoro are downloaded from Hugging Face into the webview's Cache
Storage when you press “下载” in settings (first real use will reuse the same
cache). They are per-device and never enter the vault.

## Data (inside the vault, so it syncs)

```
EnglishLearning/
  config.json                 base URL + model only — safe to sync
  lessons/<id>.json           lesson truth: sentences + timings
  media/<id>.<ext>            audio attachments (M2)
  practice/<id>.jsonl         append-only attempts
```

**The API key never enters the vault.** It goes to Obsidian's `SecretStorage`
(OS keychain: macOS Keychain, Windows Credential Manager, libsecret) when the
build provides it (Obsidian 1.11.4+), otherwise to per-device webview
`localStorage` — in both cases outside the vault. The trade-off is that the key
does not sync: enter it once per device. 0.1.0 wrote the key into
`config.json`; on load it is moved to the keychain and erased from the file.

## Install (manual, no community store)

```bash
npm install
npm run build            # emits main.js and styles.css
```

Copy `manifest.json`, `main.js`, `styles.css` into:

```
<vault>/.obsidian/plugins/english-learning/
```

The folder name must be `english-learning` (it matches `manifest.json`'s id).
Reload Obsidian (or toggle the plugin off/on) and click the book ribbon icon.

## Develop

```bash
./scripts/dev.sh                              # watch + copy into the default vault
VAULT="/path/to/vault" ./scripts/dev.sh       # another vault
npm run dev                                   # build only, no vault copy
npm run preview                               # playground → .preview/preview-light.png
npm run preview -- --theme dark --width 390   # dark, 390px CSS viewport
```

`playground/` renders the app's real class names and real `styles.css` against a
copy of Obsidian's `button:not(.clickable-icon)` preflight. Chrome headless
clamps windows to 500px on macOS, so the page is mounted in an iframe of exactly
`--width`; the screenshot width may exceed it when `--width` is below 500.
```

With `VAULT` set, every successful build is copied to
`<vault>/.obsidian/plugins/english-learning/` and an empty `.hotreload` marker is
written. Install [pjeby/hot-reload](https://github.com/pjeby/hot-reload) in that
vault and saves take effect without reloading Obsidian. `scripts/deploy.sh`
writes the same marker; pass `--no-hotreload` to skip it.

> Writing to an iCloud vault on every save causes sync churn. For hot reload,
> prefer a local test vault; use the iCloud vault for device checks.

> npm on this machine has a root-owned cache; installs need
> `npm i --cache ./.npm-cache` if `npm i` fails with `EPERM`.

## Deliberately missing (next)

- M2: pick an mp3 in the vault → transcribe (transformers.js Whisper worker) →
  lesson with timings → range playback.
- M3: LLM proofread / mistake analysis / review sheet; TTS clips on desktop.
- M4: sync-conflict behaviour and a first-run screen.

## Layout

```
src/main.ts          plugin entry: view, ribbon, settings tab
src/view.tsx         ItemView that mounts the React app
src/app/App.tsx      library + practice
src/core/store.ts    vault JSON / JSONL storage
src/core/secrets.ts  keychain / per-device key storage
src/core/diff.ts     token-level diff and accuracy
src/core/split.ts    offline sentence split
src/core/lesson.ts   lesson creation (LLM or offline)
src/core/llm.ts      requestUrl + JSON-mode chat
src/settings.ts      Obsidian settings pane
src/styles/          tokens, base, layout, components (BEM, bundled to styles.css)
```
