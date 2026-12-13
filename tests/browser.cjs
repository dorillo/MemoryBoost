const { chromium, firefox, webkit } = require("playwright");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { images, url, codes, account, play, shot } = require("./play.cjs");
const errors = [];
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
    const theme = () => p.getAttribute("html", "data-theme");
    await p.emulateMedia({ colorScheme: "dark" });
    await p.goto(url);
    await p.waitForSelector(".welcome");
    await images(p);
    assert.equal(await p.locator(".sample").count(), 8);
    assert.equal(await theme(), "dark");
    await p.emulateMedia({ colorScheme: "light" });
    await p.waitForSelector('html[data-theme="light"]');
    for (const path of [
      "games",
      "games/sequence",
      "stats",
      "awards",
      "profile",
      "settings",
      "admin",
      "help",
    ]) {
      await p.goto(url + "/" + path);
      await p.waitForSelector(".auth");
      assert.equal(new URL(p.url()).pathname, "/login");
      assert.equal(await p.locator("nav,#start").count(), 0);
    }
    await account(p, true, login, password);
    await p.goto(url + "/admin");
    await p.waitForSelector(".feature");
    assert.equal(new URL(p.url()).pathname, "/");
    console.log("Регистрация", engine);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await shot(p, "home");
    await p.click('nav [href="/stats"]');
    await p.waitForSelector("main select");
    assert.equal(await p.locator('main [href="/games"]').count(), 0);
    await p.click('nav [href="/games"]');
    await shot(p, "catalog");
    await p.click("[data-filter=attention]");
    assert.equal(await p.locator("#list a").count(), 3);
    await play(p, "memory");
    assert.match(await p.innerText(".summary"), /Следующий уровень — 2/);
    for (const code of codes.slice(1)) await play(p, code);
    console.log("Восемь игр, уровень, ответы");
    await p.click('nav [href="/stats"]');
    await shot(p, "stats");
    await p.waitForSelector(".calendar");
    const month = await p.innerText(".calendar h3:first-of-type");
    await p.click("#prev");
    assert.notEqual(await p.innerText(".calendar h3:first-of-type"), month);
    await p.click("#forward");
    await p.locator(".dates button:has(small)").last().click();
    assert.match(await p.innerText(".calendar"), /Тренировок/);
    assert.equal(await p.locator(".history-row").count(), 8);
    await p.click('nav [href="/awards"]');
    assert.ok((await p.locator(".earned").count()) >= 3);
    await shot(p, "awards");
    assert.equal(await p.locator(".medal").count(), 34);
    await p.click("[data-status='2']");
    assert.equal(await p.locator(".earned").count(), 0);
    await p.selectOption("select", "Память");
    assert.equal(await p.locator("#medals h2").count(), 1);
    await p.click(".account");
    await shot(p, "profile");
    await p.click('[href="/settings"]');
    await p.fill("[name=name]", "Ира");
    await p.selectOption("select", "dark");
    await p.click("form button");
    await p.waitForSelector("#logout");
    await shot(p, "dark");
    assert.equal(await theme(), "dark");
    await p.click("#logout");
    await p.waitForSelector('[href="/login"]');
    await images(p);
    assert.equal(await theme(), "dark");
    await p.reload();
    await p.waitForSelector(".welcome");
    await images(p);
    assert.equal(await theme(), "dark");
    await account(p, false, login, password);
    assert.equal(await theme(), "dark");
    assert.match(await p.innerText("h1"), /Ира/);
    await p.goto(url + "/stats");
    await p.waitForSelector(".history-row");
    assert.equal(await p.locator(".history-row").count(), 8);
    console.log("Профиль, награды, повторный вход");
    if (!process.env.NO_OFFLINE) {
      await context.setOffline(true);
      await p.reload();
      await p.waitForSelector("#network:not(:empty)");
      for (const game of codes) await play(p, game);
      await p.goto(url + "/stats");
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 8);
      await context.setOffline(false);
      await p.waitForFunction(
        () => document.querySelectorAll(".history-row").length === 16,
      );
      await p.reload();
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 16);
      console.log("Автономные игры, перезапуск, отправка без дубликатов");
    }
    p.once("dialog", (d) => d.accept());
    await p.locator('[aria-label="Удалить результат"]').first().click();
    await p.waitForFunction(
      (n) => document.querySelectorAll(".history-row").length === n,
      process.env.NO_OFFLINE ? 7 : 15,
    );
    console.log("Удаление");
    if (!process.env.NO_OFFLINE) {
      await context.setOffline(true);
      await play(p, "memory");
      await p.click(".account");
      p.once("dialog", (d) => d.accept());
      await p.click("#logout");
      await p.waitForSelector('[href="/login"]');
      await images(p);
      await p.reload();
      await p.waitForSelector('[href="/login"]');
      await images(p);
      await context.setOffline(false);
      await p.waitForFunction(
        () => !document.querySelector("#network").textContent,
      );
      await account(p, true, "alt" + randomUUID().slice(0, 12), randomUUID());
      assert.equal(await theme(), "light");
      await p.click('nav [href="/stats"]');
      await p.waitForSelector("select");
      assert.equal(await p.locator(".history-row").count(), 0);
      await p.click(".account");
      await p.click("#logout");
      await p.waitForSelector('[href="/login"]');
      await images(p);
      await account(p, false, login, password);
      assert.equal(await theme(), "dark");
      await p.click('nav [href="/stats"]');
      await p.waitForSelector(".history-row");
      assert.equal(await p.locator(".history-row").count(), 16);
      console.log("Офлайн-выход, смена пользователя и восстановление очереди");
    }
    if (["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
      await p.goto(url + "/settings");
      const next = randomUUID();
      await p.click("details:first-of-type summary");
      await p.fill("#change [name=password]", password);
      await p.fill("[name=new_password]", next);
      await p.click("#change button");
      await p.waitForSelector("#toast:not(:empty)");
      await p.goto(url + "/profile");
      await p.click("#logout");
      await p.waitForSelector(".welcome");
      await images(p);
      await account(p, false, login, next);
      await p.goto(url + "/settings");
      await p.click(".danger");
      await p.fill("#delete [name=password]", next);
      p.once("dialog", (d) => d.accept());
      await p.click("#delete button");
      await p.waitForSelector(".welcome");
      assert.equal(await theme(), "light");
      await images(p);
      await context.setOffline(true);
      await p.goto(url + "/stats");
      await p.waitForSelector(".auth");
      console.log("Смена пароля, удаление и недоступность профиля без сети");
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
