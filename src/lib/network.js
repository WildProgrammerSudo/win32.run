import { writable } from "svelte/store";
import { Controller } from "@mercuryworkshop/scramjet-controller";
import { defaultConfig } from "@mercuryworkshop/scramjet";
import EpoxyClient from "@mercuryworkshop/epoxy-transport";
import { client as wispClient } from "@mercuryworkshop/wisp-js/client";
import { activeProfileId } from "./profiles";

const STORAGE_PREFIX = "win32_network_";
export const networkStatus = writable("offline");
let controller = null;
let initPromise = null;
let transportTimer = null;
let retryTimer = null;
let retryAttempt = 0;
let healthConnection = null;
const frames = new Map();

function storageKey() { return STORAGE_PREFIX + activeProfileId(); }

export function getNetworkSettings() {
  if (typeof localStorage === "undefined") return { mode: "internal", remoteUrl: "" };
  try {
    const value = JSON.parse(localStorage.getItem(storageKey()) || "{}");
    return { mode: value.mode === "remote" ? "remote" : "internal", remoteUrl: typeof value.remoteUrl === "string" ? value.remoteUrl : "" };
  } catch { return { mode: "internal", remoteUrl: "" }; }
}

export function normalizeWispUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new Error("آدرس WISP را وارد کنید.");
  const url = new URL(raw);
  if (url.protocol !== "wss:") throw new Error("آدرس WISP باید با wss:// شروع شود.");
  if (!url.hostname || url.username || url.password) throw new Error("آدرس WISP معتبر نیست.");
  if (url.search || url.hash) throw new Error("آدرس WISP نباید query یا fragment داشته باشد.");
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.toString();
}

export function getActiveWispUrl() {
  const settings = getNetworkSettings();
  if (settings.mode === "remote") return normalizeWispUrl(settings.remoteUrl);
  if (typeof location === "undefined") throw new Error("WISP داخلی فقط در مرورگر در دسترس است.");
  return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/wisp/";
}

function makeTransport() { return new EpoxyClient({ wisp: getActiveWispUrl() }); }

function probeWispVersion(url, version) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let connection;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) {
        if (healthConnection === connection) healthConnection = null;
        try { connection && connection.close(); } catch {}
        reject(error);
      } else {
        healthConnection = connection;
        resolve();
      }
    };
    const timeout = setTimeout(() => finish(new Error("WISP handshake timed out.")), 10000);
    try {
      connection = new wispClient.ClientConnection(url, { wisp_version: version });
      connection.onopen = () => finish();
      connection.onerror = () => {
        if (!settled) finish(new Error("Could not complete the WISP handshake."));
        else if (healthConnection === connection) {
          healthConnection = null;
          networkStatus.set("offline");
          scheduleRetry();
        }
      };
      connection.onclose = () => {
        if (!settled) finish(new Error("WISP connection was closed during handshake."));
        else if (healthConnection === connection) {
          healthConnection = null;
          networkStatus.set("offline");
          scheduleRetry();
        }
      };
    } catch (error) {
      finish(error);
    }
  });
}

async function probeWisp() {
  const url = getActiveWispUrl();
  const previous = healthConnection;
  healthConnection = null;
  try { previous && previous.close(); } catch {}
  try {
    await probeWispVersion(url, 2);
  } catch {
    // Older remote servers may only implement WISP v1.
    await probeWispVersion(url, 1);
  }
}
function scheduleRetry() {
  if (retryTimer || typeof window === "undefined" || !navigator.onLine) return;
  const delay = Math.min(30000, 1000 * Math.pow(2, retryAttempt));
  retryAttempt = Math.min(retryAttempt + 1, 5);
  retryTimer = setTimeout(async () => {
    retryTimer = null;
    try {
      if (controller) await refreshTransport(true);
      else await ensureController();
      retryAttempt = 0;
    } catch (error) {
      networkStatus.set("offline");
      scheduleRetry();
    }
  }, delay);
}

