import { upgradeWebSocket } from "@vercel/functions";
import { ServerConnection, options as wispOptions } from "@mercuryworkshop/wisp-js/server";

export const config = {
  runtime: "nodejs",
  maxDuration: 300
};

// Keep the built-in endpoint from becoming an unrestricted public proxy.
wispOptions.allow_private_ips = false;
wispOptions.allow_loopback_ips = false;
wispOptions.allow_direct_ip = false;
wispOptions.allow_udp_streams = false;
wispOptions.allow_tcp_streams = true;
wispOptions.port_whitelist = [80, 443];
wispOptions.stream_limit_total = 48;
wispOptions.stream_limit_per_host = 8;
wispOptions.wisp_version = 2;

function toArrayBuffer(data) {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) {
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  }
  return data;
}

// Adapt the ws-style Vercel socket to the DOM-style socket expected by wisp-js.
function adaptSocket(socket) {
  const adapter = {
    OPEN: 1,
    get readyState() { return socket.readyState; },
    get bufferedAmount() { return socket.bufferedAmount || 0; },
    binaryType: "arraybuffer",
    send(data) { socket.send(data); },
    close(code, reason) { socket.close(code, reason); },
    ping() { if (typeof socket.ping === "function") socket.ping(); }
  };

  Object.defineProperties(adapter, {
    onopen: {
      set(handler) {
        if (socket.readyState === 1) queueMicrotask(() => handler?.({}));
        else socket.once("open", () => handler?.({}));
      }
    },
    onmessage: {
      set(handler) {
        socket.on("message", (data) => handler?.({ data: toArrayBuffer(data) }));
      }
    },
    onclose: {
      set(handler) { socket.once("close", (code, reason) => handler?.({ code, reason })); }
    },
    onerror: {
      set(handler) { socket.on("error", (error) => handler?.({ error })); }
    }
  });

  return adapter;
}

export function GET({ request }) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) {
    return new Response("WebSocket origin required", { status: 403 });
  }

  let originUrl;
  try {
    originUrl = new URL(origin);
  } catch {
    return new Response("Invalid origin", { status: 403 });
  }

  if (originUrl.host !== host || originUrl.protocol !== "https:") {
    return new Response("Cross-origin WISP connections are not allowed", { status: 403 });
  }

  return upgradeWebSocket((socket) => {
    const wisp = new ServerConnection(adaptSocket(socket), "/api/wisp/", {
      wisp_version: 2
    });
    wisp.setup()
      .then(() => wisp.run())
      .catch(() => {
        try { socket.close(1011, "WISP initialization failed"); } catch {}
      });
  });
}
