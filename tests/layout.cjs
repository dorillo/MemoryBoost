const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const url = process.env.MB_URL || "http://127.0.0.1:8138";
const folder = process.env.SHOTS;
const errors = [];
async function inspect(page, width, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(140);
  const metrics = await page.evaluate(() => {
    const els = [...document.querySelectorAll("button,a,h1,h2,h3,p,label,nav")];
    return [
      document.documentElement.scrollWidth,
      els
        .filter(
          (el) =>
            el.offsetWidth &&
            (el.scrollWidth > el.clientWidth + 2 ||
              el.getBoundingClientRect().right > innerWidth + 1) &&
            !el.matches(".skip"),
        )
        .map((el) => el.outerHTML.slice(0, 70)),
    ];
  });
  if (metrics[0] > width || metrics[1].length)
    errors.push([width, name, metrics]);
  if (folder) {
    mkdirSync(folder + "/" + width, { recursive: true });
    await page.screenshot({
      path: folder + "/" + width + "/" + name + ".png",
      animations: "disabled",
    });
  }
  if (width === 390 || width === 1366) {
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    for (const v of results.violations)
      errors.push([
        width,
        name,
        v.id,
        v.nodes.map((n) => n.target).slice(0, 3),
      ]);
  }
}
async function run() {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      locale: "ru-RU",
      hasTouch: true,
    });
    const p = await context.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const login = "look" + randomUUID().slice(0, 12),
      password = randomUUID();
    await p.goto(url + "/register");
    await p.fill("[name=name]", "Ирина");
    await p.fill("[name=login]", login);
    await p.fill("[name=password]", password);
    await p.click("form button");
    await p.waitForSelector(".feature");
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1366, 768],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height });
      for (const route of [
        "",
        "games",
        "games/memory",
        "games/math",
        "games/logic",
        "profile",
        "settings",
        "help",
        "stats",
        "awards",
      ]) {
        await p.goto(url + "/" + route);
        await p.waitForSelector("nav");
        const name = route.split("/").pop() || "home";
        await inspect(p, width, name);
        if (route.startsWith("games/")) {
          await p.click("#start");
          await inspect(p, width, name + "-play");
        }
      }
      console.log("Размер", width, height);
    }
    console.log(JSON.stringify(errors, null, 1));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e.message.slice(0, 300));
  process.exit(1);
});
