# Echo Loop (Obsidian runtime)

An own app that borrows Obsidian's shell: Obsidian supplies the Mac/iPad/iPhone
runtime, the WebView and vault sync; everything inside the leaf — navigation,
library, creation, review, practice, settings — is ours. This is not a
note-taking plugin and does not follow Obsidian's note conventions on purpose.

> **Rename note:** the plugin is now `echo-loop` / Echo Loop. The vault
> data folder stays `EnglishLearning/` and the keychain entry keeps its old id,
> so courses and API keys survive. Remove the old
> `.obsidian/plugins/english-learning/` folder after installing the new one.

## What works

- **Create a lesson from a script, an MP3, or both.**
  - Script only: the LLM detects one speaker or a dialogue, splits and translates
    the script, picks Kokoro voices, and the app synthesizes one lesson track
    with exact per-sentence timings.
  - MP3 only: Whisper produces word-level timestamps, the app groups them into
    sentences, then snaps each boundary to the nearest speech onset/offset within
    ±1 s using short-time RMS energy and zero-crossing rate; the LLM cleans and
    translates each one.
  - MP3 + script: Whisper still supplies the timestamps (already waveform-refined),
    but the script is the authority. The LLM aligns each script sentence to
    timestamped ASR segments; a deterministic token-alignment fallback fills
    anything the model cannot match.
- **Confirm on a waveform, not a form.** Every sentence shows its range and a
  range-play button; "调整时间" opens a waveform with one second of context on
  each side. Drag the two handles, tap the waveform to move the nearest edge, or
  use arrow keys. Precise numeric fields stay in a disclosure as the non-drag
  fallback. Only the open sentence renders a canvas, so long lessons stay fast.
- **Study, then choose a practice.** Opening a saved lesson lands on a read-only
  lesson detail: full English, Chinese, per-sentence range play, and whole-lesson
  play. Under the guide, a practice list shows every available mode with its
  progress; dictation is the first mode. Starting one returns to this detail
  instead of the library, and leaving mid-practice keeps a sentence cursor.
- **Edit a saved lesson.** The detail page has an edit entry for the sources:
  replace or remove the recording, rewrite the script, then re-transcribe,
  re-align, or re-synthesize depending on what remains. A sentence-only editor
  reuses the confirmation page to fix sentences, translations and timestamps
  without regenerating audio.
- **Dictation, one sentence per card**: Chinese prompt (or audio range), type
  the sentence or speak it; a local Whisper pass **appends** to the editable
  answer instead of replacing it. Each sentence keeps its own draft, so previous
  and next never throw away an answer, and the same sentence can be edited and
  checked as many times as needed (word-level diff and accuracy update each
  time; the best score stays visible).
- **Listen at your pace.** Replay the sentence from the card, with 0.5×, 0.75×,
  1× or 1.25× playback. The speed is a per-device practice preference, so it
  survives sentence changes and restarts without touching the synced config.
- **Phone and desktop get different layouts.** Desktop centers the card; on a
  phone the card fills the width and its actions stay in a sticky row above the
  keyboard. Arrow keys move between sentences and `R` replays when focus is
  outside the answer box.
- **Replay without leaving the answer box.** The phone action row is sticky and
  (when the sentence has audio) starts with a `↻` replay button, so it sits next
  to the keyboard while typing. `Replay sentence`, `Previous sentence` and `Next sentence` are also
  registered commands for hardware keyboards, desktop hotkeys and the command
  palette. Obsidian's own mobile toolbar only appears while its Markdown editor
  has focus, so a custom view cannot place a button there.
- **Resume a practice.** The cursor is saved per practice kind, so the detail
  row offers "继续" at the next sentence to present. Editing the English text
  invalidates a stale cursor instead of resuming into different content. Every
  full pass through the last sentence increments the row's "完成 N 次" count;
  the "完成" button just returns, so leaving after the last answer still counts.
- **No stray page panning or grey buttons.** The app opts out of Obsidian's
  workspace swipe with `data-ignore-swipe` and also hides horizontal overflow,
  so text selection, caret dragging and the waveform sliders keep working.
  Buttons use accent-tinted hover/press states with a visible accent focus ring
  instead of Obsidian's grey tap highlight.
- Attempts are appended to a per-lesson JSONL file with their practice kind and
  run id; the detail page derives each mode's progress from that log.
