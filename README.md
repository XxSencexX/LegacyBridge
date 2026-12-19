# LegacyBridge

LegacyBridge is a dependency-free front-end modeling prototype for giving iOS 7–12 devices a modern-service experience through a compatibility gateway.

Open `index.html` in a browser.

## Production architecture

1. Legacy client: a small Objective-C app or web-lite shell using iOS 7-compatible APIs.
2. Bridge gateway: TLS termination, OAuth token handling, response translation, image/video resizing, caching, rate limiting, and device capability negotiation.
3. Service adapters: one adapter per provider, using official APIs or permitted web/companion flows.
4. Fallbacks: server-rendered HTML, remote playback control, and offline metadata queues.

This cannot make an unsupported modern native binary run on iOS 7–12, and must not bypass DRM, authentication, app signatures, or provider terms. Protected playback should use an official endpoint, permitted web experience, or remote control of a newer device.

## 2G Bridge

The [`2g-bridge/`](2g-bridge/) component is a dependency-free Node.js low-bandwidth gateway for legacy 2G phones. It removes heavy page assets and rewrites links through the gateway. It requires an active 2G packet-data connection; it cannot create cellular service or bypass a carrier.

Run it with `cd 2g-bridge && npm start`. The component is MIT licensed; see [`2g-bridge/LICENSE`](2g-bridge/LICENSE).
