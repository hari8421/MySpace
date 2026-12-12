import { android, androidCommand } from "./android-files.js";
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
} from "./core.js";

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
export function meditatePage() {
  return (
    pageTop("Meditate", "Find a practice that fits the time you have.") +
    '<section class="feature"><div class="feature-copy"><div class="eyebrow"><span class="feature-line"></span>Featured practice</div><h2>Mountain stillness</h2><p>A quiet breathing practice by the lake.</p><div class="feature-actions">' +
    button(
      "practice",
      "Begin practice",
      "play",
      "btn btn-dark",
      attrId("mountain"),
    ) +
    '<span class="duration">' +
    icon("clock") +
    "5 min</span></div></div></section>" +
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
let session;
function stopVoice() {
  if (android) return androidCommand("silence");
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}
function say(text) {
  if (!session?.voice) return;
  if (android) return androidCommand("speak", {text});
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
on("practice", (el) => {
  const p = practices.find((v) => v.id === el.dataset.id);
  if (!p) return;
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
      "</div></div>",
    { className: "session-dialog", onClose: teardown },
  );
  session = {
    practice: p,
    elapsed: 0,
    started: Date.now(),
    voice: false,
    last: null,
  };
  session.timer = setInterval(tick, 200);
  tick();
});
on("pause-session", (el) => {
  if (!session) return;
  if (session.started) {
    session.elapsed = elapsed();
    session.started = null;
    stopVoice();
  } else {
    session.started = Date.now();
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
