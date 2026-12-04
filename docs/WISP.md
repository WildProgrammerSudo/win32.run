# WISP networking on Vercel

The built-in WISP WebSocket endpoint is served by a Node.js Vercel Function in `api/wisp.js`:

- WebSocket URL: `wss://<deployment-host>/api/wisp/`
- The Node server is exported directly so Vercel can handle native WebSocket upgrades.
- Vercel closes connections when the Function reaches its maximum duration. Clients must reconnect with exponential backoff and recreate their streams.
- Private, loopback, link-local, direct-IP destinations are denied. UDP is disabled; TCP is limited to ports 80 and 443. Stream counts are capped.
- The endpoint checks that the browser Origin matches the request host. This blocks ordinary cross-origin browser use, but it is not authentication against non-browser clients that can forge headers.

## Remote mode

Remote WISP URLs must use `wss://` and end with a slash, for example `wss://wisp.example.com/`.

## Browser integration status

A WISP endpoint alone does not proxy browser navigation. Internet Explorer must be wired to Scramjet + Epoxy transport, and their service-worker/static assets must be served by this deployment. Until that client integration is completed, direct iframe navigation remains direct and does not pass through WISP.
