import { shuffle } from "./memory.js";
import { quiz } from "./quiz.js";
const random = (n) => 1 + Math.floor(Math.random() * n);
export function chain(level) {
  const start = random(level * 4 + 5);
  let value = start;
  const steps = [String(start)];
  for (let i = 0; i < 2 + Math.floor((level - 1) / 2); i++) {
    const op = shuffle([
      "+",
      "−",
      ...(level >= 5 && i === 1 ? ["×", "×", "×"] : []),
      ...(level >= 7 && value % 2 === 0 ? ["÷"] : []),
    ])[0];
    const amount =
      op === "×" ? random(2) + 1 : op === "÷" ? 2 : random(level * 2 + 3);
    const sign = op === "−" && amount > value ? "+" : op;
    value = {
      "+": value + amount,
      "−": value - amount,
      "×": value * amount,
      "÷": value / amount,
    }[sign];
    steps.push(sign + " " + amount);
  }
  const choices = new Set([value]);
  while (choices.size < 4)
    choices.add(Math.abs(value + random(6) * (Math.random() < 0.5 ? 1 : -1)));
  return {
    steps,
    choices: shuffle([...choices].map(String)),
    answer: String(value),
    question: "Сколько получилось?",
    why: "Считаем по порядку. " + steps.join(" → ") + " = " + value + ".",
  };
}
export function math(ctx) {
  const unique = new Map();
  while (unique.size < 5) {
    const t = chain(ctx.level);
    unique.set(t.steps.join(), t);
  }
  quiz(ctx, [...unique.values()]);
}
