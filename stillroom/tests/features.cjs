// Run with Node and Playwright. See README.md for setup.
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("playwright");

const base = process.env.STILLROOM_URL || "http://127.0.0.1:8432/";
const asset = (name) => path.join(__dirname, "../dist", name);
const audio = fs.readFileSync(asset("audio/forest-rain.m4a"));
const recording = (name) => ({
  name: name + ".m4a",
  mimeType: "audio/mp4",
  buffer: audio,
});
const action = (name) => `[data-action="${name}"]`;
const bugs = [];

async function music(page) {
  await page.goto(base + "#music");
  const search = page.locator("#music-search");
  await search.fill("   OhM ");
  assert.equal(
    await page.locator(".sound-tile strong").textContent(),
    "Om chant",
  );
  await search.fill("waves ocean");
  assert.equal(
    await page.locator(".sound-tile strong").textContent(),
    "Shoreline",
  );
  await search.fill("no such result");
  await page.click(action("clear-music-search"));
  assert.equal(await search.inputValue(), "");
  await page.setInputFiles("#music-files", [
    recording("Dawn 1"),
    recording("Rain"),
    recording("Dawn 2"),
  ]);
  await page.locator(".track-row").nth(2).waitFor();
  await page.click(action("playlist-new"));
  await page.fill("#playlist-form input", "Quiet time");
  await page.click("#playlist-form button");
  await page.click(action("playlist-pick"));
  await page.locator("[name=song-choice]").nth(1).check();
  await page.click(action("save-choices"));
  await page.waitForSelector(".track-row");
  await search.fill("QUIET");
  assert.equal(
    await page.locator(".playlist-name strong").textContent(),
    "Quiet time",
  );
  assert.deepEqual(await page.locator(".track-name strong").allTextContents(), [
    "Rain",
  ]);
  await search.fill("dawn");
  assert.deepEqual(await page.locator(".track-name strong").allTextContents(), [
    "Dawn 1",
    "Dawn 2",
  ]);
  assert.equal(await page.locator(action("move-up")).count(), 0);
  await page.click(action("play-matches"));
  await page.waitForFunction(
    () => document.querySelector("#audio").currentTime > 0,
  );
  await page.click(action("next-track"));
  await page.waitForSelector('.full-player h2:text("Dawn 2")');
  assert.equal(await search.inputValue(), "dawn");
  await search.fill("");
  assert.equal(
    await page.locator(".playlist-songs h2").innerText(),
    "Quiet time",
  );
  assert.equal(await page.locator(".track-name strong").innerText(), "Rain");
  console.log(
    "PASS  Library search, soundscape aliases, filtered queue and playlist preservation",
  );
}

async function practice(page) {
  await page.click('#mobile-nav [href="#meditate"]');
  await page.selectOption("#practice-minutes", "1");
  await page.click('[data-id="timed"]');
  const playing = () =>
    page.waitForFunction(() => {
      const song = document.querySelector("#session-audio");
      return song?.loop && !song.paused && song.currentTime > 0;
    });
  await playing();
  assert.equal(await page.locator("#audio").evaluate((el) => el.paused), true);
  const media = await page.locator("#session-audio").elementHandle();
  assert.match(await media.getAttribute("src"), /om-chant/);
  await page.click(action("pause-session"));
  assert.equal(await media.evaluate((el) => el.paused), true);
  await page.click(action("pause-session"));
  await playing();
  await page.keyboard.press("Escape");
  await page.waitForSelector("#session-audio", { state: "detached" });
  assert.equal(
    await media.evaluate((el) => el.paused && !el.hasAttribute("src")),
    true,
  );
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.click(action("add-practice-track")),
  ]);
  assert.equal(chooser.isMultiple(), false);
  await chooser.setFiles(recording("My Om & bells"));
  await page.waitForSelector('.track-picker strong:text("My Om & bells")');
  await page.locator("#guided-track").check();
  await page.waitForSelector("#guided-track:not([aria-busy])");
  await page.reload();
  await page.waitForSelector('.track-picker strong:text("My Om & bells")');
  assert.equal(await page.inputValue("#practice-minutes"), "1");
  assert.equal(await page.isChecked("#guided-track"), true);
  await page.click('[data-id="ground"]');
  await playing();
  assert.match(await page.getAttribute("#session-audio", "src"), /^blob:/);
  await page.click(action("close"));
  await page.click('[data-id="timed"]');
  await playing();
  const custom = await page.locator("#session-audio").elementHandle();
  // Advance only the wall clock used by the practice, leaving audio decoding live.
  await page.evaluate(() => {
    const now = Date.now();
    Date.now = () => now + 61000;
  });
  await page.waitForSelector(".session-finish");
  assert.equal(
    await custom.evaluate((el) => el.paused && !el.hasAttribute("src")),
    true,
  );
  await page.click(action("close"));
  await page.click(action("pick-practice-track"));
  await page.fill("#practice-search", "rain");
  await page.click('.practice-options [data-id="forest"]');
  await page.waitForSelector('.track-picker strong:text("Forest rain")');
  await page.click(action("pick-practice-track"));
  await page.click('.practice-options [data-id="silent"]');
  await page.waitForSelector('.track-picker strong:text("Silence")');
  await page.click('[data-id="timed"]');
  await page.waitForSelector("#time-left");
  assert.equal(await page.locator("#session-audio").count(), 0);
  await page.click(action("close"));
  await page.click('#mobile-nav [href="#music"]');
  await page.waitForSelector(".track-row");
  assert.deepEqual(await page.locator(".track-name strong").allTextContents(), [
    "Rain",
  ]);
  await page.fill("#music-search", "bells");
  assert.equal(
    await page.locator(".track-name strong").innerText(),
    "My Om & bells",
  );
  console.log(
    "PASS  Om, Listen handoff, pause, resume, close, import, guided audio, completion and silence",
  );
}

