# WISP networking

## Built-in endpoint

The Node.js Vercel Function at `api/wisp.js` exposes the built-in WISP v2 endpoint:

```
wss://<deployment-host>/api/wisp/
```

The server allows TCP only on ports 80 and 443, disables UDP, blocks private/loopback/direct-IP destinations, and caps streams per connection. It checks that browser Origin matches the request host. This is a browser-origin guard, not full authentication for arbitrary non-browser clients that can forge headers; do not treat the public endpoint as a private authenticated proxy.

Vercel may terminate long-lived connections at the Function duration limit. The client probes the WISP v2 handshake, falls back to a basic WISP v1 probe for older remote servers, retries with exponential backoff, and rotates the transport before the Vercel lifetime limit. Active browser pages are re-navigated after transport recovery.

## Browser integration

Internet Explorer is wired to Scramjet + Epoxy transport. Its service worker intercepts browser navigation and supported subresource/fetch/WebSocket traffic; proxied requests are transported through WISP rather than loaded directly in the parent iframe. Scramjet and controller assets are copied into the deployment at `/scramjet/` and `/controller/`.

Open Start Menu > All Programs > Accessories > Communications > Network Connections to configure:

- Internal WISP: `wss://<current-deployment-host>/api/wisp/`
- Remote WISP: a user-supplied `wss://wisp.example.com/` endpoint

Network settings are stored separately for each Windows user. The connection is refreshed on manual reconnect, browser visibility restoration, network-online events, and periodically to recover from Vercel connection lifetime limits.

Some websites may still reject proxy browsing or rely on browser features outside Scramjet's support. Local files opened from the virtual drive remain local and are not sent through WISP.

## Remote WISP security

Remote WISP servers should enforce their own authentication, destination filtering, and resource limits. The built-in endpoint's Origin check alone is not authentication.
