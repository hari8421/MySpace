import { android, androidCommand, onAndroidFiles } from "./android-files.js";
import {
  $,
  icon,
  button,
  on,
  modal,
  closeBtn,
  section,
  pageTop,
  attrId,
  esc,
  formatTime,
  closeModal,
  dialogTop,
  notify,
  data,
  pref,
  savePref,
  refresh,
  route,
} from "./core.js";

import {
  addMeditationTrack,
  matchesTrack,
  meditationTracks,
  pauseMusic,
} from "./music.js";

const practices = [
  {
    id: "mountain",
    title: "Mountain stillness",
    type: "Breathing meditation",
    minutes: 5,
    art: "hero",
    symbol: "sunrise",
    intro: "Let your shoulders settle. Find a comfortable, easy breath.",
    instructions: [
      "Notice where your body meets the ground.",
      "Picture a mountain rising quietly beside a lake.",
      "When your attention wanders, return to the next breath.",
    ],
  },
  {
    id: "ground",
    title: "Here and now",
    type: "Sensory grounding",
    minutes: 3,
    art: "meditate",
    symbol: "leaf",
    intro: "Sit comfortably and notice the space around you.",
    instructions: [
      "Find three colors in the room. Take your time with each one.",
      "Listen for one sound nearby, then one farther away.",
      "Notice the texture beneath your fingertips.",
      "Let your eyes rest on one familiar detail.",
    ],
  },
  {
    id: "body",
    title: "Unwind slowly",
    type: "Body scan",
    minutes: 8,
    art: "journal",
    symbol: "moon",
    intro: "Rest your hands and let your breathing find its own rhythm.",
    instructions: [
      "Feel the weight of your feet and the support beneath them.",
      "Bring your attention to your legs and hips.",
      "Follow the rise and fall of your chest.",
      "Notice your hands and let your shoulders soften.",
      "Relax your jaw. Allow your whole body to rest.",
    ],
  },
  {
    id: "kind",
    title: "A little kindness",
    type: "Loving-kindness",
    minutes: 4,
    art: "read",
    symbol: "sun",
    intro:
      "Find a comfortable posture. Bring to mind a small moment of warmth.",
    instructions: [
      "Silently say: may I find a little ease today.",
      "Picture someone you care about. Wish them a peaceful moment.",
      "Let that same wish extend to someone you passed today.",
      "Rest for a moment in that feeling of goodwill.",
    ],
  },
];
const lengths = [1, 3, 5, 10, 15, 20, 30, 45, 60];

function timedPractice(track, minutes) {
  const om = track?.id === "om";
  return {
    id: "timed",
    title: om
      ? "Om meditation"
      : track
        ? "Music meditation"
        : "Silent meditation",
    type: "Timed practice",
    minutes,
    intro: om
      ? "Listen to the hum or softly chant along."
      : track
        ? "Let your attention settle on the sound."
        : "Let your breath find a natural rhythm.",
    instructions: om
      ? [
          "Follow the sound of Om as it softens into a hum.",
          "Notice the silence between each repetition.",
          "Let the sound fade. Rest your attention on your breath.",
        ]
      : [
          "Notice the rise and fall of your breath.",
          "If your mind wanders, gently return your attention to this moment.",
        ],
  };
}

async function practiceSettings() {
  const [tracks, selected, duration, guided] = await Promise.all([
    meditationTracks(),
    pref("meditation-track", "om"),
    pref("meditation-minutes", 5),
    pref("meditation-guided", false),
  ]);
  const track = tracks.find((t) => t.id === selected);
  const minutes = lengths.includes(duration) ? duration : 5;
  return { tracks, track, minutes, guided };
}

