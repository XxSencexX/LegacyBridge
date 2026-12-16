import http from "node:http";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 3000);
const baseUrl = process.env.PUBLIC_BASE_URL || `http://localhost:${port}`;
const sessions = new Map();

const providers = {
  spotify: {
    label: "Spotify",
    clientId: "SPOTIFY_CLIENT_ID",
    clientSecret: "SPOTIFY_CLIENT_SECRET",
    authUrl: "https://accounts.spotify.com/authorize",
    tokenUrl: "https://accounts.spotify.com/api/token",
    scopes: process.env.SPOTIFY_SCOPES || "user-read-private user-read-email"
  },
  youtube: {
    label: "YouTube",
    clientId: "YOUTUBE_CLIENT_ID",
    clientSecret: "YOUTUBE_CLIENT_SECRET",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: process.env.YOUTUBE_SCOPES || "https://www.googleapis.com/auth/youtube.readonly",
    extra: { access_type: "offline", prompt: "consent" }
  },
  instagram: {
    label: "Instagram",
    clientId: "INSTAGRAM_CLIENT_ID",
    clientSecret: "INSTAGRAM_CLIENT_SECRET",
    authUrl: "https://www.facebook.com/v22.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v22.0/oauth/access_token",
    scopes: process.env.INSTAGRAM_SCOPES || "instagram_basic,pages_show_list"
  },
  snapchat: {
    label: "Snapchat",
    clientId: "SNAPCHAT_CLIENT_ID",
    clientSecret: "SNAPCHAT_CLIENT_SECRET",
    authUrl: "https://accounts.snapchat.com/accounts/oauth2/auth",
    tokenUrl: "https://accounts.snapchat.com/accounts/oauth2/token",
    scopes: process.env.SNAPCHAT_SCOPES || "snap_user_profile"
  },
  discord: {
    label: "Discord",
    clientId: "DISCORD_CLIENT_ID",
    clientSecret: "DISCORD_CLIENT_SECRET",
    authUrl: "https://discord.com/oauth2/authorize",
    tokenUrl: "https://discord.com/api/oauth2/token",
    scopes: process.env.DISCORD_SCOPES || "identify"
  }
};

function configured(provider) {
  return Boolean(process.env[provider.clientId] && process.env[provider.clientSecret]);
}

function redirectUri(name) {
  return `${baseUrl}/auth/${name}/callback`;
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function redirect(res, location) {
  res.writeHead(302, { location });
  res.end();
}

function providerStatus(name, provider) {
  const isRoblox = name === "roblox";
  return {
    id: name,
    label: provider.label,
    configured: isRoblox
      ? Boolean(process.env.ROBLOX_API_KEY && process.env.ROBLOX_UNIVERSE_ID)
      : configured(provider),
    auth: isRoblox ? "open-cloud-api-key" : "oauth2",
    redirectUri: isRoblox ? null : redirectUri(name)
  };
}

async function tokenExchange(name, provider, code) {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri(name),
    client_id: process.env[provider.clientId],
    client_secret: process.env[provider.clientSecret]
  });
  const response = await fetch(provider.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: params
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error_description || body.error || `Token exchange failed (${response.status})`);
  return body;
}

async function handle(req, res) {
  const url = new URL(req.url, baseUrl);

  if (url.pathname === "/api/status") {
    const result = Object.entries(providers).map(([name, provider]) => providerStatus(name, provider));
    result.push(providerStatus("roblox", { label: "Roblox" }));
    return json(res, 200, { gateway: "healthy", providers: result });
  }

  if (url.pathname.startsWith("/auth/")) {
    const parts = url.pathname.split("/").filter(Boolean);
    const name = parts[1];
    const provider = providers[name];
    if (!provider) return json(res, 404, { error: "Unknown provider" });

    if (parts[2] === "callback") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      if (!code || !state || !sessions.has(state)) return json(res, 400, { error: "Missing or invalid OAuth state/code" });
      sessions.delete(state);
      try {
        const token = await tokenExchange(name, provider, code);
        return json(res, 200, { provider: name, connected: true, tokenType: token.token_type, expiresIn: token.expires_in });
      } catch (error) {
        return json(res, 502, { provider: name, connected: false, error: error.message });
      }
    }

    if (!configured(provider)) return json(res, 503, { error: `${provider.label} credentials are not configured` });
    const state = crypto.randomBytes(24).toString("hex");
    sessions.set(state, Date.now());
    setTimeout(() => sessions.delete(state), 10 * 60 * 1000);
    const params = new URLSearchParams({
      client_id: process.env[provider.clientId],
      response_type: "code",
      redirect_uri: redirectUri(name),
      scope: provider.scopes,
      state,
      ...(provider.extra || {})
    });
    return redirect(res, `${provider.authUrl}?${params}`);
  }

  if (url.pathname === "/api/roblox/status") {
    return json(res, 200, {
      provider: "roblox",
      configured: Boolean(process.env.ROBLOX_API_KEY && process.env.ROBLOX_UNIVERSE_ID),
      note: "Roblox uses server-side Open Cloud credentials rather than browser OAuth for this gateway."
    });
  }

  if (req.method === "GET") {
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    const safe = file.replaceAll("..", "");
    try {
      const body = await readFile(join(root, safe));
      const type = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" }[extname(safe)] || "application/octet-stream";
      res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
      return res.end(body);
    } catch {
      return json(res, 404, { error: "Not found" });
    }
  }
  return json(res, 405, { error: "Method not allowed" });
}

http.createServer((req, res) => handle(req, res).catch((error) => json(res, 500, { error: error.message }))).listen(port, () => {
  console.log(`LegacyBridge listening on ${baseUrl}`);
});
