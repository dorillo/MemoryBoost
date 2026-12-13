const assert = require("node:assert/strict");

const url = process.env.MB_URL || "http://127.0.0.1:8138";
const folder = process.env.SHOTS;

async function images(page) {
  await page.waitForFunction(() =>
    [...document.images].every((img) => img.complete && img.naturalWidth > 0),
  );
}
async function shot(page, name) {
  await images(page);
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
  await images(p);
}
async function play(p, game) {
  await p.goto(url + "/games/" + game);
  await p.waitForSelector("#start");
  await shot(p, game + "-intro");
  if (game === "sequence")
    await p.evaluate(() => {
      window.pattern = [];
      new MutationObserver((records) => {
        for (const record of records)
          if (record.target.classList.contains("flash"))
            window.pattern.push(record.target.textContent);
      }).observe(document.querySelector("main"), {
        subtree: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    });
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
  } else if (game === "sequence") {
    for (let i = 0; i < 3; i++) {
      await p.waitForSelector(".pads button:enabled", { timeout: 25000 });
      const order = await p.evaluate(() => window.pattern.splice(0));
      assert.ok(order.length >= 3);
      for (const key of order)
        await p.getByRole("button", { name: key, exact: true }).click();
      await p.click(".next");
    }
  } else if (game === "locations") {
    for (let i = 0; i < 3; i++) {
      await p.waitForSelector("#ready");
      const targets = await p
        .locator(".beach button")
        .evaluateAll((buttons) =>
          buttons.flatMap((b, k) => (b.querySelector("svg") ? [k] : [])),
        );
      await p.click("#ready");
      for (const index of targets)
        await p.locator(".beach button").nth(index).click();
    }
  } else if (game === "schulte") {
    const keys = p.locator(".schulte-table button");
    const numbers = (await keys.allTextContents()).map(Number);
    for (let n = 1; n <= numbers.length; n++)
      await keys.nth(numbers.indexOf(n)).click();
  } else if (game === "odd" || game === "color") {
    const rounds = Number((await p.innerText(".message strong")).split("/")[1]);
    for (let i = 0; i < rounds; i++) {
      if (game === "odd") await p.locator(".choices button").first().click();
      else {
        const idx = await p.evaluate(() =>
          [...document.querySelectorAll(".swatches i")].findIndex(
            (x) =>
              getComputedStyle(x).color ===
              getComputedStyle(document.querySelector(".ink")).color,
          ),
        );
        assert.ok(idx >= 0);
        await p.locator(".choices button").nth(idx).click();
      }
      await p.waitForSelector(".choices .right");
      await p.click(".next");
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
  if (!["logic", "odd"].includes(game))
    assert.match(await p.innerText(".summary"), /100%/);
  await shot(p, "result-" + game);
}
const codes = [
  "memory",
  "math",
  "logic",
  "sequence",
  "schulte",
  "odd",
  "locations",
  "color",
];
module.exports = { images, url, codes, account, play, shot };