export async function meditatePage() {
  const { track, minutes, guided } = await practiceSettings();
  const timed = timedPractice(track, minutes);
  const durations = lengths
    .map(
      (m) =>
        `<option value="${m}" ${minutes === m ? "selected" : ""}>${m} min</option>`,
    )
    .join("");
  return (
    pageTop(
      "Meditate",
      "Choose a sound and a timer, or follow a guided practice.",
    ) +
    `<section class="feature timed-practice"><div class="feature-copy">
      <div class="eyebrow"><span class="feature-line"></span>Timed practice</div>
      <h2>${timed.title}</h2><p>${timed.intro}</p>
      <div class="feature-actions">
        ${button("practice", "Begin practice", "play", "btn btn-dark", attrId("timed"))}
        <label class="select-wrap">
          <select id="practice-minutes" aria-label="Practice duration">${durations}</select>
          ${icon("down")}
        </label>
      </div>
    </div></section>` +
    section(
      "Meditation track",
      button(
        "add-practice-track",
        "Add track",
        "plus",
        "btn btn-light btn-small",
      ),
    ) +
    `<div class="list-panel">
      <button class="practice-row track-picker" data-action="pick-practice-track" aria-label="Choose meditation track">
        <span class="option-icon">${icon(track ? "waves" : "lotus")}</span>
        <span><strong>${esc(track?.title || "Silence")}</strong>
          <small>${track ? esc(track.subtitle || "Your music") + " · Loops during practice" : "Practice without music"}</small>
        </span><span class="change-track">Change ${icon("chevron")}</span>
      </button>
      ${
        track
          ? `<label class="guided-setting"><input type="checkbox" id="guided-track" ${guided ? "checked" : ""}>
        Use this track in guided practices too</label>`
          : ""
      }
    </div>` +
    section("Guided practices") +
    '<div class="practice-list">' +
    practices
      .map(
        (p) =>
          '<button class="practice-row" data-action="practice" ' +
          attrId(p.id) +
          '><img src="art/' +
          p.art +
          '.webp" alt=""><span><strong>' +
          p.title +
          "</strong><small>" +
          p.type +
          '</small></span><span class="duration">' +
          icon("clock") +
          p.minutes +
          ' min</span><span class="round-play">' +
          icon("play") +
          "</span></button>",
      )
      .join("") +
    "</div>"
  );
}
document.addEventListener("change", async (e) => {
  const input = e.target;
  if (input.id !== "practice-minutes" && input.id !== "guided-track") return;
  input.setAttribute("aria-busy", "true");
  try {
    if (input.id === "practice-minutes")
      await savePref("meditation-minutes", Number(input.value));
    else await savePref("meditation-guided", input.checked);
  } catch {
    notify("Could not save your practice settings.");
    refresh();
  } finally {
    input.removeAttribute("aria-busy");
  }
});

on("pick-practice-track", async (el) => {
  const { tracks, track } = await practiceSettings();
  if (!el.isConnected) return;
  const choices = [
    { id: "silent", title: "Silence", subtitle: "No background audio" },
    ...tracks,
  ];
  const current = track?.id || "silent";
  function options(query) {
    return (
      choices
        .filter((t) => matchesTrack(t, query))
        .map(
          (t) =>
            `<button class="menu-option" data-action="set-practice-track" ${attrId(t.id)} aria-pressed="${current === t.id}">
        <span class="option-icon">${icon(t.id === "silent" ? "lotus" : t.file ? "waves" : "note")}</span>
        <span><strong>${esc(t.title)}</strong><small>${esc(t.subtitle || t.folder)}</small></span>
        ${current === t.id ? icon("check") : ""}
      </button>`,
        )
        .join("") ||
      '<p class="small-note" role="status">No matching tracks.</p>'
    );
  }
  modal(
    "Choose a track",
    dialogTop("Choose a track") +
      `<label class="search-field">${icon("search")}<input type="search" id="practice-search"
      aria-label="Search tracks" placeholder="Search tracks" autocomplete="off"></label>
    <div class="practice-options">${options("")}</div>` +
      button("add-practice-track", "Add track", "plus", "btn btn-light"),
  );
  $("#practice-search").oninput = (e) => {
    $(".practice-options").innerHTML = options(e.target.value);
  };
});
async function selectTrack(id) {
  await savePref("meditation-track", id);
  closeModal();
  if (route() === "meditate") refresh();
}
on("set-practice-track", (el) => selectTrack(el.dataset.id));
on("add-practice-track", () => {
  closeModal();
  if (android) return androidCommand("practice-track");
  $("#practice-track").click();
});
async function importRecording([file]) {
  if (!file) return;
  try {
    const id = await addMeditationTrack(file);
    if (!id) return;
    await selectTrack(id);
    notify("Meditation track selected and available in Listen.");
  } catch {
    notify("Could not save the meditation track.");
  }
}
onAndroidFiles("practice-track", importRecording);
$("#practice-track").onchange = (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  importRecording(files);
};

