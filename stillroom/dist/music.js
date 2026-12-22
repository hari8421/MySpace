import {
  android,
  androidCommand,
  onAndroidFiles,
  selectedBlob,
} from "./android-files.js";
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
  option,
  closeModal,
  notify,
  pageTop,
  section,
  pref,
  savePref,
  data,
  transact,
  uid,
  refresh,
  go,
  formatTime,
} from "./core.js";
const sounds = [
  {
    id: "forest",
    title: "Forest rain",
    subtitle: "Gentle rainfall",
    file: "audio/forest-rain.m4a",
    art: "hero",
    duration: 48,
  },
  {
    id: "sea",
    title: "Shoreline",
    subtitle: "Slow ocean waves",
    file: "audio/shoreline.m4a",
    art: "meditate",
    duration: 40,
  },
  {
    id: "evening",
    title: "Evening drift",
    subtitle: "Ambient instrumental",
    file: "audio/evening-drift.m4a",
    art: "listen",
    duration: 64,
  },
  {
    id: "om",
    title: "Om chant",
    subtitle: "Synthesized mantra",
    keywords: "ohm aum",
    file: "audio/om-chant.m4a",
    art: "meditate",
    duration: 30,
  },
];
let search = "";
const audio = $("#audio");
let current = sounds[0],
  objectUrl,
  sequence = 0,
  queue = sounds.map((s) => s.id),
  tracks = [],
  collection = { order: [], lists: [] },
  selected,
  queueScope = null,
  importing = false;
function allSongs() {
  const ids = new Set(tracks.map((t) => t.id));
  const ordered = new Set(collection.order);
  return [
    ...collection.order.filter((id) => ids.has(id)),
    ...tracks.filter((t) => !ordered.has(t.id)).map((t) => t.id),
  ];
}
function currentList() {
  return collection.lists.find((l) => l.id === selected);
}
function songsIn(scope) {
  if (scope === "all") return allSongs();
  if (scope === "unfiled") {
    const filed = new Set(collection.lists.flatMap((list) => list.ids));
    return allSongs().filter((id) => !filed.has(id));
  }
  const list = collection.lists.find((item) => item.id === scope);
  const available = new Set(tracks.map((track) => track.id));
  return (list?.ids || []).filter((id) => available.has(id));
}
function syncPlayingPlaylist() {
  if (queueScope === null) return;
  const nextQueue = songsIn(queueScope);
  // Let a song finish if membership changes during playback, then continue in its playlist.
  if (!nextQueue.includes(current.id) && queue.includes(current.id)) {
    const successor = queue
      .slice(queue.indexOf(current.id) + 1)
      .find((id) => nextQueue.includes(id));
    const position = successor
      ? nextQueue.indexOf(successor)
      : nextQueue.length;
    nextQueue.splice(position, 0, current.id);
  }
  queue = nextQueue;
}
async function selectPlaylist(id) {
  search = "";
  selected = id;
  await savePref("active-playlist", id);
  refresh();
}
let trackIndex = new Map(sounds.map((t) => [t.id, t]));
const getTrack = (id) => trackIndex.get(id);
async function loadMusic() {
  [tracks, collection] = await Promise.all([
    data("songs"),
    pref("music-collection", { order: [], lists: [] }),
  ]);
  trackIndex = new Map([...sounds, ...tracks].map((t) => [t.id, t]));
  selected ??= await pref("active-playlist", "all");
  if (selected !== "all" && selected !== "unfiled" && !currentList())
    selected = "all";
  syncPlayingPlaylist();
}

