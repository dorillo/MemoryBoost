const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdirSync } = require("node:fs");
const { url, codes, account, play } = require("./play.cjs");
const { execFileSync } = require("node:child_process");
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
  if ((width === 390 || width === 1366) && !process.env.SKIP_AXE) {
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
    const sizes = [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1366, 768],
      [1920, 1080],
    ];
    const themes = ["light", "dark"];
    const visit = async (route, ready, theme, width, name) => {
      await p.goto(url + "/" + route);
      await p.waitForSelector(ready);
      await inspect(p, width, theme + "-" + name);
    };
    for (const theme of themes) {
      await p.emulateMedia({ colorScheme: theme });
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        for (const path of ["", "login", "register"]) {
          await visit(
            path,
            path ? ".auth" : ".welcome",
            theme,
            width,
            path || "public",
          );
          if (path) {
            const buttons = await p
              .locator(".auth .primary")
              .evaluateAll((els) =>
                els.map((e) => {
                  const s = getComputedStyle(e);
                  return [
                    s.width,
                    s.height,
                    s.fontWeight,
                    s.borderRadius,
                    s.backgroundColor,
                    s.padding,
                  ];
                }),
              );
            assert.deepEqual(buttons[0], buttons[1]);
          }
        }
      }
    }
    await account(p, true, login, password);
    const admin =
      process.env.MB_TEST === "1" &&
      ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
    if (admin)
      execFileSync(
        "python",
        [
          "-c",
          `
from app.db import connect
import sys
with connect() as db:
 db.execute("update users set admin=true where login=%s",(sys.argv[1],))
`,
          login,
        ],
        { cwd: "backend" },
      );
    for (const code of codes) await play(p, code);
    for (const theme of themes) {
      await p.goto(url + "/settings");
      await p.selectOption("select", theme);
      await p.click("form button");
      await p.waitForSelector("#logout");
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        for (const route of [
          "",
          "games",
          ...codes.map((c) => "games/" + c),
          "profile",
          "settings",
          "help",
          "stats",
          "awards",
          ...(admin ? ["admin"] : []),
        ]) {
          const name = route.split("/").pop() || "home";
          await visit(
            route,
            route === "admin" ? "summary" : "nav",
            theme,
            width,
            name,
          );
          if (route.startsWith("games/")) {
            await p.click("#start");
            if (name === "sequence") await p.waitForSelector(".flash");
            if (name === "math") await p.click(".chain button");
            await inspect(p, width, theme + "-" + name + "-play");
          }
          if (route === "stats") {
            await p.locator("#calendar").scrollIntoViewIfNeeded();
            await inspect(p, width, theme + "-calendar");
          }
        }
        console.log(theme, width, height);
      }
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