let session;
function stopVoice() {
  if (android) return androidCommand("silence");
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
function say(text) {
  if (!session?.voice) return;
  if (android) return androidCommand("speak", { text });
  if (!("speechSynthesis" in window)) return;
  stopVoice();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en";
  u.rate = 0.84;
  speechSynthesis.speak(u);
}
function teardown() {
  if (!session) return;
  clearInterval(session.timer);
  if (session.audio) {
    session.audio.pause();
    session.audio.removeAttribute("src");
    session.audio.load();
    if (session.url) URL.revokeObjectURL(session.url);
  }
  stopVoice();
  session = null;
}
function elapsed() {
  return (
    session.elapsed +
    (session.started ? (Date.now() - session.started) / 1000 : 0)
  );
}
function tick() {
  if (!session) return;
  const p = session.practice,
    total = p.minutes * 60,
    used = elapsed(),
    left = Math.max(0, total - used);
  if (left <= 0) {
    teardown();
    modal(
      "Practice complete",
      '<div class="session-finish"><span class="finish-mark">' +
        icon("lotus") +
        '</span><div class="eyebrow">Practice complete</div><h2>A moment well spent.</h2><p>You finished ' +
        p.title.toLowerCase() +
        ". Take one easy breath before moving on.</p>" +
        button("close", "Return to my space", "check", "btn btn-dark") +
        "</div>",
    );
    return;
  }
  const paused = !session.started,
    phase = (used - 8) % 10,
    breathing = p.id === "mountain" && used >= 8;
  const cue =
    used < 8
      ? "Settle in"
      : breathing
        ? phase < 4
          ? "Breathe in"
          : "Breathe out"
        : "Be here";
  const ix = Math.min(
    p.instructions.length - 1,
    Math.floor((Math.max(0, used - 8) / (total - 8)) * p.instructions.length),
  );
  const instruction = used < 8 ? p.intro : p.instructions[ix];
  $("#breath-cue").textContent = paused ? "Paused" : cue;
  $("#session-copy").textContent = instruction;
  $("#time-left").textContent = formatTime(Math.ceil(left));
  $("#session-progress").value = used / total;
  $("#breath-orb").style.setProperty(
    "--breath",
    paused
      ? "1"
      : breathing
        ? String(1 + 0.15 * (phase < 4 ? phase / 4 : 1 - (phase - 4) / 6))
        : String(1 + 0.06 * Math.sin(used * 0.45)),
  );
  if (!paused && instruction !== session.last) {
    session.last = instruction;
    say(instruction);
  }
}
async function playSessionAudio(active) {
  if (!active.audio) return;
  try {
    if (!active.audio.src) {
      const track = active.track;
      if (track.file) active.audio.src = track.file;
      else {
        const record = await data("audioFiles", track.id);
        if (session !== active || active.audio.src) return;
        if (!record?.blob) throw new Error("Missing track");
        active.url = URL.createObjectURL(record.blob);
        active.audio.src = active.url;
      }
    }
    if (active.started) await active.audio.play();
  } catch (error) {
    if (session === active && error.name !== "AbortError")
      $("#session-sound").textContent =
        "This track couldn’t play. Your timer will continue in silence.";
  }
}
on("practice", async (el) => {
  const { track, minutes, guided } = await practiceSettings();
  const timed = el.dataset.id === "timed";
  const p = timed
    ? timedPractice(track, minutes)
    : practices.find((v) => v.id === el.dataset.id);
  if (!p || !el.isConnected || $("#dialog").open) return;
  const sound = (timed || guided) && track;
  if (sound || timed) pauseMusic();
  modal(
    p.title,
    '<div class="session-scene">' +
      closeBtn() +
      '<div class="eyebrow">' +
      p.type +
      "</div><h2>" +
      p.title +
      '</h2><div class="orb-wrap"><div id="breath-orb"><span id="breath-cue">Settle in</span></div></div></div><div class="session-controls"><p id="session-copy"></p><progress id="session-progress" max="1" value="0" aria-label="Session progress"></progress><div class="time-row"><span id="time-left"></span><span>remaining</span></div><div class="button-row">' +
      button("pause-session", "Pause", "pause", "btn btn-dark") +
      (android || "speechSynthesis" in window
        ? button(
            "voice",
            "Voice off",
            "volume",
            "btn btn-light",
            'aria-pressed="false"',
          )
        : "") +
      "</div>" +
      (sound
        ? `<div id="session-sound" class="session-sound" role="status">
          <audio id="session-audio" loop></audio>
          ${icon("waves")}<span>${esc(sound.title)}</span>
          <input type="range" min="0" max="1" step=".05" value=".6" aria-label="Track volume" id="track-volume">
        </div>`
        : "") +
      "</div>",
    { className: "session-dialog", onClose: teardown },
  );
  session = {
    practice: p,
    track: sound,
    audio: $("#session-audio"),
    elapsed: 0,
    started: Date.now(),
    voice: false,
    last: null,
  };
  if (session.audio) {
    const volume = $("#track-volume");
    session.audio.volume = Number(volume.value);
    volume.oninput = () => {
      session.audio.volume = Number(volume.value);
    };
    playSessionAudio(session);
  }
  session.timer = setInterval(tick, 200);
  tick();
});
on("pause-session", (el) => {
  if (!session) return;
  if (session.started) {
    session.elapsed = elapsed();
    session.started = null;
    session.audio?.pause();
    stopVoice();
  } else {
    session.started = Date.now();
    playSessionAudio(session);
    session.last = null;
  }
  el.innerHTML =
    icon(session.started ? "pause" : "play") +
    (session.started ? "Pause" : "Resume");
  tick();
});
on("voice", (el) => {
  if (!session) return;
  session.voice = !session.voice;
  el.setAttribute("aria-pressed", session.voice);
  el.innerHTML = icon("volume") + (session.voice ? "Voice on" : "Voice off");
  if (session.voice && session.started) say($("#session-copy").textContent);
  else stopVoice();
});
