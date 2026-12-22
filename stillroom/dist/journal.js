import {
  $,
  icon,
  on,
  button,
  ib,
  attrId,
  esc,
  modal,
  dialogTop,
  closeModal,
  closeBtn,
  notify,
  pageTop,
  section,
  put,
  data,
  remove,
  uid,
  refresh,
  route,
  dayStamp,
  dayKey,
  download,
} from "./core.js";
const prompts = [
  "What is one small thing that brought you peace today?",
  "What would you like to let go of today?",
  "When did you feel most like yourself today?",
  "What is something you want to remember about today?",
  "Where could you make a little more room for rest?",
  "What did you notice when you slowed down today?",
  "What felt unexpectedly good today?",
];
export const dayPrompt = () => prompts[new Date().getDay()];
let entries = [],
  query = "",
  draft = null,
  lastWrite = Promise.resolve();
export const entryDay = (entry) => entry.day || dayKey(entry.created);
const entryStamp = (entry) => dayStamp(entryDay(entry) + "T12:00:00");
export const entryTitle = (e) =>
  e.title.trim() ||
  e.body.trim().split("\n")[0]?.slice(0, 75) ||
  "Untitled entry";
function entryList() {
  const filtered = entries.filter((e) =>
    (e.title + " " + e.body + " " + (e.prompt || ""))
      .toLocaleLowerCase()
      .includes(query.toLocaleLowerCase()),
  );
  if (!filtered.length)
    return (
      '<div class="empty"><span class="empty-mark">' +
      icon("feather") +
      "</span><h3>" +
      (query ? "No matching entries" : "Your first page is waiting") +
      "</h3><p>" +
      (query
        ? "Try another word or phrase."
        : "Write freely or start with today’s reflection.") +
      "</p></div>"
    );
  return (
    '<div class="entry-list">' +
    filtered
      .map(
        (e) =>
          '<button class="entry-card" data-action="edit-entry" ' +
          attrId(e.id) +
          '><span class="entry-date">' +
          entryStamp(e) +
          "</span><h3>" +
          esc(entryTitle(e)) +
          "</h3><p>" +
          esc(e.body || e.prompt || "") +
          "</p></button>",
      )
      .join("") +
    "</div>"
  );
}
export async function journalPage() {
  await lastWrite.catch(() => {});
  entries = (await data("entries")).sort((a, b) => b.updated - a.updated);
  return (
    pageTop("Journal", "A private place for the thoughts you want to keep.") +
    '<section class="journal-prompt"><div class="eyebrow">' +
    icon("feather") +
    " Daily reflection</div><h2>" +
    esc(dayPrompt()) +
    "</h2>" +
    button(
      "new-entry",
      "Write a reflection",
      "edit",
      "btn btn-dark",
      'data-prompt="today"',
    ) +
    "</section>" +
    section(
      "Your entries",
      button("new-entry", "New entry", "plus", "btn btn-dark btn-small"),
    ) +
    '<label class="search-field">' +
    icon("search") +
    '<input id="entry-search" type="search" placeholder="Search your journal" aria-label="Search entries" value="' +
    esc(query) +
    '"></label><div id="entry-list">' +
    entryList() +
    "</div>"
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "entry-search") {
    query = e.target.value;
    $("#entry-list").innerHTML = entryList();
  }
});
function editor(entry) {
  const active = { ...entry };
  draft = active;
  modal(
    "Journal entry",
    '<div class="dialog-top"><span class="eyebrow">' +
      icon("feather") +
      " Journal</span>" +
      closeBtn() +
      '</div><div class="editor-date">' +
      entryStamp(active) +
      "</div>" +
      (active.prompt
        ? '<div class="writing-prompt">' + esc(active.prompt) + "</div>"
        : "") +
      '<input id="entry-title" class="entry-title" placeholder="Untitled entry" aria-label="Entry title" maxlength="180" value="' +
      esc(active.title) +
      '"><textarea id="entry-body" aria-label="Journal text" placeholder="Start writing here…">' +
      esc(active.body) +
      '</textarea><div class="editor-footer"><span id="save-state" role="status">' +
      (active.updated
        ? "Saved on this device"
        : "Your words save as you write") +
      '</span><div class="button-row">' +
      (active.updated
        ? ib("delete-entry", "Delete entry", "trash", attrId(active.id))
        : "") +
      button("finish-writing", "Done", "check", "btn btn-dark btn-small") +
      "</div></div>",
    {
      className: "editor-dialog",
      onClose: () => {
        draft = null;
        if (route() === "journal" || route() === "calendar")
          lastWrite.then(refresh, () => {});
      },
    },
  );
  $("#entry-body").focus();
}
on("new-entry", (el) => {
  editor({
    id: uid(),
    created: Date.now(),
    day: el.dataset.day || dayKey(new Date()),
    updated: null,
    title: "",
    body: "",
    prompt: el.dataset.prompt === "today" ? dayPrompt() : "",
  });
});
on("edit-entry", async (el) => {
  const record = await data("entries", el.dataset.id);
  if (record) editor(record);
});
function persist() {
  if (!draft) return;
  draft.title = $("#entry-title").value;
  draft.body = $("#entry-body").value;
  if (!draft.updated && !draft.title.trim() && !draft.body.trim()) return;
  draft.updated = Date.now();
  const record = { ...draft };
  const status = $("#save-state");
  status.textContent = "Saving…";
  const write = put("entries", record);
  lastWrite = write;
  write.then(
    () => {
      if (lastWrite === write) status.textContent = "Saved on this device";
    },
    () => {
      status.textContent =
        "Could not save. Keep this page open and copy your words.";
    },
  );
}
document.addEventListener("input", (e) => {
  if (draft && ["entry-body", "entry-title"].includes(e.target.id)) persist();
});
on("finish-writing", async () => {
  await lastWrite;
  closeModal();
});
on("delete-entry", async (el) => {
  const id = el.dataset.id;
  await lastWrite;
  modal(
    "Delete entry?",
    dialogTop("Delete entry?") +
      '<p>This will permanently remove this entry from your journal on this device.</p><div class="button-row">' +
      button(
        "confirm-delete-entry",
        "Delete entry",
        "trash",
        "btn btn-dark",
        attrId(id),
      ) +
      button("edit-entry", "Keep writing", "", "btn btn-light", attrId(id)) +
      "</div>",
  );
});
on("confirm-delete-entry", async (el) => {
  await remove("entries", el.dataset.id);
  closeModal();
  refresh();
  notify("Entry deleted.");
});
on("export-entries", async () => {
  await lastWrite;
  const rows = (await data("entries")).sort((a, b) => a.created - b.created);
  if (!rows.length) {
    notify("Your journal has no entries to export yet.");
    return;
  }
  const text = rows
    .map((e) =>
      [
        entryTitle(e),
        entryStamp(e),
        e.prompt ? e.prompt + "\n" : "",
        e.body,
      ]
        .filter(Boolean)
        .join("\n\n"),
    )
    .join("\n\n────────────────────\n\n");
  await download(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
    "Stillroom journal.txt",
  );
  notify("Journal export started.");
});