function waitForServiceWorker(registration) {
  return new Promise((resolve, reject) => {
    const active = registration.active || navigator.serviceWorker.controller;
    if (active) return resolve(active);
    const worker = registration.installing || registration.waiting;
    if (!worker) return reject(new Error("Service Worker فعال نشد."));
    const timeout = setTimeout(() => reject(new Error("زمان انتظار Service Worker تمام شد.")), 15000);
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") { clearTimeout(timeout); resolve(worker); }
      else if (worker.state === "redundant") { clearTimeout(timeout); reject(new Error("Service Worker نصب نشد.")); }
    });
  });
}

async function ensureController() {
  if (controller) return controller;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!("serviceWorker" in navigator)) throw new Error("مرورگر از Service Worker پشتیبانی نمی‌کند.");
    await probeWisp();
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const worker = await waitForServiceWorker(registration);
    const instance = new Controller({ serviceworker: worker, transport: makeTransport(), scramjetConfig: defaultConfigDev });
    await instance.wait();
    controller = instance;
    networkStatus.set("connected");
    retryAttempt = 0;
    if (!transportTimer) transportTimer = setInterval(() => {
      refreshTransport(true).catch(error => { console.warn("WISP refresh failed", error); networkStatus.set("offline"); scheduleRetry(); });
    }, 240000);
    return controller;
  })().catch(error => { initPromise = null; networkStatus.set("offline"); throw error; });
  return initPromise;
}

export async function attachProxyFrame(iframe, url) {
  networkStatus.set("connecting");
  let lastError;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const instance = await ensureController();
      const frame = instance.createFrame(iframe);
      frames.set(frame, url);
      frame.go(url);
      networkStatus.set("connected");
      retryAttempt = 0;
      return frame;
    } catch (error) {
      lastError = error;
      if (attempt < 5) {
        networkStatus.set("reconnecting");
        await new Promise(resolve => setTimeout(resolve, Math.min(30000, 1000 * Math.pow(2, attempt))));
      }
    }
  }
  networkStatus.set("offline");
  scheduleRetry();
  throw lastError || new Error("WISP connection failed.");
}

export function navigateProxyFrame(frame, url) {
  if (!frame) throw new Error("مرورگر هنوز به شبکه متصل نشده است.");
  frames.set(frame, url);
  frame.go(url);
}

export function releaseProxyFrame(frame) {
  if (!frame) return;
  frames.delete(frame);
  if (controller) controller.frames = controller.frames.filter(item => item !== frame);
}

export async function refreshTransport(reloadPages = false) {
  if (!controller) return;
  networkStatus.set("connecting");
  await probeWisp();
  controller.setTransport(makeTransport());
  if (reloadPages) {
    for (const [frame, url] of frames.entries()) {
      try { frame.go(url); } catch (error) { console.warn("Could not restore a browser frame", error); }
    }
  }
  networkStatus.set("connected");
}

export async function saveNetworkSettings(settings) {
  const mode = settings.mode === "remote" ? "remote" : "internal";
  const remoteUrl = mode === "remote" ? normalizeWispUrl(settings.remoteUrl) : "";
  const clean = { mode, remoteUrl };
  localStorage.setItem(storageKey(), JSON.stringify(clean));
  try { if (controller) await refreshTransport(true); else await ensureController(); } catch (error) { scheduleRetry(); throw error; }
  return clean;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => refreshTransport(true).catch(() => { networkStatus.set("offline"); scheduleRetry(); }));
  window.addEventListener("offline", () => networkStatus.set("offline"));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && navigator.onLine) refreshTransport(true).catch(() => { networkStatus.set("offline"); scheduleRetry(); });
  });
  window.addEventListener("win32-network-reconnect", () => (controller ? refreshTransport(true) : ensureController()).catch(() => { networkStatus.set("offline"); scheduleRetry(); }));
}
