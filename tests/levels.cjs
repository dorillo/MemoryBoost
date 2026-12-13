const { chromium } = require("playwright");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { account, play, codes, url } = require("./play.cjs");

async function run() {
  assert.ok(
    ["localhost", "127.0.0.1"].includes(new URL(url).hostname) &&
      process.env.MB_TEST === "1",
  );
  const browser = await chromium.launch();
  try {
    for (let level = 1; level <= 10; level++) {
      const p = await browser.newPage({
        viewport: { width: 360, height: 800 },
      });
      p.setDefaultTimeout(7500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const login = randomUUID().slice(0, 20);
      await account(p, true, login, randomUUID());
      // Изменяем только начальную сложность у созданного тестом пользователя.
      execFileSync(
        "python",
        [
          "-c",
          `
from app.db import connect
import sys
with connect() as db:
 uid=db.execute("select id from users where login=%s",(sys.argv[1],)).fetchone()["id"]
 db.execute("insert into user_game_progress select %s,id,%s,now() from games",(uid,int(sys.argv[2])))
`,
          login,
          String(level),
        ],
        { cwd: "backend" },
      );
      // Ускоряем только ожидания показа. Сеть и подсчёт результатов остаются реальными.
      await p.addInitScript(() => {
        const timer = window.setTimeout;
        window.setTimeout = (fn, ms, ...rest) =>
          timer(fn, ms >= 100 && ms <= 1300 ? Math.ceil(ms / 12) : ms, ...rest);
      });
      for (const code of codes) await play(p, code);
      const state = await (await p.request.get(url + "/api/state")).json();
      assert.deepEqual(
        state.history.map((r) => r.code).sort(),
        [...codes].sort(),
      );
      assert.ok(
        state.history.every((r) => r.level === level && r.attempts > 0),
      );
      assert.deepEqual(errors, []);
      await p.close();
      console.log("Пройден уровень", level);
    }
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
