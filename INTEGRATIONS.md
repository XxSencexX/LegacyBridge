# LegacyBridge integrations

The gateway uses official provider APIs and OAuth 2.0 where available. It never asks the legacy iOS client for a provider password and never stores secrets in the repository.

## Providers

| Provider | Gateway method | Required setup |
|---|---|---|
| Spotify | Authorization Code OAuth | Create a Spotify app; register `PUBLIC_BASE_URL/auth/spotify/callback`. Playback still follows Spotify platform rules. |
| YouTube | Google OAuth 2.0 | Enable YouTube Data API v3; create a web OAuth client; register the callback URL. |
| Instagram | Meta/Instagram OAuth | Use an eligible Professional account and configure the Meta app and callback URL. |
| Snapchat | Snap Login Kit OAuth | Create a Snap developer app and register the callback URL. |
| Discord | Discord OAuth2 | Create an application and register the callback URL. |
| Roblox | Roblox Open Cloud | Create a scoped Open Cloud API key and set `ROBLOX_UNIVERSE_ID`; keep the key server-side. |

## Local run

1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env` and fill only the provider credentials you own.
3. Register each callback URL exactly as shown by `GET /api/status`.
4. Run `npm start`.
5. Open `http://localhost:3000/api/status`.

The old iOS client should call the gateway, not provider APIs directly. Tokens and API keys belong on the gateway. For production, replace the in-memory OAuth state/session store with an encrypted, durable session store, add CSRF protection, rate limits, HTTPS, and a secure token vault.
