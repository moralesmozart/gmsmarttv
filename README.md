# GM smart hotel

A welcome screen for hotel TVs, and the admin area that controls it. The hotel and its guests in this project are made up.

| Address | What it is |
| --- | --- |
| `#room-1` to `#room-3` | Simulated rooms, with a TV and a remote |
| `#admin` | The hotel's admin area |
| `#admin-setup` | The guided setup a new hotel starts with |
| `#tv-1` to `#tv-3` | Only the simulated TV, full screen |
| `#hotel` | A real hotel: sign in, then its own admin area |
| `#tv` | A real TV. It shows a code the first time, and its room after that |

The first four are the demo. They need no account and never talk to the server.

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
- `src/tv/Place.tsx` shows a page with pictures: what is open now, and how far a place is. `src/data/places.ts` reads both from the few words a hotel writes, such as "07:00 to 10:30" or "8 min walk", so there are no extra settings. A page saved without pictures stays exactly as it was. The pictures are drawn by `tools/scenes` too.
- `src/audio/engine.ts` makes every sound in code. There are no audio files.
- `src/admin` edits a draft. Publishing copies the draft to what the TVs show. It opens on the front desk. `Guide.tsx` is the guided setup, and `src/data/ready.ts` holds the ready-made pages.
- `src/data/base.ts` is the demo's state, kept in the browser. `src/server/staff.ts` and `src/server/tv.ts` replace it for real hotels.
- `src/server/api.ts` is the only file that talks to the server.
- `android` is the app that opens `#tv` on a Google TV box and locks it. See its own README.
- `tools/scenes` renders the landscapes from a shader, so there are no image licences.

## The server

It is a Supabase project. `supabase/migrations` holds all of it, and is safe to run again.

- **Nothing is open.** The tables are in a schema that the internet can't reach. The only way in is a short list of functions, and each one checks who is asking. The address and key in `src/server/config.ts` are public by design.
- **People** are head office (every hotel of a group), hotel managers (one hotel) or front desk (guests and requests of one hotel). They join with an invitation link that works once.
- **TVs** have no person to sign in. Each holds its own secret, sees only its own room, and loses access as soon as it is unpaired.
- **Guests' details** are erased at check-out, and two days after the last day if nobody checks them out. They are never written to a TV's storage. A TV that loses the server for five minutes stops showing them.
- **Live updates** are signals without content. Whoever hears one asks the server again. Screens also check by themselves.

To set up a new project, turn off **Confirm email** under Authentication, run the migration in the SQL editor, then run this to get the owner's link:

```
select tvapp.first_link('https://your-site/');
```

To test against a server on your computer (needs Docker and `psql`):

```
npx supabase init && npx supabase start
export SERVER_KEY=...   # the publishable key it prints
npm run test:server && npm run e2e:server
```

## Before the first real hotel

- **Move the site** off GitHub Pages, which isn't meant for paid services or for typing passwords.
- **Move the server to a paid plan.** The free one has no backups and pauses when unused.
- **Connect an e-mail service**, so people can recover a forgotten password.
- **Agree the privacy terms** with the hotel and with the server's provider.
- **Lock the TV.** A browser can't do that. `android` has an app for Google TV boxes that does. Each model has to be tried first.

## Credits

Fonts: Jost and Figtree (SIL Open Font License). QR codes: qrcode-generator (MIT). Interface: Preact (MIT).
