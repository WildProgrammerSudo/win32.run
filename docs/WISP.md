# WISP networking on Vercel

The built-in WISP endpoint is served by the same Vercel project:

- WebSocket URL: `wss://<deployment-host>/api/wisp/`
- Vercel Node.js Function, Fluid Compute, maximum duration: 300 seconds.
- The client must reconnect with exponential backoff because Vercel closes a connection when its Function reaches the configured maximum duration.
- The server denies private, loopback, link-local and direct-IP destinations, disables UDP, restricts TCP to ports 80 and 443, and applies per-connection stream limits.
- The endpoint checks the browser Origin against the request host. This is a browser-origin guard, not user authentication; do not treat it as protection against non-browser clients that can forge headers.

## Remote mode

Remote WISP URLs must use `wss://` and end with a slash, for example `wss://wisp.example.com/`.

## Important integration status

This endpoint implements the WISP server transport. It does not by itself route Internet Explorer traffic through the tunnel. The browser-side Scramjet controller and Epoxy transport, plus their service-worker/static assets, must be wired into the browser windows before proxied browsing is active. Direct iframe navigation is not a WISP proxy.