// A practice borrows a library track, never the Listen queue or its playhead.
export function pauseMusic() {
  ++sequence;
  audio.pause();
}
export async function meditationTracks() {
  await loadMusic();
  return [...sounds, ...allSongs().map(getTrack)];
}
function matches(query, ...parts) {
  const text = parts.join(" ").normalize("NFC").toLocaleLowerCase();
  return query
    .trim()
    .normalize("NFC")
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export const matchesTrack = (track, query) =>
  matches(query, track.title, track.folder, track.subtitle, track.keywords);
function searchLibrary() {
  const lists = collection.lists.filter((l) => matches(search, l.name));
  const members = new Set(lists.flatMap((l) => l.ids));
  return {
    lists,
    songs: allSongs().filter(
      (id) => members.has(id) || matchesTrack(getTrack(id), search),
    ),
    soundscapes: sounds.filter((t) => matchesTrack(t, search)),
  };
}

async function changeCollection(stores, update) {
  await transact(["prefs", ...stores], (tables) => {
    const prefs = tables("prefs");
    const request = prefs.get("music-collection");
    request.onsuccess = () => {
      const latest = request.result?.value || { order: [], lists: [] };
      update(latest, tables);
      prefs.put({ id: "music-collection", value: latest });
      collection = latest;
    };
  });
}
function details(track) {
  return track.file ? "Soundscape" : track.folder || "Your music";
}
function cover(track) {
  return (
    '<span class="track-cover ' +
    (track.art ? "" : "personal-cover") +
    '">' +
    (track.art
      ? '<img src="art/' + track.art + '.webp" alt="">'
      : icon("note")) +
    "</span>"
  );
}
function isPlaying() {
  return !audio.paused && !audio.ended;
}
export function miniPlayer() {
  const playIcon = isPlaying() ? "pause" : "play",
    label = (isPlaying() ? "Pause " : "Play ") + current.title;
  $("#mini-player").innerHTML =
    '<div class="nav-caption">Ambient player</div><div class="mini-track"><a href="#music" aria-label="Open music player">' +
    cover(current) +
    '</a><a class="mini-label" href="#music"><strong>' +
    esc(current.title) +
    "</strong><small>" +
    esc(details(current)) +
    "</small></a>" +
    ib("toggle-audio", label, playIcon) +
    "</div>";
  document
    .querySelectorAll('[data-action="toggle-audio"].large-play')
    .forEach((b) => {
      b.innerHTML = icon(playIcon);
      b.setAttribute("aria-label", label);
    });
  document.querySelectorAll('[data-action="play-track"]').forEach((b) => {
    const active = b.dataset.id === current.id && isPlaying();
    b.innerHTML = icon(active ? "pause" : "play");
    b.setAttribute(
      "aria-label",
      (active ? "Pause " : "Play ") +
        (getTrack(b.dataset.id)?.title || "track"),
    );
  });
  const mt = document.querySelector(".mobile-sound");
  if (mt) {
    mt.hidden = !audio.getAttribute("src");
    mt.innerHTML = icon(playIcon);
    mt.setAttribute("aria-label", label);
  }
}
async function play(id, ids, toggle = true) {
  const t = getTrack(id);
  if (!t) return;
  const token = ++sequence;
  if (ids?.length) queue = ids.slice();
  if (current.id === id && audio.getAttribute("src") && !audio.error) {
    if (isPlaying() && toggle) {
      audio.pause();
      return;
    }
    if (!toggle) audio.currentTime = 0;
    await audio.play();
    return;
  }
  let src = t.file;
  if (!src) {
    const record = await data("audioFiles", id);
    if (!record) {
      notify("This audio file could not be found. Import it again.");
      return;
    }
    if (token !== sequence) return;
    src = URL.createObjectURL(record.blob);
  }
  audio.pause();
  const old = objectUrl;
  objectUrl = t.file ? null : src;
  current = t;
  audio.src = src;
  audio.loop = !!t.file;
  if (old) URL.revokeObjectURL(old);
  // Leave the search input and keyboard in place when the queue advances.
  const playerPanel = $(".full-player");
  if (playerPanel) playerPanel.outerHTML = player();
  miniPlayer();
  try {
    await audio.play();
  } catch (e) {
    if (e.name !== "AbortError")
      notify("This audio could not play. Try an MP3, M4A, or WAV file.");
  }
}
function advance(by) {
  const idx = queue.indexOf(current.id);
  if (!queue.length) return;
  const next = queue[(idx + by + queue.length) % queue.length];
  if (next === current.id && audio.ended) audio.currentTime = 0;
  return play(next, undefined, false);
}
on("toggle-audio", () => play(current.id));
on("next-track", () => advance(1));
on("prev-track", () => advance(-1));
on("play-track", (el) => {
  const id = el.dataset.id;
  if (search.trim()) {
    const { songs, soundscapes } = searchLibrary();
    queueScope = null;
    return play(id, getTrack(id).file ? soundscapes.map((s) => s.id) : songs);
  }
  queueScope = sounds.some((sound) => sound.id === id) ? null : selected;
  return play(
    id,
    queueScope === null ? sounds.map((sound) => sound.id) : songsIn(queueScope),
  );
});
on("play-matches", () => {
  const { songs } = searchLibrary();
  if (!songs.length) return;
  queueScope = null;
  return play(songs[0], songs, false);
});
on("play-playlist", () => {
  const ids = songsIn(selected);
  if (!ids.length) return;
  queueScope = selected;
  return play(ids[0], ids, false);
});
audio.addEventListener("play", miniPlayer);
audio.addEventListener("pause", miniPlayer);
audio.addEventListener("ended", () => {
  const i = queue.indexOf(current.id);
  if (i >= 0 && i < queue.length - 1)
    advance(1).catch(() => notify("Could not play the next track."));
  else miniPlayer();
});
audio.addEventListener("error", () =>
  notify("This audio file or format is unavailable on this device."),
);
function updateTime() {
  const range = $("#audio-time");
  if (!range) return;
  range.max = Number.isFinite(audio.duration)
    ? audio.duration
    : current.duration || 1;
  range.value = audio.currentTime;
  $("#audio-elapsed").textContent = formatTime(audio.currentTime);
  $("#audio-duration").textContent = audio.duration
    ? formatTime(audio.duration)
    : current.duration
      ? formatTime(current.duration)
      : "–:––";
}
audio.addEventListener("timeupdate", updateTime);
audio.addEventListener("loadedmetadata", updateTime);
document.addEventListener("input", (e) => {
  if (e.target.id === "audio-time" && Number.isFinite(audio.duration))
    audio.currentTime = Number(e.target.value);
  if (e.target.id === "audio-volume") audio.volume = Number(e.target.value);
});
function player() {
  return (
    '<div class="full-player">' +
    cover(current) +
    '<div class="full-player-content"><div class="eyebrow">Now selected</div><h2>' +
    esc(current.title) +
    "</h2><p>" +
    esc(details(current)) +
    '</p><div class="seek-row"><span id="audio-elapsed">' +
    formatTime(audio.currentTime) +
    '</span><input type="range" id="audio-time" aria-label="Playback position" step=".1" min="0" max="' +
    (audio.duration || current.duration || 1) +
    '" value="' +
    audio.currentTime +
    '"><span id="audio-duration">' +
    (audio.duration || current.duration
      ? formatTime(audio.duration || current.duration)
      : "–:––") +
    '</span></div><div class="transport">' +
    ib("prev-track", "Previous track", "back") +
    '<button class="large-play" data-action="toggle-audio" aria-label="' +
    (isPlaying() ? "Pause" : "Play") +
    " " +
    esc(current.title) +
    '">' +
    icon(isPlaying() ? "pause" : "play") +
    "</button>" +
    ib("next-track", "Next track", "skip") +
    '<label class="volume">' +
    icon("volume") +
    '<input id="audio-volume" type="range" aria-label="Volume" min="0" max="1" step=".05" value="' +
    audio.volume +
    '"></label></div></div></div>'
  );
}
function trackRow(t, i, ids) {
  const names =
    selected === "all" || search.trim()
      ? collection.lists
          .filter((list) => list.ids.includes(t.id))
          .map((list) => list.name)
      : [];
  const subtitle = names.length ? names.join(" · ") : t.folder || "Audio file";
  return (
    '<div class="track-row">' +
    ib(
      "play-track",
      "Play " + t.title,
      current.id === t.id && isPlaying() ? "pause" : "play",
      attrId(t.id),
    ) +
    '<div class="track-name"><strong>' +
    esc(t.title) +
    "</strong><small>" +
    esc(subtitle) +
    '</small></div><div class="row-actions">' +
    (search.trim()
      ? ""
      : ib(
          "move-up",
          "Move " + t.title + " up",
          "up",
          attrId(t.id) + (i === 0 ? " disabled" : ""),
        ) +
        ib(
          "move-down",
          "Move " + t.title + " down",
          "down",
          attrId(t.id) + (i === ids.length - 1 ? " disabled" : ""),
        )) +
    ib(
      "track-options",
      "Manage playlists for " + t.title,
      "list",
      attrId(t.id),
    ) +
    "</div></div>"
  );
}
function playlistCard(id, name, count, symbol) {
  const countLabel = count + (count === 1 ? " song" : " songs");
  return (
    '<button type="button" class="playlist-card" data-action="select-playlist" ' +
    attrId(id) +
    ' aria-pressed="' +
    (id === selected) +
    '"><span class="playlist-icon">' +
    icon(symbol) +
    '</span><span class="playlist-name"><strong>' +
    esc(name) +
    "</strong><small>" +
    countLabel +
    "</small></span></button>"
  );
}
function trackList(ids) {
  return (
    '<div class="list-panel">' +
    ids.map((id, i) => trackRow(getTrack(id), i, ids)).join("") +
    "</div>"
  );
}
function listCard(list) {
  return playlistCard(list.id, list.name, songsIn(list.id).length, "list");
}
function searchResults() {
  const { lists, songs, soundscapes } = searchLibrary();
  if (!lists.length && !songs.length && !soundscapes.length)
    return (
      '<div class="empty" role="status"><span class="empty-mark">' +
      icon("search") +
      "</span><h3>No matches</h3><p>Try a different song, folder, playlist or soundscape.</p>" +
      button("clear-music-search", "Clear search", "", "text-btn") +
      "</div>"
    );
  return (
    (lists.length
      ? section("Playlists") +
        '<div class="playlist-grid">' +
        lists.map(listCard).join("") +
        "</div>"
      : "") +
    (songs.length
      ? section(
          songs.length + (songs.length === 1 ? " song" : " songs"),
          button(
            "play-matches",
            "Play results",
            "play",
            "btn btn-dark btn-small",
          ),
        ) + trackList(songs)
      : "") +
    (soundscapes.length ? soundTiles(soundscapes) : "")
  );
}
function library() {
  if (search.trim()) return searchResults();
  const list = currentList();
  const ids = songsIn(selected);
  const title =
    list?.name || (selected === "unfiled" ? "Unfiled songs" : "All songs");
  const plays = ids.length
    ? button(
        "play-playlist",
        list ? "Play playlist" : "Play all",
        "play",
        "btn btn-dark btn-small",
      )
    : "";
  const cards = [
    playlistCard("all", "All songs", allSongs().length, "note"),
    playlistCard(
      "unfiled",
      "Unfiled songs",
      songsIn("unfiled").length,
      "folder",
    ),
    ...collection.lists.map(listCard),
  ];
  const emptyMessage = list
    ? "Choose songs from your library or import music directly into this playlist."
    : selected === "unfiled"
      ? "Songs that haven’t been added to a playlist appear here."
      : "Choose a music folder or add individual audio files to build your library.";
  return (
    section(
      "Your playlists",
      button("playlist-new", "New playlist", "plus", "btn btn-small btn-light"),
    ) +
    '<div class="playlist-grid" role="group" aria-label="Browse playlists">' +
    cards.join("") +
    "</div>" +
    '<section class="playlist-songs" aria-label="Selected songs">' +
    section(title, plays) +
    '<div class="library-toolbar"><div class="button-row">' +
    (list
      ? button(
          "playlist-pick",
          "Choose songs",
          "list",
          "btn btn-light btn-small",
        )
      : "") +
    button(
      "import-folder",
      "Import folder",
      "folder",
      "btn btn-light btn-small",
    ) +
    button("import-tracks", "Add files", "plus", "btn btn-light btn-small") +
    "</div></div>" +
    (ids.length
      ? trackList(ids)
      : '<div class="empty"><span class="empty-mark">' +
        icon("headphones") +
        "</span><p>" +
        emptyMessage +
        "</p></div>") +
    "</section>" +
    soundTiles(sounds)
  );
}
function soundTiles(items) {
  return (
    section("Soundscapes") +
    '<div class="sounds-grid">' +
    items
      .map(
        (t) =>
          '<div class="sound-tile">' +
          cover(t) +
          "<span><strong>" +
          t.title +
          "</strong><small>" +
          t.subtitle +
          "</small></span>" +
          ib(
            "play-track",
            "Play " + t.title,
            current.id === t.id && isPlaying() ? "pause" : "play",
            attrId(t.id),
          ) +
          "</div>",
      )
      .join("") +
    "</div>"
  );
}
export async function musicPage() {
  await loadMusic();
  return (
    pageTop("Listen", "Play a soundscape or make space for your own music.") +
    '<label class="search-field music-search">' +
    icon("search") +
    '<input id="music-search" type="search" aria-label="Search music" autocomplete="off" ' +
    'placeholder="Search music and playlists" value="' +
    esc(search) +
    '"></label>' +
    player() +
    '<div id="music-library">' +
    library() +
    "</div>"
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "music-search") return;
  search = e.target.value;
  $("#music-library").innerHTML = library();
});
on("clear-music-search", () => {
  search = $("#music-search").value = "";
  $("#music-library").innerHTML = library();
  $("#music-search").focus();
});
on("select-playlist", (el) => selectPlaylist(el.dataset.id));
on("import-folder", () => {
  closeModal();
  if (android) return androidCommand("folder");
  const input = $("#music-folder");
  if (!("webkitdirectory" in input)) {
    notify("This browser supports choosing individual audio files.");
    $("#music-files").click();
  } else input.click();
});
on("import-tracks", () => {
  closeModal();
  if (android) return androidCommand("songs");
  $("#music-files").click();
});
async function importMusic(files, forPractice = false) {
  if (importing) {
    notify("Please wait for the current import.");
    return;
  }
  importing = true;
  try {
    await loadMusic();
    const accepted = files.filter(
      (f) =>
        f.type.startsWith("audio/") ||
        /\.(mp3|wav|m4a|aac|flac|ogg|opus|aif|aiff|alac|weba)$/i.test(f.name),
    );
    if (!accepted.length) {
      notify("Choose a folder containing audio, or select audio files.");
      return;
    }
    const existing = new Map(tracks.map((t) => [t.key, t.id]));
    const existingIds = new Set();
    let count = 0,
      importedId;
    // A recording added from Meditate belongs to the library, never to a
    // playlist the user happened to browse earlier.
    const targetId = forPractice ? "all" : selected;
    for (const f of accepted) {
      const filename = f.webkitRelativePath || f.name,
        key = [filename, f.size, f.lastModified].join("|");
      if (existing.has(key)) {
        importedId = existing.get(key);
        existingIds.add(importedId);
        continue;
      }
      const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(key),
      );
      const id = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join(""),
        track = {
          id,
          key,
          title: f.name.replace(/\.[^.]+$/, ""),
          folder:
            f.webkitRelativePath?.split("/").slice(0, -1).join(" / ") ||
            "Your music",
        };
      const blob = await selectedBlob(f);
      await changeCollection(["songs", "audioFiles"], (latest, s) => {
        s("songs").put(track);
        s("audioFiles").put({ id, blob });
        if (!latest.order.includes(id)) latest.order.push(id);
        const target = latest.lists.find((l) => l.id === targetId);
        if (target && !target.ids.includes(id)) target.ids.push(id);
      });
      importedId = id;
      existing.set(key, id);
      count++;
    }
    let linked = 0;
    if (existingIds.size && targetId !== "all" && targetId !== "unfiled") {
      await changeCollection([], (latest) => {
        const target = latest.lists.find((l) => l.id === targetId);
        if (!target) return;
        for (const id of existingIds) {
          if (latest.order.includes(id) && !target.ids.includes(id)) {
            target.ids.push(id);
            linked++;
          }
        }
      });
    }
    if (forPractice) {
      return importedId;
    }
    search = "";
    go("music");
    notify(
      linked
        ? "Added " +
            (linked + count) +
            (linked + count === 1 ? " song" : " songs") +
            " to the playlist."
        : count
          ? "Imported " + count + " " + (count === 1 ? "song" : "songs") + "."
          : "These songs are already in your library.",
    );
  } catch (e) {
    if (!forPractice) go("music");
    notify(
      e.name === "QuotaExceededError"
        ? "Device storage is full. Songs already saved are in your library."
        : "Import stopped. Songs already saved are in your library.",
    );
  } finally {
    importing = false;
  }
}
export async function addMeditationTrack(file) {
  return importMusic([file], true);
}
onAndroidFiles("songs", importMusic);
for (const id of ["music-files", "music-folder"])
  $("#" + id).addEventListener("change", (e) => {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (files.length) importMusic(files);
  });