async function calendar(page) {
  // The local date differs from UTC. Cross a year boundary into a leap year.
  await page.clock.setFixedTime(new Date("2027-12-30T19:00:00Z"));
  await page.reload();
  await page.click(".topbar .date");
  const photo = () => page.getAttribute(".calendar-image", "src");
  const month = (name) =>
    page.waitForSelector(`.month-heading h2:text("${name}")`);
  const pick = async (kind, files) => {
    await page.click(action("calendar-options"));
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.click(action("pick-calendar-" + kind)),
    ]);
    assert.equal(chooser.isMultiple(), kind === "photos");
    await chooser.setFiles(files);
  };
  await month("December");
  assert.equal(
    await page.getAttribute(".month-grid [aria-current]", "data-day"),
    "2027-12-31",
  );
  assert.equal(await photo(), "art/hero.webp");
  await pick("default", asset("art/read.webp"));
  await page.waitForSelector('.calendar-image[src^="data:image/jpeg"]');
  const fallback = await photo();
  await pick("photos", [asset("art/meditate.webp"), asset("art/listen.webp")]);
  await page.waitForSelector('#notice:text("Saved photos for 2 months")');
  await page.waitForFunction(
    (old) =>
      document.querySelector(".calendar-image").getAttribute("src") !== old,
    fallback,
  );
  const december = await photo();
  await pick("photos", [
    {
      name: "valid.webp",
      mimeType: "image/webp",
      buffer: fs.readFileSync(asset("art/read.webp")),
    },
    {
      name: "damaged.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("broken"),
    },
  ]);
  await page.waitForSelector('#notice:text("No photos changed")');
  await page.reload();
  await month("December");
  assert.equal(await photo(), december);
  await page.click(action("calendar-next"));
  await month("January");
  assert.match(await photo(), /^data:image\/jpeg/);
  assert.notEqual(await photo(), december);
  assert.notEqual(await photo(), fallback);
  await page.click(action("calendar-next"));
  await month("February");
  assert.equal(await photo(), fallback);
  assert.equal(await page.locator(".month-grid button").count(), 29);
  assert.equal(
    await page.getAttribute(".month-grid [aria-pressed=true]", "data-day"),
    "2028-02-29",
  );
  await page.click(action("calendar-options"));
  await page.selectOption("#calendar-week", "1");
  await page.locator("#calendar-shade").fill("65");
  await page.click(".calendar-preferences ~ .button-row button");
  await page.waitForSelector('.month-grid > span:first-child:text("Mon")');
  await page.waitForFunction(
    () =>
      document
        .querySelector(".picture-month")
        .style.getPropertyValue("--shade") === "0.65",
  );
  assert.equal(
    await page
      .locator(".month-grid button")
      .first()
      .evaluate((el) => el.style.gridColumn),
    "2",
  );
  await page.click('.month-grid [data-day="2028-02-12"]');
  await page.click("#day-journal " + action("new-entry"));
  assert.equal(await page.innerText(".editor-date"), "Feb 12, 2028");
  await page.fill("#entry-title", "Ferns <&> clouds");
  await page.fill("#entry-body", "On a quiet afternoon");
  await page.click(action("finish-writing"));
  await page.waitForSelector('.month-grid [data-day="2028-02-12"] .day-dot');
  assert.equal(await page.innerText(".day-entry"), "Ferns <&> clouds");
  await page.click(".day-entry");
  assert.equal(await page.inputValue("#entry-body"), "On a quiet afternoon");
  await page.fill("#entry-body", "Still here");
  await page.click(action("finish-writing"));
  await page.click('[data-action="today"].btn');
  await month("December");
  assert.equal(await photo(), december);
  await page.click(action("calendar-options"));
  await page.click(action("remove-month-photo"));
  await page.waitForFunction(
    (old) =>
      document.querySelector(".calendar-image").getAttribute("src") === old,
    fallback,
  );
  await page.click(action("calendar-options"));
  await page.click(action("remove-default-photo"));
  await page.waitForSelector('.calendar-image[src="art/hero.webp"]');
  await page.reload();
  await page.waitForSelector('.month-grid > span:first-child:text("Mon")');
  assert.equal(
    await page
      .locator(".picture-month")
      .evaluate((el) => el.style.getPropertyValue("--shade")),
    "0.65",
  );
  await page.click('#mobile-nav [href="#journal"]');
  assert.equal(await page.innerText(".entry-date"), "Feb 12, 2028");
  assert.equal(await page.innerText(".entry-card p"), "Still here");
  console.log(
    "PASS  Month photos, defaults, invalid batch rollback, preferences, leap day and dated journal edits",
  );
}

