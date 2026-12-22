import {
  android,
  androidCommand,
  onAndroidFiles,
  selectedBlob,
} from "./android-files.js";
import {
  $,
  attrId,
  button,
  closeModal,
  data,
  dayKey,
  dayStamp,
  dialogTop,
  esc,
  ib,
  icon,
  modal,
  notify,
  on,
  option,
  pageTop,
  pref,
  refresh,
  remove,
  route,
  savePref,
  transact,
} from "./core.js";
import { entryDay, entryTitle } from "./journal.js";

const monthName = new Intl.DateTimeFormat("en", { month: "long" });
const weekday = new Intl.DateTimeFormat("en", { weekday: "long" });
const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthKey = (date) => dayKey(date).slice(0, 7);
const photoKey = (date) => "calendar-photo-" + monthKey(date);
const defaultKey = "calendar-default-photo";
let selected = new Date();
let entries = new Map();
let settings;
let importing = false;
export const selectedDay = () => dayKey(selected);

function changeMonth(date, offset) {
  const year = date.getFullYear(),
    month = date.getMonth() + offset;
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(date.getDate(), last), 12);
}

function dates(date, monday) {
  const year = date.getFullYear(),
    month = date.getMonth();
  const first = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const start = monday ? 1 : 0;
  const today = dayKey(new Date());
  const chosen = dayKey(date);
  const labels = days.map((_, i) => `<span>${days[(i + start) % 7]}</span>`);
  const cells = Array.from({ length: count }, (_, i) => {
    const day = new Date(year, month, i + 1, 12);
    const key = dayKey(day);
    const hasEntries = entries.has(key);
    const label = dayStamp(day) + (hasEntries ? ", journal entries" : "");
    return `<button data-action="calendar-day" data-day="${key}" aria-label="${esc(label)}"
        aria-pressed="${chosen === key}" ${today === key ? 'aria-current="date"' : ""}
        ${i === 0 ? `style="grid-column:${((first - start + 7) % 7) + 1}"` : ""}>
        <span>${i + 1}${hasEntries ? '<i class="day-dot"></i>' : ""}</span>
      </button>`;
  });
  return `<div class="month-grid">${labels.join("")}${cells.join("")}</div>`;
}

function dayJournal() {
  const key = selectedDay();
  const notes = entries.get(key) || [];
  const label =
    weekday.format(selected) +
    ", " +
    monthName.format(selected) +
    " " +
    selected.getDate();
  const links = notes
    .map(
      (entry) =>
        `<button class="day-entry" data-action="edit-entry" ${attrId(entry.id)}>
      <span>${esc(entryTitle(entry))}</span>${icon("chevron")}</button>`,
    )
    .join("");
  return `<div class="eyebrow">${icon("feather")} Journal</div>
    <h2>${label}</h2>
    ${links || "<p>No entries for this day yet.</p>"}
    ${button("new-entry", "New entry", "plus", "btn btn-dark", `data-day="${key}"`)}`;
}

export async function calendarPage() {
  const date = selected;
  const [notes, photo, fallback, monday, shade] = await Promise.all([
    data("entries"),
    pref(photoKey(date), null),
    pref(defaultKey, null),
    pref("calendar-monday", false),
    pref("calendar-shade", 56),
  ]);
  if (monthKey(date) !== monthKey(selected)) return "";
  entries = new Map();
  for (const entry of notes.sort((a, b) => b.updated - a.updated)) {
    const day = entryDay(entry);
    if (!entries.has(day)) entries.set(day, []);
    entries.get(day).push(entry);
  }
  settings = { monday, shade, hasPhoto: !!photo, hasDefault: !!fallback };
  return (
    pageTop(
      "Calendar",
      "Choose a date to write or revisit a journal entry.",
      button(
        "calendar-options",
        "Customize",
        "settings",
        "btn btn-light btn-small",
      ),
    ) +
    `<div class="calendar-layout">
      <section class="picture-month" aria-label="Monthly calendar" style="--shade:${shade / 100}">
        <img class="calendar-image" src="${photo || fallback || "art/hero.webp"}" alt="">
        <div class="month-heading">
          <div aria-live="polite"><span class="eyebrow">${date.getFullYear()}</span>
            <h2>${monthName.format(date)}</h2></div>
          <div class="month-controls">
            ${ib("calendar-prev", "Previous month", "prev")}
            ${button("today", "Today", "", "btn btn-small")}
            ${ib("calendar-next", "Next month", "chevron")}
          </div>
        </div>
        ${dates(selected, monday)}
      </section>
      <section id="day-journal" aria-live="polite">${dayJournal()}</section>
    </div>`
  );
}
on("calendar-day", (el) => {
  if (!el.dataset.day.startsWith(monthKey(selected))) return;
  selected = new Date(el.dataset.day + "T12:00:00");
  $(".month-grid [aria-pressed=true]")?.setAttribute("aria-pressed", "false");
  el.setAttribute("aria-pressed", "true");
  $("#day-journal").innerHTML = dayJournal();
});
on("today", () => {
  selected = new Date();
  if (route() === "calendar") refresh();
});
for (const [action, offset] of [
  ["calendar-prev", -1],
  ["calendar-next", 1],
]) {
  on(action, () => {
    selected = changeMonth(selected, offset);
    refresh();
  });
}

