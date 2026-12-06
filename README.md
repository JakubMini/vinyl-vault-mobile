# Vinyl Vault Mobile

The [vinyl vault](https://github.com/JakubMini/vinyl-value-vault) on a phone. The dashboard is for
looking things up; this is for enjoying the collection. You flick through records like a crate,
and the screen gains depth as you tilt the phone, because the app estimates your viewing angle
from the phone's motion sensors.

| <img src="docs/screens/crate.png" width="240" alt="The crate: records standing in depth behind A–Z dividers, the front one's artist, title and value below"> | <img src="docs/screens/dug-out.png" width="240" alt="A record popped up out of the crate with a yellow DUG OUT stamp, 6 of 24"> | <img src="docs/screens/wall.png" width="240" alt="The wall: a grid of record covers, one with a price tag"> |
| :-: | :-: | :-: |
| **Crate.** Drag to riffle, tap a divider to jump. | **Dig one out.** Shake, or tap, for a random record. | **Wall.** Pricier records sit closer; tilt to look around. |
| <img src="docs/screens/listing.png" width="240" alt="The back of a sleeve written like a shop's listing: value now and over 30 days, grades, cheapest for sale, plays"> | <img src="docs/screens/vinyl.png" width="240" alt="The vinyl out of its sleeve, spinning at 33⅓ rpm"> | <img src="docs/screens/receipt.png" width="240" alt="A till receipt of the collection: value, change, top movers, most played"> |
| **Record.** Flip the sleeve for its listing. | **Take it out.** The vinyl spins at 33⅓. | **Stocktake.** Tap the stub for a receipt. |

These are the demo records: the covers, names and prices are made up.

## Status

Early. Honest list:

- **Built and tested:** the Worker that signs you in and talks to the vault, and the app's
  arithmetic: crate order, wall depth, the tilt filter, the receipt, loading from the vault
  (32 tests in all).
- **Built, checked by hand in a desktop browser:** the Crate, Wall and Record views, the
  transitions between them, and the loading, error and empty states, all against demo records.
- **Deployed:** at `vinyl-vault-mobile.jakub-m-szypicyn.workers.dev`, behind the same Access login
  as the vault, reading the real collection. An Android APK opens it (see Run it).
- **Not yet:** a try on a real phone. Tilt and shake are written but have only met the
  emulator's simulated sensors.

## How it works

```
phone ──► Cloudflare Access (login) ──► this Worker ──service binding──► vinyl-value-vault
              same login as the dashboard     checks the token,            owns the data
                                              adds the API key
```

- **Login is the dashboard's.** Cloudflare Access sits in front of the Worker, so the phone gets
  the same sign-in page as the dashboard. The Worker still verifies the signed token Access sends
  (`src/access.ts`, shared with the vault): Access can be switched off or misconfigured, and a
  header on its own proves nothing. No valid token, no data.
- **The vault is reached Worker to Worker.** A service binding is a direct call inside Cloudflare,
  with no public hop and no extra login. Because it skips Access, the Worker sends the vault's API
  key itself, the way the [Alexa skill](https://github.com/JakubMini/vinyl-vault-alexa) does.
- **Read-only.** The Worker forwards `GET` and refuses everything else, so a phone cannot change
  the collection.
- **Static app, free to serve.** The app is built by Vite into static assets, which Cloudflare
  serves without running the Worker. Only `/api/*` runs code.

## The ideas

- **Crate:** records stand in depth behind A–Z dividers. Drag to riffle through them; flick and
  the crate keeps riffling and slows down like a scroll. Tap a divider to jump. Shake, or tap
  *Dig one out*, and the crate riffles and pops up a random record with a DUG OUT stamp.
- **Wall:** a grid of covers where pricier records sit closer to you. Tilt and they shift, with a
  glare sliding across the sleeves. Switching between Crate and Wall deals the sleeves out like a
  hand of cards.
- **Record:** a cover lifts out and flips to show grades, value and price history, written like a
  shop's listing. Take the vinyl out of the sleeve and it spins at 33⅓.
- **Stocktake:** tap the till stub at the top and it prints a receipt of the collection: value,
  change, top movers, most played. Pull it down to tear it off.

The tilt comes from `DeviceOrientationEvent`: the angle at which you first hold the phone is the
baseline, and the view follows how far you move from it, smoothed and clamped. Tap the level at
the top right to make the current angle flat again; hold it to turn tilt off. iPhones only allow
motion after a tap and over HTTPS. Every tilt or shake has a tap that does the same, and with
Reduce Motion on, everything stays flat.

## Run it

```bash
npm install
npm run dev     # the app and the Worker, at localhost:5173
npm run check   # types, typecheck, tests
```

Locally, Access is not in front, so `/api` refuses every request and the app shows 24 made-up
demo records instead, marked "demo" at the top.

### On an Android phone

```bash
npm run android   # needs JDK 21+ and the Android SDK
```

This writes a debug APK to `android/app/build/outputs/apk/debug/app-debug.apk`, to sideload. It is
a thin [Capacitor](https://capacitorjs.com) shell: an Android WebView that opens the deployed Worker
(`server.url` in `capacitor.config.json`), so the phone signs in through the same Access login
page as in a browser and the app updates with every deploy, without a new APK. It needs a
connection, and the Worker deployed with Access switched on (below).

On the phone, sign in with the email code: type your email, then the code Access sends you.
Cloudflare's own sign-in page works with a password, but its Google, Apple and GitHub buttons
leave the app for Chrome, and Google refuses sign-ins inside apps.

### Deploy

1. `npx wrangler whoami` must name the personal account (see `CLAUDE.md`).
2. `npm run deploy`, then `npx wrangler secret put VAULT_API_KEY` with the vault's API key.
3. In the Cloudflare dashboard: Workers & Pages → vinyl-vault-mobile → Settings → Domains &
   Routes → enable Cloudflare Access for workers.dev. Then in Zero Trust → Access → Applications,
   open the new application and copy its Application Audience (AUD) tag.
4. Put the tag in `ACCESS_AUD` in `wrangler.jsonc` and deploy again. Until then the Worker refuses
   every `/api` request and the app shows the demo records.
5. For the phone: in Zero Trust → Integrations → Identity providers, add One-time PIN. Then give
   this application (not the vault's) a second policy that allows your email.

## Stack

TypeScript on Cloudflare Workers, React built by Vite (`@cloudflare/vite-plugin`), Vitest running
inside workerd with Mock Service Worker, the same stack as the vault so one person can keep both.
