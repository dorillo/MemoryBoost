const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");
const { account, url, codes } = require("./play.cjs");
async function run() {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(new URL(url).hostname) &&
      process.env.MB_TEST === "1",
  );
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(7500);
    const login = randomUUID().slice(0, 20);
    const note = "Проверка формы " + login;
    await account(p, true, login, randomUUID());
    await p.goto(url + "/help");
    await p.fill("textarea", note);
    await p.click("form button");
    await p.waitForSelector("#toast:not(:empty)");
    await p.goto(url + "/admin");
    await p.waitForSelector(".feature");
    assert.equal(new URL(p.url()).pathname, "/");
    execFileSync(
      "python",
      [
        "-c",
        `
from app.db import connect
import sys
with connect() as db:
 db.execute("UPDATE users SET admin=true WHERE login=%s",(sys.argv[1],))
`,
        login,
      ],
      { cwd: "backend" },
    );
    await p.goto(url + "/admin");
    const report = p.locator("article").filter({ hasText: note });
    await report.locator("button").click();
    await report.getByText(/Обработано/).waitFor();
    for (const code of codes) {
      const item = p
        .locator("details")
        .filter({ has: p.locator('[data-code="' + code + '"]') });
      async function toggle(active) {
        await p.goto(url + "/admin");
        await item.locator("summary").click();
        await item.locator("input[type=checkbox]").setChecked(active);
        await item.locator("button").click();
        await item
          .getByText(active ? /Доступна/ : /Отключена/)
          .first()
          .waitFor();
      }
      try {
        await toggle(false);
        await p.goto(url + "/games");
        await p.waitForSelector("#list a");
        assert.equal(await p.locator("#list a").count(), 7);
        assert.equal(
          await p.locator('#list a[href="/games/' + code + '"]').count(),
          0,
        );
      } finally {
        await toggle(true);
      }
    }
    await p.goto(url + "/games");
    await p.waitForSelector("#list a");
    assert.equal(await p.locator("#list a").count(), 8);
    assert.deepEqual(errors, []);
    console.log(
      "Проверены права, обработка сообщения и переключение всех восьми игр",
    );
  } finally {
    await b.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
