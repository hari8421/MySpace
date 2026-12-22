import { android, androidCommand } from "./android-files.js";
import { icon } from "./icons.js";
export { icon };
export const $ = (selector) => document.querySelector(selector);
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
export const uid = () => crypto.randomUUID();
export const actions = new Map();
export function on(name, handler) {
  actions.set(name, handler);
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const fn = actions.get(el.dataset.action);
  if (fn)
    try {
      await fn(el, e);
    } catch (error) {
      console.error(error);
      notify(
        error.name === "QuotaExceededError"
          ? "Device storage is full. Free some space and try again."
          : error.message || "Could not complete this action.",
      );
    }
});
let noticeTimer;
export function notify(message) {
  const box = $("#notice");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => box.classList.remove("show"), 4200);
}
let dbPromise;
function database() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("stillroom-library", 1);
      req.onupgradeneeded = () => {
        for (const key of ["songs", "audioFiles", "books", "entries", "prefs"])
          req.result.createObjectStore(key, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = undefined;
        reject(
          new Error(
            "Device storage is unavailable. Check your browser’s storage settings.",
          ),
        );
      };
    });
  return dbPromise;
}
export async function transact(names, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error || new Error("Could not save on this device."));
    try {
      operation((name) => tx.objectStore(name));
    } catch (error) {
      tx.abort();
      reject(error);
    }
  });
}
export const put = (store, record) =>
  transact([store], (s) => s(store).put(record));
export const remove = (store, id) =>
  transact([store], (s) => s(store).delete(id));
export async function data(store, id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const s = db.transaction(store).objectStore(store);
    const r = id === undefined ? s.getAll() : s.get(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export const pref = async (id, fallback) =>
  (await data("prefs", id))?.value ?? fallback;
export const savePref = (id, value) => put("prefs", { id, value });
let cleanup;
export function modal(label, body, { className = "", onClose } = {}) {
  const d = $("#dialog");
  if (d.open) {
    cleanup?.();
    cleanup = null;
  }
  d.className = className;
  d.setAttribute("aria-label", label);
  $("#dialog-body").innerHTML = body;
  cleanup = onClose;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
export function closeModal() {
  const d = $("#dialog");
  if (d.open) {
    const fn = cleanup;
    cleanup = null;
    d.close();
    $("#dialog-body").replaceChildren();
    fn?.();
  }
}
$("#dialog").addEventListener("cancel", (e) => {
  e.preventDefault();
  closeModal();
});
$("#dialog").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      closeModal();
  }
});
on("close", closeModal);
export const closeBtn = () =>
  '<button class="icon-btn close-btn" data-action="close" aria-label="Close">' +
  icon("close") +
  "</button>";
export const dialogTop = (label) =>
  '<div class="dialog-top"><h2>' + esc(label) + "</h2>" + closeBtn() + "</div>";
export const button = (action, label, symbol, cls = "btn", attrs = "") =>
  '<button class="' +
  cls +
  '" data-action="' +
  action +
  '" ' +
  attrs +
  ">" +
  (symbol ? icon(symbol) : "") +
  esc(label) +
  "</button>";
export const ib = (action, label, symbol, attrs = "") =>
  '<button class="icon-btn" data-action="' +
  action +
  '" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '" ' +
  attrs +
  ">" +
  icon(symbol) +
  "</button>";
export const attrId = (id) => 'data-id="' + esc(id) + '"';
export const formatTime = (seconds) => {
  let n = Math.floor(Number.isFinite(seconds) ? Math.max(seconds, 0) : 0);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
};
export const section = (t, extra = "") =>
  '<div class="section-title"><h2>' + esc(t) + "</h2>" + extra + "</div>";
export async function download(blob, filename) {
  if (android) {
    androidCommand("save", { name: filename, text: await blob.text() });
    return;
  }
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}
export const route = () => location.hash.slice(1) || "home";
export function refresh() {
  window.dispatchEvent(new Event("stillroom-refresh"));
}
export function go(page) {
  closeModal();
  if (route() === page) refresh();
  else location.hash = page;
}
export function today() {
  return new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}
export const dayStamp = (date) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
// Use local civil dates for journal days, including around midnight and DST.
export function dayKey(date) {
  const d = new Date(date);
  const two = (v) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
export function pageTop(title, descr, action = "") {
  return (
    '<div class="topbar"><a class="date" href="#calendar" data-action="today" aria-label="Open calendar for ' +
    esc(today()) +
    '">' +
    icon("calendar") +
    esc(today()) +
    "</a>" +
    button("add", "Add content", "plus", "btn btn-light btn-small") +
    '</div><header class="page-title"><div class="title-line"><h1>' +
    esc(title) +
    "</h1>" +
    action +
    "</div><p>" +
    esc(descr) +
    "</p></header>"
  );
}
export function option(action, title, description, symbol, attrs = "") {
  return (
    '<button class="menu-option" data-action="' +
    action +
    '" ' +
    attrs +
    '><span class="option-icon">' +
    icon(symbol) +
    "</span><span><strong>" +
    esc(title) +
    "</strong><small>" +
    esc(description) +
    "</small></span>" +
    icon("chevron") +
    "</button>"
  );
}
