# DexX Engine

DexX Engine is a static Scramjet 2.x browser proxy frontend. It uses external Wisp relays and does not run a Wisp server, Node backend, Pages Function, or Worker request handler.

## Stack

- Scramjet: 2.1.0
- Scramjet Controller: 0.1.0
- Libcurl transport: 2.0.6
- Vite static build
- Cloudflare Workers Static Assets (no Functions)

## Development

Requires Node.js 20+.

```sh
npm install
npm run dev
```

## Build

```sh
npm run build
```

The complete static site is written to `dist/`. The Vite build copies the Scramjet core and controller browser assets into `dist/scramjet/` and `dist/controller/`.

## Deploy to Cloudflare Workers

Authenticate Wrangler with a Cloudflare API token, then run:

```sh
npm run deploy
```

The `wrangler.jsonc` file declares only an `assets.directory`. It intentionally has no `main`, Worker script, Functions directory, API route, or server-side handler. Wrangler deploys the contents of `dist/` as static assets only.

For Git-connected Workers Builds, use:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: repository root

## Wisp relays

DexX includes the 16 public Wisp endpoints supplied for this project. On startup it checks WebSocket availability, then verifies candidates by making a real HTTPS request through the Libcurl transport. Auto mode selects the fastest relay that passes both checks. The selected relay is saved in local storage.

You can choose a relay manually or enter a custom `wss://` endpoint. DexX periodically checks the active relay and tries another configured endpoint if it stops passing the tunnel test.

These are third-party public relays, not infrastructure operated by DexX. They can go offline, change behavior, or log connection metadata. Use relays you trust and avoid sending sensitive information through public services.

## Notes

- The service worker must be served from the site root over HTTPS.
- Scramjet core, controller assets, and WASM are hosted on the same origin as DexX.
- The external Wisp server must support the Wisp protocol and permit browser WebSocket connections.
