# Hotel TV

A welcome screen for hotel TVs, and the admin area that controls it. The hotel and its guests in this project are made up.

| Address | What it is |
| --- | --- |
| `#room-1` to `#room-3` | Simulated rooms, with a TV and a remote |
| `#admin` | The hotel's admin area |
| `#tv-1` to `#tv-3` | Only the TV, full screen. This is what a real TV opens |

## Run it

```
npm install
npm run dev
npm run build && npm test && npm run e2e
```

Every push to the default branch is checked and published to GitHub Pages by `.github/workflows/pages.yml`.

## How it is made

- `src/tv` is the TV: a 1920×1080 stage driven by five keys. It avoids recent CSS, because hotel TVs keep their browser for years. The build targets Chrome 68 (LG webOS 5, Samsung Tizen 5.5).
- `src/tv/living.ts` moves the water, clouds and lights of a still picture with one small shader. On a slow TV it lowers its own quality, then stops.
- `src/audio/engine.ts` makes every sound in code. There are no audio files.
- `src/admin` edits a draft. Publishing copies the draft to what the TVs show.
- `src/data/store.ts` keeps everything. Its `link` object is the only part that reads and writes.
- `tools/scenes` renders the landscapes from a shader, so there are no image licences.

## What it does not do yet

- **Reach other devices.** Everything is saved in the browser where it was changed. To reach real TVs, `link` in `src/data/store.ts` needs a server behind it.
- **Protect the admin area.** There is no login, because a login without a server would not be real security.
- **Lock a real TV.** That is done by each TV brand's hotel mode, or by a small wrapper app for each brand.

## Credits

Fonts: Jost and Figtree (SIL Open Font License). QR codes: qrcode-generator (MIT). Interface: Preact (MIT).
