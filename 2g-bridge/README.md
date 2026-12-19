# 2G Bridge

2G Bridge is a small, dependency-free web gateway for legacy phones. The phone opens the gateway in its browser; the gateway fetches HTML and text pages, removes images, scripts, stylesheets, audio, video and oversized responses, then rewrites links back through the gateway. This can make basic web pages usable over a slow 2G data connection.

It does **not** create a cellular signal, bypass a carrier, or provide data service without an active 2G data connection. The phone still needs a working packet-data plan/APN and a route to the computer running this gateway (for example, a local hotspot, USB network link, or publicly reachable server).

## Run

Requires Node.js 18 or newer.

```sh
npm start
```

On the phone, open `http://SERVER_IP:8080/` and enter a URL. To use another port:

```sh
PORT=8088 npm start
```

Useful safety limits:

- `MAX_BYTES` limits each upstream page (default 2,000,000 bytes).
- `TIMEOUT_MS` sets the upstream timeout (default 20 seconds).
- `ALLOWED_HOSTS=example.com,wikipedia.org` restricts browsing to named domains.

For an internet-facing deployment, put it behind HTTPS and authentication. The default server intentionally blocks localhost and private IPv4 targets to reduce SSRF risk.

## Tests

```sh
npm test
```

## License

MIT; see [LICENSE](LICENSE).

