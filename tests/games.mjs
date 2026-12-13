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
const { table, islands, sequenceTask, oddTasks, words } =
  await import("../web/js/games/patterns.js");
for (let level = 1; level <= 10; level++) {
  for (let trial = 0; trial < 100; trial++) {
    const { numbers, cols } = table(level);
    assert.equal(
      numbers.length,
      [6, 9, 12, 16, 20, 24, 25, 30, 35, 36][level - 1],
    );
    assert.equal(numbers.length % cols, 0);
    assert.deepEqual(
      numbers.sort((a, b) => a - b),
      numbers.map((_, i) => i + 1),
    );
    const { side, targets } = islands(level);
    assert.equal(new Set(targets).size, level + 2);
    assert.ok(targets.every((n) => n >= 0 && n < side ** 2));
    for (let round = 0; round < 3; round++) {
      const { cells, order } = sequenceTask(level, round);
      assert.equal(order.length, level + 2 + round);
      assert.ok(
        order.every((n, i) => n >= 0 && n < cells && n !== order[i - 1]),
      );
    }
    const odd = oddTasks(level);
    assert.equal(odd.length, 5);
    for (const { items, answer, pool } of odd) {
      if (pool)
        assert.deepEqual(
          items.filter((t) => !pool.includes(t)),
          [items[answer]],
        );
      else {
        assert.equal(new Set(items.map(String)).size, 2);
        assert.equal(
          items.filter((t) => String(t) === String(items[answer])).length,
          1,
        );
      }
    }
    const tasks = words(level);
    assert.equal(tasks.length, 5 + level);
    for (const { ink, word, options } of tasks) {
      assert.notEqual(ink, word);
      assert.ok(options.includes(word) && options.includes(ink));
      assert.equal(new Set(options).size, options.length);
    }
  }
}
console.log("Проверены генераторы пяти игр на всех уровнях.");
