import { android, androidCommand, onAndroidFiles, selectedBlob } from "./android-files.js";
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
  pref,
  savePref,
  put,
  data,
  uid,
  refresh,
  go,
  route,
  download,
} from "./core.js";
const catalog = () => window.BOOK_CATALOG || [];
const languages = { ml: "മലയാളം", en: "English", other: "Other" };
let filter = "all",
  library = [],
  reader = null;
function bookCard(b, i) {
  const id = attrId(b.id),
    progress = b.place?.page > 0 ? "Continue reading" : "Read book";
  return (
    '<article class="book-card"><div class="book-cover color-' +
    (i % 4) +
    '"><span>' +
    icon("book") +
    '</span><strong lang="' +
    esc(b.language) +
    '">' +
    esc(b.title) +
    '</strong><i></i></div><div class="book-info"><div class="eyebrow">' +
    esc(languages[b.language] || "Your book") +
    '</div><h3 lang="' +
    esc(b.language) +
    '">' +
    esc(b.title) +
    "</h3><small>" +
    esc(b.author || "Your library") +
    '</small><div class="book-actions">' +
    button("open-book", progress, "book", "btn btn-light btn-small", id) +
    ib("book-info", "Book details and download", "download", id) +
    "</div></div></article>"
  );
}
export async function booksPage() {
  const custom = await data("books");
  library = await Promise.all(
    [...catalog(), ...custom].map(async (b) => ({
      ...b,
      place: await pref("place-" + b.id, null),
    })),
  );
  const selected = library.filter(
    (b) =>
      filter === "all" ||
      (filter === "yours" ? b.imported : b.language === filter),
  );
  return (
    pageTop(
      "Read",
      "Keep a bookshelf in Malayalam, English, and the languages you love.",
    ) +
    section(
      "Your bookshelf",
      button("import-books", "Add books", "plus", "btn btn-dark btn-small"),
    ) +
    '<div class="filters" aria-label="Filter books">' +
    [
      ["all", "All books"],
      ["ml", "മലയാളം"],
      ["en", "English"],
      ["yours", "Your imports"],
    ]
      .map(
        ([id, t]) =>
          '<button class="chip ' +
          (id === filter ? "selected" : "") +
          '" data-action="filter-books" data-id="' +
          id +
          '" aria-pressed="' +
          (id === filter) +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</div>" +
    (selected.length
      ? '<div class="books-grid">' + selected.map(bookCard).join("") + "</div>"
      : '<div class="empty"><span class="empty-mark">' +
        icon("book") +
        "</span><h3>Your shelf is ready</h3><p>Add an EPUB or text file to read it here.</p></div>") +
    section("Find free books") +
    '<div class="source-grid">' +
    (window.BOOK_SOURCES || [])
      .map(
        (s) =>
          '<a class="source-card" target="_blank" rel="noopener noreferrer" href="' +
          esc(s.url) +
          '"><span class="option-icon">' +
          icon("book") +
          "</span><span><strong>" +
          esc(s.title) +
          "</strong><small>" +
          esc(languages[s.language] || "Free library") +
          "</small></span>" +
          icon("external") +
          "</a>",
      )
      .join("") +
    '</div><p class="small-note">Download a DRM-free EPUB or TXT from a collection, then choose Add books.</p>'
  );
}
on("filter-books", (el) => {
  filter = el.dataset.id;
  refresh();
});
const byId = (id) => library.find((b) => b.id === id);
async function bookText(b) {
  if (b.imported) return b.text;
  const r = await fetch(b.file);
  if (!r.ok)
    throw new Error("This book could not be opened. Reconnect and try again.");
  return r.text();
}
on("book-info", (el) => {
  const b = byId(el.dataset.id);
  if (!b) return;
  modal(
    b.title,
    dialogTop(b.title) +
      '<p class="muted">' +
      esc(b.author || "Personal import") +
      " · " +
      esc(languages[b.language] || "Other") +
      "</p>" +
      (b.description ? "<p>" + esc(b.description) + "</p>" : "") +
      (b.source
        ? '<p class="book-source"><a href="' +
          esc(b.source) +
          '" target="_blank" rel="noopener noreferrer">Source edition ' +
          icon("external") +
          "</a></p>"
        : "") +
      (b.license
        ? '<p class="small-note">' +
          (b.licenseUrl
            ? '<a href="' +
              esc(b.licenseUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(b.license) +
              "</a>"
            : esc(b.license)) +
          "</p>"
        : "") +
      button(
        "download-text",
        "Download text",
        "download",
        "btn btn-dark",
        attrId(b.id),
      ),
  );
});
on("download-text", async (el) => {
  const b = byId(el.dataset.id);
  await download(
    new Blob([await bookText(b)], { type: "text/plain;charset=utf-8" }),
    b.title + ".txt",
  );
  notify("Book download started.");
});
function paginate(text) {
  const pages = [];
  let page = "";
  for (const line of text.replace(/\r\n?/g, "\n").trim().split("\n")) {
    if (!line.trim()) {
      if (page && !page.endsWith("\n\n")) page += "\n";
      continue;
    }
    for (const word of line.trimEnd().split(/\s+/)) {
      if (page.length + word.length > 1250 && page.trim()) {
        pages.push(page.trim());
        page = "";
      }
      page += (page && !page.endsWith("\n") ? " " : "") + word;
    }
    page += "\n";
  }
  if (page.trim()) pages.push(page.trim());
  return pages;
}
function readingPage() {
  const { book: b, pages, page, size, night, mark } = reader;
  $("#dialog").className = "reader-dialog" + (night ? " reader-night" : "");
  $("#reader-controls").innerHTML =
    ib("smaller-type", "Decrease font size", "", size <= 16 ? "disabled" : "") +
    ib("bigger-type", "Increase font size", "", size >= 32 ? "disabled" : "") +
    ib(
      "reader-night",
      night ? "Use light theme" : "Use dark theme",
      night ? "sun" : "moon",
    ) +
    ib(
      "bookmark",
      mark === page ? "Remove bookmark" : "Bookmark this page",
      "bookmark",
      'aria-pressed="' + (mark === page) + '"',
    ) +
    (mark !== null && mark !== page
      ? button("go-bookmark", "Go to bookmark", "", "text-btn")
      : "");
  $('#reader-controls [data-action="smaller-type"]').textContent = "A−";
  $('#reader-controls [data-action="bigger-type"]').textContent = "A+";
  const content = $("#reader-text");
  content.lang = b.language;
  content.style.fontSize = size + "px";
  content.textContent = pages[page];
  content.scrollTop = 0;
  $("#reader-status").textContent =
    "Page " + (page + 1) + " of " + pages.length;
  $("#page-back").disabled = page === 0;
  $("#page-next").disabled = page === pages.length - 1;
  const r = $("#book-location");
  r.max = pages.length;
  r.value = page + 1;
  r.setAttribute(
    "aria-valuetext",
    "Page " + (page + 1) + " of " + pages.length,
  );
}
async function savePosition() {
  if (reader)
    await savePref("place-" + reader.book.id, {
      page: reader.page,
      mark: reader.mark,
    });
}
on("open-book", async (el) => {
  const b = byId(el.dataset.id);
  if (!b) return;
  let text = await bookText(b);
  if (b.edition === "gutenberg") {
    // Downloads keep the complete source edition, including its license.
    text = text
      .replace(
        /^[\s\S]*?^\*\*\* START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*$/im,
        "",
      )
      .replace(
        /^\*\*\* END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[\s\S]*$/im,
        "",
      )
      .replace(/\r\n/g, "\n")
      .replace(/(\S)\n(?=\S)/g, "$1 ");
  }
  const pages = paginate(text);
  if (!pages.length) throw new Error("This book has no readable text.");
  const opts = await pref("reader-style", { size: 21, night: false }),
    place = await pref("place-" + b.id, { page: 0, mark: null });
  reader = {
    book: b,
    pages,
    page: Math.max(0, Math.min(place.page || 0, pages.length - 1)),
    mark: place.mark ?? null,
    ...opts,
  };
  modal(
    b.title,
    '<div class="reader-heading"><div><div class="eyebrow">Stillroom reader</div><h2>' +
      esc(b.title) +
      "</h2><small>" +
      esc(b.author || "Personal import") +
      "</small></div>" +
      closeBtn() +
      '</div><div id="reader-controls"></div><article id="reader-text" tabindex="0"></article><footer class="reader-footer"><input id="book-location" type="range" aria-label="Book location" min="1" step="1"><div>' +
      ib("previous-page", "Previous page", "prev", 'id="page-back"') +
      '<span id="reader-status" aria-live="polite"></span>' +
      ib("next-page", "Next page", "chevron", 'id="page-next"') +
      "</div></footer>",
    {
      className: "reader-dialog",
      onClose: () => {
        reader = null;
        if (route() === "books") refresh();
      },
    },
  );
  readingPage();
});
async function turnPage(page) {
  if (!reader) return;
  reader.page = Math.max(0, Math.min(page, reader.pages.length - 1));
  readingPage();
  await savePosition();
}
on("next-page", () => turnPage(reader.page + 1));
on("previous-page", () => turnPage(reader.page - 1));
on("go-bookmark", () => turnPage(reader.mark));
on("bookmark", async () => {
  reader.mark = reader.mark === reader.page ? null : reader.page;
  readingPage();
  await savePosition();
});
for (const [action, diff] of [
  ["smaller-type", -2],
  ["bigger-type", 2],
  ["reader-night", 0],
])
  on(action, async () => {
    if (diff) reader.size = Math.max(16, Math.min(32, reader.size + diff));
    else reader.night = !reader.night;
    readingPage();
    await savePref("reader-style", { size: reader.size, night: reader.night });
  });
document.addEventListener("keydown", (e) => {
  if (!reader || e.target.matches("input")) return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    turnPage(reader.page + (e.key === "ArrowRight" ? 1 : -1));
  }
});
document.addEventListener("change", (e) => {
  if (reader && e.target.id === "book-location")
    turnPage(Number(e.target.value) - 1);
});
function xml(text) {
  return new DOMParser().parseFromString(text, "application/xml");
}
function nodes(doc, name) {
  return Array.from(doc.getElementsByTagNameNS("*", name));
}
function innerText(markup) {
  const doc = xml(markup);
  let root = nodes(doc, "body")[0];
  if (!root) {
    const template = document.createElement("template");
    template.innerHTML = markup;
    root = template.content;
  }
  const lines = [];
  const blocks = new Set([
    "p",
    "div",
    "br",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "section",
    "tr",
    "blockquote",
    "hr",
  ]);
  const ignore = new Set([
    "script",
    "style",
    "noscript",
    "head",
    "svg",
    "iframe",
    "object",
    "audio",
    "video",
    "template",
  ]);
  function visit(n) {
    if (n.nodeType === 3 || n.nodeType === 4) {
      lines.push(n.nodeValue.replace(/\s+/g, " "));
      return;
    }
    if (ignore.has(n.localName)) return;
    if (blocks.has(n.localName)) lines.push("\n");
    for (const c of n.childNodes) visit(c);
    if (blocks.has(n.localName)) lines.push("\n");
  }
  visit(root);
  return lines
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
async function epub(file) {
  if (!window.JSZip)
    throw new Error(
      "The EPUB reader could not load. Reopen Stillroom and try again.",
    );
  const zip = await window.JSZip.loadAsync(file);
  let expanded = 0;
  async function readEntry(path) {
    const entry = zip.file(path);
    if (!entry) throw new Error("This EPUB is missing part of its contents.");
    expanded += entry._data?.uncompressedSize || 0;
    if (expanded > 64 * 1024 * 1024)
      throw new Error("The EPUB text is too large to open on this device.");
    return entry.async("string");
  }
  const container = xml(await readEntry("META-INF/container.xml")),
    root = nodes(container, "rootfile")[0]?.getAttribute("full-path");
  if (!root) throw new Error("Choose a valid DRM-free EPUB.");
  const pkg = xml(await readEntry(root)),
    manifest = new Map(
      nodes(pkg, "item").map((n) => [n.getAttribute("id"), n]),
    );
  const base = new URL(
    root.split("/").map(encodeURIComponent).join("/"),
    "https://book.invalid/",
  );
  const chapters = [];
  for (const ref of nodes(pkg, "itemref")) {
    const item = manifest.get(ref.getAttribute("idref")),
      href = item?.getAttribute("href");
    if (!href || !/(html|xml)/.test(item.getAttribute("media-type") || ""))
      continue;
    const path = new URL(href, base);
    if (path.origin !== base.origin) continue;
    const words = innerText(
      await readEntry(decodeURIComponent(path.pathname.slice(1))),
    );
    if (words) chapters.push(words);
  }
  if (!chapters.length)
    throw new Error(
      "This EPUB has no readable text. Choose a DRM-free text edition.",
    );
  return {
    title: nodes(pkg, "title")[0]?.textContent?.trim(),
    author: nodes(pkg, "creator")[0]?.textContent?.trim(),
    language: nodes(pkg, "language")[0]?.textContent?.trim().slice(0, 2),
    text: chapters.join("\n\n"),
  };
}
on("import-books", () => {
  closeModal();
  if (android) return androidCommand("books");
  $("#book-files").click();
});
$("#book-files").addEventListener("change", async (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  await importBooks(files);
});
onAndroidFiles("books", importBooks);
async function importBooks(files) {
  if (!files.length) return;
  let count = 0,
    skipped = 0;
  const issues = [];
  try {
    const known = new Set((await data("books")).map((b) => b.key));
    for (const file of files) {
      try {
        const key = [file.name, file.size, file.lastModified].join("|");
        if (known.has(key)) {
          skipped++;
          continue;
        }
        if (file.size > 64 * 1024 * 1024)
          throw new Error("Choose a file smaller than 64 MB.");
        let result;
        if (/\.epub$/i.test(file.name)) result = await epub(await selectedBlob(file));
        else if (/\.txt$/i.test(file.name) || file.type === "text/plain")
          result = { text: (await (await selectedBlob(file)).text()).replace(/^\uFEFF/, "") };
        else throw new Error("Choose an EPUB or TXT file.");
        if (!result.text.trim()) throw new Error("The book is empty.");
        result.language =
          result.language ||
          (/[\u0D00-\u0D7F]/.test(result.text) ? "ml" : "en");
        await put("books", {
          ...result,
          title: result.title || file.name.replace(/\.[^.]+$/, ""),
          author: result.author || "Personal import",
          id: uid(),
          key,
          imported: true,
        });
        known.add(key);
        count++;
      } catch (error) {
        issues.push(file.name + " — " + error.message);
      }
    }
  } catch (error) {
    issues.push(error.message);
  }
  filter = "yours";
  go("books");
  if (issues.length)
    modal(
      "Book import",
      dialogTop("Book import") +
        "<p>Added " +
        count +
        " books.</p>" +
        issues.map((x) => "<p>" + esc(x) + "</p>").join("") +
        button("close", "Done", "", "btn btn-dark"),
    );
  else
    notify(
      count
        ? "Added " +
            count +
            " " +
            (count === 1 ? "book" : "books") +
            " to your shelf."
        : skipped
          ? "These books are already on your shelf."
          : "No books added.",
    );
}