- **Set up once, without hunting.** When this device has no API key, the library
  replaces its empty state with a setup card and the create form repeats a short
  version; both open this plugin's settings tab directly. The key does not sync,
  so a device with existing lessons gets a different explanation instead of
  being treated as a new user. Settings → About adds a copyable diagnostic
  snapshot (version, platform, connection, cache state) with no key or vault path.
- Settings → Echo Loop: API key / Base URL / Model with a connection
  test; Whisper model selection (Tiny through Large v3 Turbo), a WASM or WebGPU
  backend, and model download; Kokoro voice selection, a WASM or WebGPU backend,
  and model download. Models are cached per device, never written to the vault.
  WebGPU ASR uses fp16 weights; WebGPU Kokoro uses fp32 and validates a probe
  sentence before use. Both fall back to WASM when the adapter, a kernel, or the
  probe fails.

## Data (inside the vault, so it syncs)

```
EnglishLearning/
  config.json                 endpoint, models and voice — safe to sync
  lessons/<id>.json           lesson truth: sentences + timings
  media/<id>.<ext>            uploaded MP3 or synthesized WAV
  practice/<id>.jsonl         append-only attempts
  practice/<id>.runs.json     resume cursor + completed full passes
```

Generated audio is stored as WAV because the app has no MP3 encoder dependency;
the browser can play it directly and the timings are exact. Uploaded recordings
keep their original format. The folder name predates the Echo Loop rename and
is kept so existing vaults do not have to migrate.

`config.json` is the synced copy. A device-local mirror in webview storage keeps
the non-secret settings (including the chosen Whisper model and speech backend)
across plugin reloads and short iCloud read gaps; the newer copy wins and the
mirror never contains the API key. Practice progress is still file state, so two
devices practising the same lesson concurrently can overwrite each other; the
pilot documents this rather than pretending to merge.

**The API key never enters the vault.** It goes to Obsidian's `SecretStorage`
(OS keychain: macOS Keychain, Windows Credential Manager, libsecret) when the
build provides it (Obsidian 1.11.4+), otherwise to per-device webview
`localStorage` — in both cases outside the vault. The trade-off is that the key
does not sync: enter it once per device. 0.1.0 wrote the key into
`config.json`; on load it is moved to the keychain and erased from the file.

## Model caches

Whisper and Kokoro are downloaded from Hugging Face into the webview's Cache
Storage when first used (the settings page can pre-download them). They are
per-device and never enter the vault.

Voice answers are recorded in memory only, transcribed by the local Whisper
model, and discarded. Neither the recording nor its temporary file is written to
the vault or sent to a server.

## Limits (first version)

- Audio up to 30 minutes, 120 MB.
- Transcript up to 12,000 characters; one lesson holds up to 120 script
  sentences or 250 ASR segments; longer input is rejected with a message instead
  of being silently truncated.
- Editing a sentence on a Kokoro-generated lesson updates the subtitle and
  practice text, but does not re-synthesize the audio. Uploaded-audio lessons
  are unaffected because the recording is the source.
- MP3 + script sentences that are not present in the recording receive
  interpolated timings so they remain playable; the review page lets the user
  correct them.
- Waveform refinement only moves a boundary when there is a local silence↔speech
  transition within ±1 s. Continuous speech, music, or heavy noise keeps
  Whisper's boundary; drag the waveform to adjust it manually.
- Practice runs and counters are plain vault files. Two devices practising the
  same lesson concurrently can lose one side's progress; there is no merge.
- Voice answers are capped at 30 seconds and depend on local Whisper accuracy;
  the transcript stays editable before checking. Webviews without
  `MediaRecorder` fall back to typing.
- Deleting a lesson removes its JSON, media, attempts and run file immediately.

## Install (Pilot, manual)

Pilot builds are packaged locally; there is no community-store listing yet.
The tester guide is [docs/pilot/README.md](docs/pilot/README.md).

```bash
npm install
npm run release          # check + build → .release/echo-loop-<version>.zip
```

The zip contains `manifest.json`, `main.js`, `styles.css`, `LICENSE` and `PILOT-README.md`.
Extract the three plugin files into:

```
<vault>/.obsidian/plugins/echo-loop/
```