on("playlist-new", (el) => {
  const song = el.dataset.id;
  modal(
    "New playlist",
    dialogTop("New playlist") +
      '<form id="playlist-form"><label class="field">Playlist name<input name="name" maxlength="80" required placeholder="e.g. Quiet evenings" autocomplete="off"></label><button class="btn btn-dark" type="submit">Create playlist</button></form>',
  );
  $("#playlist-form").onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim();
    if (!name) return;
    const list = { id: uid(), name, ids: [] };
    await changeCollection([], (latest) => {
      if (song && latest.order.includes(song)) list.ids.push(song);
      latest.lists.push(list);
    });
    closeModal();
    await selectPlaylist(list.id);
  };
});
on("playlist-pick", () => {
  const l = currentList();
  modal(
    "Choose songs",
    dialogTop("Choose songs") +
      '<div class="check-list">' +
      (allSongs()
        .map(
          (id) =>
            '<label><input type="checkbox" name="song-choice" value="' +
            id +
            '" ' +
            (l.ids.includes(id) ? "checked" : "") +
            ">" +
            esc(getTrack(id).title) +
            "</label>",
        )
        .join("") || "<p>Import songs into your library first.</p>") +
      "</div>" +
      button("save-choices", "Save selection", "check", "btn btn-dark"),
  );
});
on("save-choices", async () => {
  const l = currentList();
  const choices = Array.from(document.querySelectorAll('[name="song-choice"]'));
  const changes = choices.filter(
    (input) => input.checked !== input.defaultChecked,
  );
  await changeCollection([], (latest) => {
    const list = latest.lists.find((item) => item.id === l.id);
    if (!list) return;
    for (const input of changes) {
      const id = input.value;
      if (!input.checked)
        list.ids = list.ids.filter((trackId) => trackId !== id);
      else if (latest.order.includes(id) && !list.ids.includes(id))
        list.ids.push(id);
    }
  });
  closeModal();
  refresh();
});
for (const [name, by] of [
  ["move-up", -1],
  ["move-down", 1],
])
  on(name, async (el) => {
    const id = el.dataset.id,
      scope = selected;
    await changeCollection([], (latest) => {
      const storedOrder =
        scope === "all" || scope === "unfiled"
          ? latest.order
          : latest.lists.find((l) => l.id === scope)?.ids;
      if (!storedOrder) return;
      const filed = new Set(latest.lists.flatMap((l) => l.ids));
      const visible =
        scope === "unfiled"
          ? storedOrder.filter((trackId) => !filed.has(trackId))
          : storedOrder;
      const position = visible.indexOf(id);
      const neighbor = visible[position + by];
      if (position < 0 || !neighbor) return;
      const from = storedOrder.indexOf(id),
        to = storedOrder.indexOf(neighbor);
      [storedOrder[from], storedOrder[to]] = [
        storedOrder[to],
        storedOrder[from],
      ];
    });
    refresh();
  });
