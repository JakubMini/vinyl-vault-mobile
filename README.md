# Vinyl Vault Mobile

The [vinyl vault](https://github.com/JakubMini/vinyl-value-vault) on a phone. The dashboard is for
looking things up; this is for enjoying the collection. You flick through records like a crate,
and the screen gains depth as you tilt the phone, because the app estimates your viewing angle
from the phone's motion sensors.

## Status

Early. Honest list:

- **Built and tested:** the Worker that signs you in and talks to the vault (6 tests).
- **Being designed:** the phone views, in Figma first.
- **Not yet:** the views in code, a deploy, Access switched on for this Worker.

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

- **Crate:** records stand in depth. Swipe to flick forward; tilt to look across the crate, with
  nearer records moving more than further ones. Shake to land on a random record.
- **Wall:** a grid of covers where pricier records sit closer to you. Tilt and they shift, with a
  glare sliding across the sleeves.
- **Record:** a cover lifts out, tilts with the phone and flips to show grades, value and price
  history. Drag the vinyl out of the sleeve and it spins.

The tilt comes from `DeviceOrientationEvent`: the angle at which you first hold the phone is the
baseline, and the view follows how far you move from it, smoothed and clamped. iPhones only allow
this after a tap and over HTTPS.

## Run it

```bash
npm install
npm run dev     # the app and the Worker, at localhost:5173
npm run check   # types, typecheck, tests
```

Locally, Access is not in front, so `/api` refuses every request. The page is a placeholder until the views are built.

## Stack

TypeScript on Cloudflare Workers, React built by Vite (`@cloudflare/vite-plugin`), Vitest running
inside workerd with Mock Service Worker, the same stack as the vault so one person can keep both.