async function offline(page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  try {
    await page.reload();
    await page.click('#mobile-nav [href="#calendar"]');
    await page.locator(".calendar-image").waitFor();
    await page.click(action("calendar-next"));
    await page.waitForSelector('.month-heading h2:text("January")');
    await page.waitForSelector('.calendar-image[src^="data:image/jpeg"]');
    await page.click('#mobile-nav [href="#meditate"]');
    await page.click(action("pick-practice-track"));
    await page.click('.practice-options [data-id="om"]');
    await page.waitForSelector('.track-picker strong:text("Om chant")');
    await page.click('[data-id="timed"]');
    await page.waitForFunction(
      () => document.querySelector("#session-audio")?.currentTime > 0,
    );
    await page.click(action("close"));
    console.log("PASS  Offline reload, calendar photo and bundled Om audio");
  } finally {
    await page.context().setOffline(false);
  }
}

async function androidPicker(page) {
  // Simulate only the origin-restricted bridge. Return actual audio/photo bytes
  // via one-time handles, as the installed WebView does.
  await page.evaluate(async () => {
    for (const sw of await navigator.serviceWorker.getRegistrations())
      await sw.unregister();
  });
  await page.addInitScript(() => {
    window.commands = [];
    window.StillroomAndroid = {
      postMessage(value) {
        window.commands.push(JSON.parse(value));
      },
    };
  });
  await page.route("**/selected/batch.audio", (route) =>
    route.fulfill({ contentType: "audio/mp4", body: audio }),
  );
  await page.route("**/selected/batch.photo", (route) =>
    route.fulfill({
      contentType: "image/webp",
      path: asset("art/journal.webp"),
    }),
  );
  await page.reload();
  const receive = async (kind, file) => {
    assert.equal(
      await page.evaluate(() => window.commands.at(-1).action),
      kind,
    );
    await page.evaluate(
      ({ kind, file }) => {
        window.dispatchEvent(
          new CustomEvent("stillroom-files", {
            detail: { kind, batch: "batch", files: [file] },
          }),
        );
      },
      { kind, file },
    );
    await page.waitForFunction(
      () => window.commands.at(-1)?.action === "release",
    );
    assert.equal(
      await page.evaluate(() => window.commands.at(-1).batch),
      "batch",
    );
  };
  await page.click(action("add-practice-track"));
  await receive("practice-track", {
    token: "batch.audio",
    type: "audio/mp4",
    name: "Picked on Android.m4a",
    size: audio.length,
    lastModified: 0,
  });
  await page.waitForSelector('.track-picker strong:text("Picked on Android")');
  await page.click('[data-id="timed"]');
  await page.waitForFunction(
    () => document.querySelector("#session-audio")?.currentTime > 0,
  );
  await page.click(action("close"));
  await page.click('#mobile-nav [href="#calendar"]');
  await page.click(action("calendar-options"));
  await page.click(action("pick-calendar-photos"));
  await receive("calendar-photos", {
    token: "batch.photo",
    type: "image/webp",
    name: "Photo.webp",
  });
  await page.waitForSelector('.calendar-image[src^="data:image/jpeg"]');
  console.log(
    "PASS  Simulated Android audio and image picker handoff and handle release",
  );
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: process.env.CHROMIUM_ARGS?.split(" ") || [],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      timezoneId: "Asia/Kolkata",
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (err) => bugs.push(err.message));
    await music(page);
    await practice(page);
    await calendar(page);
    await offline(page);
    await androidPicker(page);
    assert.deepEqual(bugs, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