The folder name must be `echo-loop` (it matches `manifest.json`'s id).
Reload Obsidian (or toggle the plugin off/on) and click the speech-bubble ribbon
icon. The manifest requires Obsidian 1.7.2+ (`workspace.revealLeaf`); the OS
keychain path activates on 1.11.4+ and older builds fall back to per-device
webview storage. To build without packaging, `npm run build` emits `main.js` and
`styles.css`; `npm run release` is the only supported pilot artifact because it
also checks the version pair, the manifest flags and the absence of a source map.

## Release (GitHub Actions)

The plugin lives at `yuhang-dong/obsidian-echo-loop`. Pushing a tag that
matches `manifest.json` runs `.github/workflows/release.yml`: it repeats the
check and production build, validates the package, attests `main.js` and
`styles.css`, and opens a **draft** GitHub release with the three plugin files
and the pilot zip. `npm run release` remains the local/offline equivalent.

```bash
git tag 0.6.1
git push origin 0.6.1
```

For later versions, `npm version patch` (or `minor`/`major`) bumps
`package.json`, `manifest.json`, `versions.json` and the pilot guide version
together; the tag must equal the manifest version, optionally prefixed with `v`.
Publish the draft only after
[docs/pilot/release-checklist.md](docs/pilot/release-checklist.md) passes.

## Develop

```bash
./scripts/dev.sh                              # watch + copy into the default vault
VAULT="/path/to/vault" ./scripts/dev.sh       # another vault
npm run dev                                   # build only, no vault copy
npm run check                                 # typecheck + size guard + logic tests
npm run release                               # check + production build + pilot zip
npm run preview                               # playground → .preview/preview-light.png
npm run preview -- --theme dark --width 390   # dark, 390px CSS viewport
```

`playground/` renders the app's real class names and real `styles.css` against a
copy of Obsidian's `button:not(.clickable-icon)` preflight. Chrome headless
clamps windows to 500px on macOS, so the page is mounted in an iframe of exactly
`--width`; the screenshot width may exceed it when `--width` is below 500.

With `VAULT` set, every successful build is copied to
`<vault>/.obsidian/plugins/echo-loop/` and an empty `.hotreload` marker is
written. Install [pjeby/hot-reload](https://github.com/pjeby/hot-reload) in that
vault and saves take effect without reloading Obsidian. `scripts/deploy.sh`
writes the same marker; pass `--no-hotreload` to skip it.

> Writing to an iCloud vault on every save causes sync churn. For hot reload,
> prefer a local test vault; use the iCloud vault for device checks.

> npm on this machine has a root-owned cache; installs need
> `npm i --cache ./.npm-cache` if `npm i` fails with `EPERM`.

## Deliberately missing (next)

- Re-synthesizing Kokoro audio after the user edits a sentence.
- MP3 encoding for generated lessons (WAV today).
- Sync-conflict behaviour and a full first-run wizard; the pilot only adds a
  missing-key setup card with a settings shortcut.
- Splitting a very long upload in one flow instead of asking the user to split it.

## Layout

```
src/main.ts                    plugin entry: view, ribbon, settings tab
src/view.tsx                   ItemView that mounts the React app
src/app/App.tsx                library + create + review + practice routing
src/app/Library.tsx            course library page
src/app/library/               course table and per-row delete confirmation
src/app/create/                source form, processing progress, orchestration
src/app/setup/                 missing-key setup card and API-key subscription
src/app/practice/              sentence card, speed control, run state, voice input
src/app/practice/voice/        microphone capture, local Whisper input, state hook
src/app/lesson/                study page and read-only lesson rows
src/app/edit/                  source editing and reloading a lesson for review
src/app/review/                confirmation list, timestamp fields, save
src/core/create/               LLM plans, normalization, deterministic alignment
src/core/asr/                  Whisper word grouping
src/core/audio/                WAV encoding, TTS clip mixing, extensions
src/platform/store.ts           vault JSON / JSONL / media storage
src/platform/secrets.ts         keychain / per-device key storage
src/core/diff.ts               token-level diff and accuracy
src/core/split.ts              deterministic sentence split
src/platform/llm.ts            requestUrl + JSON-mode chat
src/platform/speech/           ASR/TTS worker clients, dictation transcriber, cache helpers
src/platform/audio/decode.ts   decode to 16 kHz mono PCM
src/workers/                   embedded Whisper/Kokoro workers
src/settings/                  Obsidian settings pane, including About diagnostics
src/styles/                    tokens, base, layout, components, practice, sentence card, result, voice, …
docs/pilot/                    tester guide and release checklist
.github/workflows/             CI checks and tag-triggered draft releases
scripts/release.mjs            local pilot zip + version/manifest validation
version-bump.mjs               npm version → manifest + versions + pilot guide
versions.json                  plugin version → minAppVersion
```

## License

MIT — see [LICENSE](LICENSE).
