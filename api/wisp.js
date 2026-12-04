import http from "node:http";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";
const wispOptions = wisp.options;

export const config = { maxDuration: 300 };

wispOptions.allow_private_ips = false;
wispOptions.allow_loopback_ips = false;
wispOptions.allow_direct_ip = false;
wispOptions.allow_udp_streams = false;
wispOptions.allow_tcp_streams = true;
wispOptions.port_whitelist = [80, 443];
wispOptions.stream_limit_total = 48;
wispOptions.stream_limit_per_host = 8;
wispOptions.wisp_version = 2;

const server = http.createServer((_request, response) => {
  response.writeHead(200, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end("WISP endpoint is ready. Connect using WebSocket at /api/wisp/.");
});

server.on("upgrade", (request, socket, head) => {
  const requestUrl = new URL(request.url || "/", "http://localhost");
  if (requestUrl.pathname !== "/api/wisp/" && requestUrl.pathname !== "/api/wisp") {
    socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    return;
  }

  const origin = request.headers.origin;
  const host = request.headers.host;
  const forwardedProto = request.headers["x-forwarded-proto"];
  let parsedOrigin;

  try {
    parsedOrigin = new URL(origin || "");
  } catch {
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }

  const localDevelopment = host?.startsWith("localhost:") || host?.startsWith("127.0.0.1:");
  const secureOrigin = parsedOrigin.protocol === "https:" && forwardedProto !== "http";
  if (parsedOrigin.host !== host || (!secureOrigin && !localDevelopment)) {
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }

  wisp.routeRequest(request, socket, head);
});

export default server;