on("track-options", (el) => {
  const id = el.dataset.id;
  const choices = collection.lists
    .map(
      (list) =>
        '<label><input type="checkbox" name="playlist-membership" value="' +
        esc(list.id) +
        '" ' +
        (list.ids.includes(id) ? "checked" : "") +
        ">" +
        esc(list.name) +
        "</label>",
    )
    .join("");
  modal(
    "Manage playlists",
    dialogTop(getTrack(id).title) +
      (choices
        ? '<p class="muted">Include this song in</p><div class="check-list">' +
          choices +
          "</div>" +
          button(
            "save-memberships",
            "Save playlists",
            "check",
            "btn btn-dark",
            attrId(id),
          )
        : "") +
      option(
        "playlist-new",
        "New playlist with this song",
        "Create a playlist containing this song.",
        "plus",
        attrId(id),
      ) +
      option(
        "remove-track",
        "Remove from library",
        "Delete the imported copy from this device.",
        "trash",
        attrId(id),
      ),
  );
});
on("save-memberships", async (el) => {
  const id = el.dataset.id;
  const inputs = Array.from(
    document.querySelectorAll('[name="playlist-membership"]'),
  );
  const changes = new Map(
    inputs
      .filter((input) => input.checked !== input.defaultChecked)
      .map((input) => [input.value, input.checked]),
  );
  await changeCollection([], (latest) => {
    if (!latest.order.includes(id)) return;
    for (const list of latest.lists) {
      if (!changes.has(list.id)) continue;
      if (!changes.get(list.id))
        list.ids = list.ids.filter((trackId) => trackId !== id);
      else if (!list.ids.includes(id)) list.ids.push(id);
    }
  });
  closeModal();
  refresh();
  notify("Playlist membership saved.");
});
on("remove-track", async (el) => {
  const id = el.dataset.id;
  modal(
    "Remove song?",
    dialogTop("Remove song?") +
      "<p>Remove “" +
      esc(getTrack(id).title) +
      '” from your library and playlists? Your original file stays on your device.</p><div class="button-row">' +
      button(
        "confirm-remove-track",
        "Remove song",
        "trash",
        "btn btn-dark",
        attrId(id),
      ) +
      button("close", "Cancel", "", "btn btn-light") +
      "</div>",
  );
});
on("confirm-remove-track", async (el) => {
  const id = el.dataset.id;
  await changeCollection(["songs", "audioFiles"], (latest, s) => {
    latest.order = latest.order.filter((x) => x !== id);
    latest.lists.forEach((l) => (l.ids = l.ids.filter((x) => x !== id)));
    s("songs").delete(id);
    s("audioFiles").delete(id);
    const prefs = s("prefs");
    const practiceTrack = prefs.get("meditation-track");
    practiceTrack.onsuccess = () => {
      if (practiceTrack.result?.value === id)
        prefs.put({ id: "meditation-track", value: "silent" });
    };
  });
  queue = queue.filter((x) => x !== id);
  if (current.id === id) {
    ++sequence;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    current = sounds[0];
    queueScope = null;
    queue = sounds.map((t) => t.id);
    miniPlayer();
  }
  closeModal();
  refresh();
});