on("calendar-options", () => {
  const month = monthName.format(selected) + " " + selected.getFullYear();
  modal(
    "Customize calendar",
    dialogTop("Customize calendar") +
      option(
        "pick-calendar-photos",
        "Photos by month",
        "Choose one for " +
          month +
          ", or select several to fill consecutive months.",
        "photo",
      ) +
      option(
        "pick-calendar-default",
        "Default background",
        "Choose a photo for all months without their own picture.",
        "calendar",
      ) +
      `<div class="calendar-preferences">
      <label>Week starts on
        <span class="select-wrap"><select id="calendar-week">
          <option value="0">Sunday</option>
          <option value="1" ${settings.monday ? "selected" : ""}>Monday</option>
        </select>${icon("down")}</span>
      </label>
      <label>Dim background
        <input id="calendar-shade" type="range" min="25" max="80" value="${settings.shade}">
      </label>
    </div>
    <p class="small-note">Stillroom keeps a smaller copy of each photo on this device.</p>` +
      (settings.hasPhoto
        ? button(
            "remove-month-photo",
            "Remove " + month + " photo",
            "trash",
            "text-btn",
          )
        : "") +
      (settings.hasDefault
        ? button(
            "remove-default-photo",
            "Remove default photo",
            "trash",
            "text-btn",
          )
        : "") +
      '<div class="button-row">' +
      button("close", "Done", "check", "btn btn-dark") +
      "</div>",
  );
  $("#calendar-shade").oninput = (e) => {
    $(".picture-month").style.setProperty("--shade", e.target.value / 100);
  };
  $("#calendar-shade").onchange = (e) =>
    updateSetting("shade", Number(e.target.value));
  $("#calendar-week").onchange = (e) =>
    updateSetting("monday", e.target.value === "1");
});
async function updateSetting(key, value) {
  try {
    await savePref("calendar-" + key, value);
    settings[key] = value;
    if (route() === "calendar") refresh();
  } catch {
    closeModal();
    refresh();
    notify("Could not save calendar preferences.");
  }
}

async function removePhoto(key) {
  await remove("prefs", key);
  closeModal();
  refresh();
  notify("Calendar photo removed. Your original is unchanged.");
}
on("remove-month-photo", () => removePhoto(photoKey(selected)));
on("remove-default-photo", () => removePhoto(defaultKey));

// Only the resized pixels are kept. Never render a selected file as markup.
async function resizePhoto(file) {
  const blob = await selectedBlob(file);
  const bitmap = await createImageBitmap(blob, {
    imageOrientation: "from-image",
  });
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#e7eddd";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.85);
    if (!result.startsWith("data:image/jpeg;base64,"))
      throw new Error("Photo unavailable");
    return result;
  } finally {
    bitmap.close();
  }
}
async function savePhotos(files, start, useDefault) {
  if (!files.length || importing) return;
  importing = true;
  try {
    const photos = [];
    for (const [index, file] of files.entries()) {
      const id = useDefault ? defaultKey : photoKey(changeMonth(start, index));
      photos.push({ id, value: await resizePhoto(file) });
      if (useDefault) break;
    }
    // Commit a set together so a bad image leaves the old backgrounds intact.
    await transact(["prefs"], (stores) => {
      for (const photo of photos) stores("prefs").put(photo);
    });
    if (route() === "calendar") refresh();
    notify(
      useDefault
        ? "Default background saved."
        : photos.length === 1
          ? "Photo saved for " + monthName.format(start) + "."
          : "Saved photos for " +
            photos.length +
            " months starting in " +
            monthName.format(start) +
            ".",
    );
  } catch (error) {
    notify(
      error.name === "QuotaExceededError"
        ? "Free some space and try again."
        : "Couldn’t read a photo. Try JPEG, PNG or WebP. No photos changed.",
    );
  } finally {
    importing = false;
  }
}
for (const kind of ["calendar-photos", "calendar-default"]) {
  let start;
  on("pick-" + kind, () => {
    closeModal();
    if (importing) return notify("Finishing your previous photo selection.");
    start = selected;
    if (android) return androidCommand(kind);
    $("#" + kind).click();
  });
  const receive = (files) =>
    savePhotos(files, start || selected, kind === "calendar-default");
  onAndroidFiles(kind, receive);
  $("#" + kind).onchange = (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    receive(files);
  };
}
