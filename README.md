# LinkUp — Real-Time Chat & Video Calling

An original, responsive messaging application with a Cloudflare Worker API, D1 database, R2 object storage, and WebRTC calling.

## Features

- Direct conversations, group chat rooms and invitation links
- Online presence and message updates through polling
- Room-scoped member list, member count, online/offline status and an invite button
- File and image attachments (up to 8 MB)
- One-to-one audio and video calls, mute and camera controls
- Microphone and camera diagnostics, retry and input-level meter
- Responsive desktop and mobile layouts

## Run locally

Requires Node.js 24 or newer. No external database or npm dependencies are needed for the local preview.

```sh
npm run dev
```

Open http://localhost:5173. Create a live room and open its invite link in a separate browser profile to join as a second participant. Local development uses temporary, in-memory storage: restarting the dev server clears messages and files. Demo conversations are local simulations.

## Checks

```sh
npm test
npm run build
npm run validate
```

The tests exercise the API and client logic. Real two-device WebRTC connectivity depends on the devices and network.

## Cloud deployment

The Worker requires D1 (`DB`) and R2 (`BUCKET`) bindings. Create a D1 database and R2 bucket in your Cloudflare account, copy `wrangler.example.toml` to your own `wrangler.toml`, fill in the actual database ID and bucket name, apply `drizzle/0000_linkup.sql` to D1, then deploy the Worker. Do not commit credentials or personal data.

## Calling and privacy notes

Allow microphone and camera permissions on a secure origin (HTTPS or localhost). Use Settings → Test microphone & camera to diagnose blocked or missing devices. The application cannot grant browser or OS permissions. Calls use STUN; TURN is not configured, so some networks may prevent calls. Group messaging is supported; calls are one-to-one. Chat data is not end-to-end encrypted. Keep invite links private. This portfolio project is not a production-grade secure messenger.

## Members

Open a conversation and tap the member strip beneath the chat header to see joined members and their current online/offline status. Counts update automatically with chat polling. The desktop details panel also shows the roster. Sample chat participants are labeled; live member lists are limited to the current room. Share room invite links only with trusted people.
