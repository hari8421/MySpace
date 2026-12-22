import { android } from "./android-files.js";
import {
  $,
  icon,
  esc,
  button,
  on,
  modal,
  closeModal,
  dialogTop,
  option,
  pageTop,
  section,
  route,
  refresh,
} from "./core.js";
import { meditatePage } from "./meditate.js";
import { musicPage, miniPlayer } from "./music.js";
import { booksPage } from "./reader.js";
import { journalPage, dayPrompt } from "./journal.js";
import { calendarPage, selectedDay } from "./calendar.js";

const spaces = [
  {
    key: "meditate",
    title: "Meditate",
    icon: "lotus",
    art: "meditate",
    desc: "Find stillness in a guided practice.",
  },
  {
    key: "music",
    title: "Listen",
    icon: "headphones",
    art: "listen",
    desc: "Soundscapes and your own music.",
  },
  {
    key: "books",
    title: "Read",
    icon: "book",
    art: "read",
    desc: "Open a book and get lost in it.",
  },
  {
    key: "journal",
    title: "Journal",
    icon: "feather",
    art: "journal",
    desc: "Give your thoughts a place to land.",
  },
];
const nav = [
  { key: "home", title: "My sanctuary", icon: "home" },
  ...spaces,
  { key: "calendar", title: "Calendar", icon: "calendar" },
];
function home() {
  return (
    pageTop(
      "My sanctuary",
      "A quiet place to breathe, listen, read, and reflect.",
    ) +
    '<section class="feature"><div class="feature-copy"><div class="eyebrow"><span class="feature-line"></span>Featured practice</div><h2>Mountain stillness</h2><p>Settle into the present with a gentle<br class="wide"> breathing meditation.</p><div class="feature-actions">' +
    button(
      "practice",
      "Begin practice",
      "play",
      "btn btn-dark",
      'data-id="mountain"',
    ) +
    '<span class="duration">' +
    icon("clock") +
    "5 min</span></div></div></section>" +
    section("Explore your space") +
    '<div class="space-grid">' +
    spaces
      .map(
        (s) =>
          '<a class="space-card ' +
          s.art +
          '" href="#' +
          s.key +
          '"><div class="card-art"><img src="art/' +
          s.art +
          '.webp" alt=""></div><div class="card-copy"><div class="card-title"><span class="tile-icon">' +
          icon(s.icon) +
          "</span><h3>" +
          s.title +
          "</h3></div><p>" +
          s.desc +
          "</p></div></a>",
      )
      .join("") +
    "</div>" +
    '<section class="reflection"><div class="quote-mark" aria-hidden="true">“</div><div><div class="eyebrow">Daily reflection</div><p>' +
    esc(dayPrompt()) +
    "</p></div>" +
    button(
      "new-entry",
      "Write a reflection",
      "edit",
      "btn btn-light",
      'data-prompt="today"',
    ) +
    "</section>"
  );
}
const views = {
  home,
  meditate: meditatePage,
  music: musicPage,
  books: booksPage,
  journal: journalPage,
  calendar: calendarPage,
};
let renderId = 0;
async function render() {
  const page = Object.keys(views).includes(route()) ? route() : "home";
  const ticket = ++renderId;
  document.title = "Stillroom · " + nav.find((n) => n.key === page).title;
  for (const id of ["desktop-nav", "mobile-nav"]) {
    $("#" + id).innerHTML = nav
      .map(
        (n) =>
          '<a href="#' +
          n.key +
          '" ' +
          (n.key === page ? 'class="active" aria-current="page"' : "") +
          ">" +
          icon(n.icon) +
          "<span>" +
          (id === "mobile-nav" && n.key === "home" ? "Home" : n.title) +
          "</span></a>",
      )
      .join("");
  }
  try {
    const html = await views[page]();
    if (ticket === renderId) $("#main").innerHTML = html;
  } catch (e) {
    if (ticket === renderId)
      $("#main").innerHTML =
        pageTop(
          nav.find((n) => n.key === page).title,
          "This device could not open its local library.",
        ) +
        "<p>" +
        esc(e.message) +
        "</p>";
    console.error(e);
  }
}
on("add", () =>
  modal(
    "Add content",
    dialogTop("Add content") +
      option(
        "import-folder",
        "Music folder",
        "Import songs together and arrange them in Listen.",
        "folder",
      ) +
      option(
        "import-tracks",
        "Audio files",
        "Pick individual songs from your device.",
        "note",
      ) +
      option(
        "import-books",
        "Books",
        "Add DRM-free EPUB or plain text books.",
        "book",
      ) +
      option(
        "new-entry",
        "Journal entry",
        "Open a fresh page to write.",
        "feather",
        route() === "calendar" ? `data-day="${selectedDay()}"` : "",
      ),
  ),
);
let installPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
});
on("install", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  closeModal();
});
on("device", () => {
  if (android) {
    modal("On this device", dialogTop("On this device") +
      '<div class="settings-block"><h3>Your Android library</h3><p>Your calendar photos, entries, music, books, and reading progress are stored in Stillroom on this device. Export your journal before clearing app storage or uninstalling.</p>' +
      button("export-entries", "Export journal", "download", "btn btn-light") +
      '</div><div class="settings-block"><h3>Ready offline</h3><p>The practices, soundscapes, and starter books are included in this installation.</p></div>');
    return;
  }
  const standalone =
    matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  modal(
    "On this device",
    dialogTop("On this device") +
      '<div class="settings-block"><h3>Your personal library</h3><p>Calendar photos, journal entries, imported music, books, and reading progress are stored in this browser on this device. Clearing site data removes them. Keep your original files and export your journal for a backup.</p>' +
      button("export-entries", "Export journal", "download", "btn btn-light") +
      '</div><div class="settings-block"><h3>' +
      (standalone ? "Installed app" : "Install Stillroom") +
      "</h3><p>" +
      (standalone
        ? "You’re using Stillroom as an installed app."
        : installPrompt
          ? "Install Stillroom for quick access from your home screen or desktop."
          : "On iPhone or iPad, open this page in Safari and choose Share → Add to Home Screen. In a desktop or Android browser, use the browser’s install or add-to-home-screen option.") +
      "</p>" +
      (installPrompt && !standalone
        ? button("install", "Install app", "plus", "btn btn-dark")
        : "") +
      '</div><div class="settings-block"><h3>Offline access</h3><p id="offline-state">Checking downloaded app files…</p></div>',
  );
  const msg = $("#offline-state");
  if (!("caches" in window)) {
    msg.textContent = "This browser requires a connection to open Stillroom.";
    return;
  }
  caches
    .keys()
    .then(
      (keys) =>
        (msg.textContent =
          keys.some((k) => k.startsWith("stillroom-shell-")) &&
          navigator.serviceWorker?.controller
            ? "Ready on this device. Practices, starter books, soundscapes, and your library are available offline."
            : "Keep the app open online while it saves the starter library for offline use."),
    )
    .catch(
      () => (msg.textContent = "Your browser could not check offline storage."),
    );
});
window.addEventListener("hashchange", () => {
  closeModal();
  render();
  window.scrollTo(0, 0);
});
window.addEventListener("stillroom-refresh", render);
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
document.querySelector(".skip").onclick = (e) => {
  e.preventDefault();
  $("#main").focus();
};
render();
miniPlayer();
if (!android && "serviceWorker" in navigator && location.protocol !== "file:")
  window.addEventListener("load", () =>
    navigator.serviceWorker
      .register("./sw.js")
      .catch((e) => console.info("Offline setup unavailable", e)),
  );
