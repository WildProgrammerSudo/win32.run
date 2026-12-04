import { writable } from "svelte/store";
import { Controller } from "@mercuryworkshop/scramjet-controller";
import { EpoxyClient } from "@mercuryworkshop/epoxy-transport";
import { activeProfileId } from "./profiles";

const STORAGE_PREFIX = "win32_network_";
export const networkStatus = writable("offline");
let controller = null;
let initPromise = null;
let transportTimer = null;
let retryTimer = null;
let retryAttempt = 0;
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

function probeWisp() {
  return new Promise((resolve, reject) => {
    let opened = false;
    let settled = false;
    let socket;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try { socket && socket.close(); } catch {}
      if (error) reject(error); else resolve();
    };
    const timeout = setTimeout(() => finish(new Error("WISP handshake timed out.")), 9000);
    try {
      socket = new WebSocket(getActiveWispUrl());
      socket.onopen = () => { opened = true; finish(); };
      socket.onerror = () => finish(new Error("Could not connect to the WISP server."));
      socket.onclose = () => { if (!opened) finish(new Error("WISP connection was rejected.")); };
    } catch (error) {
      finish(error);
    }
  });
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
    const instance = new Controller({ serviceworker: worker, transport: makeTransport() });
    await instance.wait();
    controller = instance;
    networkStatus.set("connected");
    retryAttempt = 0;
    if (!transportTimer) transportTimer = setInterval(() => {
      refreshTransport(true).catch(error => { console.warn("WISP refresh failed", error); networkStatus.set("error"); });
    }, 240000);
    return controller;
  })().catch(error => { initPromise = null; networkStatus.set("offline"); scheduleRetry(); throw error; });
  return initPromise;
}

export async function attachProxyFrame(iframe, url) {
  networkStatus.set("connecting");
  const instance = await ensureController();
  const frame = instance.createFrame(iframe);
  frames.set(frame, url);
  frame.go(url);
  networkStatus.set("connected");
  return frame;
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
  networkStatus.set("ready");
}

export async function saveNetworkSettings(settings) {
  const mode = settings.mode === "remote" ? "remote" : "internal";
  const remoteUrl = mode === "remote" ? normalizeWispUrl(settings.remoteUrl) : "";
  const clean = { mode, remoteUrl };
  localStorage.setItem(storageKey(), JSON.stringify(clean));
  if (controller) { try { await refreshTransport(true); } catch (error) { scheduleRetry(); throw error; } } else networkStatus.set("saved");
  return clean;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => refreshTransport(true).catch(() => { networkStatus.set("offline"); scheduleRetry(); }));
  window.addEventListener("offline", () => networkStatus.set("offline"));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && navigator.onLine) refreshTransport(true).catch(() => { networkStatus.set("offline"); scheduleRetry(); });
  });
  window.addEventListener("win32-network-reconnect", () => refreshTransport(true).catch(() => { networkStatus.set("offline"); scheduleRetry(); }));
}
