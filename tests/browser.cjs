const { chromium, firefox, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const url = process.env.MB_URL || "http://127.0.0.1:8138";
const folder = process.env.SHOTS;
const errors = [];
async function shot(page, name) {
  if (!folder) return;
  require("node:fs").mkdirSync(folder, { recursive: true });
  await page.waitForSelector("nav");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(170);
  await page.screenshot({
    path: folder + "/" + name + ".png",
    animations: "disabled",
  });
}
async function account(p, register, login, password) {
  await p.goto(url + (register ? "/register" : "/login"));
  if (register) await p.fill("[name=name]", "Ирина");
  await p.fill("[name=login]", login);
  await p.fill("[name=password]", password);
  await p.click("form button");
  await p.waitForSelector(".feature");
}
async function play(p, game) {
  await p.goto(url + "/games/" + game);
  await p.waitForSelector("#start");
  await shot(p, game + "-intro");
  await p.click("#start");
  if (game === "memory") {
    const pairs = {};
    const cards = p.locator("[data-index]");
    const labels = await cards.evaluateAll((els) =>
      els.map((e) => e.getAttribute("aria-label").split(". ")[1]),
    );
    labels.forEach((v, i) => (pairs[v] ??= []).push(i));
    await shot(p, "cards");
    await p.click("#ready");
    for (let [a, b] of Object.values(pairs)) {
      await cards.nth(a).click();
      await cards.nth(b).click();
    }
  } else {
    for (let i = 0; i < 5; i++) {
      if (game === "math") {
        let result;
        while (await p.locator(".chain").count()) {
          const step = await p.innerText(".chain strong");
          if (result === undefined) result = Number(step);
          else {
            const [op, n] = step.split(" ");
            result =
              op === "+"
                ? result + Number(n)
                : op === "−"
                  ? result - Number(n)
                  : op === "×"
                    ? result * Number(n)
                    : result / Number(n);
          }
          if (!i && step.includes(" ")) await shot(p, "chain");
          await p.click(".chain button");
        }
        await p
          .getByRole("button", { name: String(result), exact: true })
          .click();
        assert.match(await p.innerText(".task [role=status]"), /Верно/);
      } else {
        if (!i) await shot(p, "logic");
        await p.locator(".choices button").first().click();
        assert.ok(await p.innerText(".task [role=status]"));
      }
      await p.click(".next");
    }
  }
  await p.waitForSelector(".summary");
  if (game !== "logic") assert.match(await p.innerText(".summary"), /100%/);
  await shot(p, "result-" + game);
}
async function run() {
  const engine = process.env.ENGINE || "chromium";
  const browser = await { chromium, webkit, firefox, chrome: chromium }[
    engine
  ].launch(engine === "chrome" ? { channel: "chrome" } : {});
  try {
    const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      locale: "ru-RU",
    });
    const p = await context.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    const login = "qa" + randomUUID().slice(0, 16),
      password = randomUUID();
    await account(p, true, login, password);
    console.log("Регистрация", engine);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await shot(p, "home");
    await p.click('nav [href="/games"]');
    await shot(p, "catalog");
    await p.click("[data-filter=math]");
    assert.equal(await p.locator("#list a").count(), 1);
    await play(p, "memory");
    assert.match(await p.innerText(".summary"), /Следующий уровень — 2/);
    await play(p, "math");
    await play(p, "logic");
    console.log("Три игры, уровень, ответы");
    await p.click('nav [href="/stats"]');
    await shot(p, "stats");
    assert.equal(await p.locator(".history-row").count(), 3);
    await p.click('nav [href="/awards"]');
    assert.ok((await p.locator(".earned").count()) >= 3);
    await shot(p, "awards");
    await p.click(".account");
    await shot(p, "profile");
    await p.click('[href="/settings"]');
    await p.fill("[name=name]", "Ира");
    await p.selectOption("select", "dark");
    await p.click("form button");
    await p.waitForSelector("#logout");
    await shot(p, "dark");
    await p.click("#logout");
    await p.waitForSelector('[href="/login"]');
    await account(p, false, login, password);
    assert.match(await p.innerText("h1"), /Ира/);
    await p.goto(url + "/stats");
    await p.waitForSelector(".history-row");
    assert.equal(await p.locator(".history-row").count(), 3);
    console.log("Профиль, награды, повторный вход");
    if (!process.env.NO_OFFLINE) {
      await context.setOffline(true);
      await p.reload();
      await p.waitForSelector("#network:not(:empty)");
      for (const game of ["memory", "math", "logic"]) await play(p, game);
      await p.goto(url + "/stats");
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 3);
      await context.setOffline(false);
      await p.waitForFunction(
        () => document.querySelectorAll(".history-row").length === 6,
      );
      await p.reload();
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 6);
      console.log("Автономные игры, перезапуск, отправка без дубликатов");
    }
    p.once("dialog", (d) => d.accept());
    await p.locator('[aria-label="Удалить результат"]').first().click();
    await p.waitForFunction(
      (n) => document.querySelectorAll(".history-row").length === n,
      process.env.NO_OFFLINE ? 2 : 5,
    );
    console.log("Удаление");
    if (!process.env.NO_OFFLINE) {
      await context.setOffline(true);
      await play(p, "memory");
      await p.click(".account");
      p.once("dialog", (d) => d.accept());
      await p.click("#logout");
      await p.waitForSelector('[href="/login"]');
      await p.reload();
      await p.waitForSelector('[href="/login"]');
      await context.setOffline(false);
      await p.waitForFunction(
        () => !document.querySelector("#network").textContent,
      );
      await account(p, true, "alt" + randomUUID().slice(0, 12), randomUUID());
      await p.click('nav [href="/stats"]');
      await p.waitForSelector("select");
      assert.equal(await p.locator(".history-row").count(), 0);
      await p.click(".account");
      await p.click("#logout");
      await p.waitForSelector('[href="/login"]');
      await account(p, false, login, password);
      await p.click('nav [href="/stats"]');
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 6);
      console.log("Офлайн-выход, смена пользователя и восстановление очереди");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e, errors);
  process.exit(1);
});
