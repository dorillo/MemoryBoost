import assert from "node:assert/strict";
globalThis.document = { querySelector: () => null };
const { puzzle } = await import("../web/js/games/logic.js");
const { stories } = await import("../web/js/games/stories.js");
const { chain } = await import("../web/js/games/math.js");
for (let level = 1; level <= 10; level++) {
  for (let [q, a, b, c, reason] of stories[level - 1]) {
    assert.ok(q && reason);
    assert.equal(new Set([a, b, c]).size, 3);
  }
  for (let i = 0; i < 200; i++) {
    const t = puzzle(level);
    const matches = t.candidates.filter((order) =>
      t.selected.every((clue) => clue.test(order)),
    );
    assert.equal(matches.length, 1);
    assert.ok(t.choices.includes(t.answer));
    const m = chain(level);
    const [num, ...ops] = m.steps;
    let total = Number(num);
    for (let step of ops) {
      const [op, v] = step.split(" "),
        n = Number(v);
      total =
        op === "+"
          ? total + n
          : op === "−"
            ? total - n
            : op === "×"
              ? total * n
              : total / n;
      assert.ok(Number.isInteger(total) && total >= 0);
    }
    assert.equal(String(total), m.answer);
    assert.equal(m.choices.filter((x) => x === m.answer).length, 1);
  }
}
console.log(
  "Проверено 2000 цепочек и 2000 логических задач на 10 уровнях, структура 40 историй.",
);
