import { shuffle } from "./memory.js";
import { stories } from "./stories.js";
import { quiz } from "./quiz.js";

const scenes = [
  [
    "В гавани",
    "Катера подходят к причалу по одному.",
    "Ветер Маяк Луч Чайка Бриз Волна",
  ],
  [
    "На фестивале",
    "Ансамбли выступают по очереди.",
    "Ритм Нота Лад Хор Джаз Дуэт",
  ],
  [
    "На маршруте",
    "Автобус проезжает остановки в определённом порядке.",
    "Парк Театр Рынок Сквер Почта Музей",
  ],
  [
    "В типографии",
    "Журналы печатают по одному.",
    "Наука Природа Спорт Мода Театр Кино",
  ],
  [
    "В саду",
    "Деревья посажены в один ряд вдоль тропинки. Идём от входа.",
    "Клён Липа Вяз Ель Сосна Берёза",
  ],
  [
    "На выставке",
    "Картины висят в ряд. Считаем слева направо.",
    "Рассвет Сад Облака Осень Букет Озеро",
  ],
  [
    "В мастерской",
    "Мастер выполняет заказы по очереди.",
    "Шкаф Стул Полка Стол Тумба Рама",
  ],
  [
    "На вокзале",
    "Поезда отправляются один за другим.",
    "Сокол Стрела Восток Байкал Океан Север",
  ],
  [
    "В книжном клубе",
    "Читатели обсуждают книги по очереди.",
    "Остров Клад Мост Башня Лес Дом",
  ],
  [
    "В эфире",
    "Передачи выходят друг за другом.",
    "Новости Погода Интервью Музыка Кино Сказка",
  ],
];
function orders(items) {
  if (!items.length) return [[]];
  return items.flatMap((x) =>
    orders(items.filter((y) => y !== x)).map((rest) => [x, ...rest]),
  );
}
export function puzzle(level, scene = shuffle(scenes)[0]) {
  const n = 3 + Math.floor((level - 1) / 3);
  const [title, context, names] = scene;
  const solution = shuffle(names.split(" ")).slice(0, n);
  const candidates = orders(solution);
  const clues = [];
  const add = (text, test) => clues.push({ text, test });
  for (const [i, a] of solution.entries()) {
    if (level <= 4)
      add(`«${a}» на месте № ${i + 1}.`, (p) => p.indexOf(a) === i);
    if (level >= 3)
      add(
        `«${a}» не на месте № ${((i + 1) % n) + 1}.`,
        (p) => p.indexOf(a) !== (i + 1) % n,
      );
    for (let j = i + 1; j < n; j++) {
      const b = solution[j];
      add(
        `«${a}» идёт раньше, чем «${b}».`,
        (p) => p.indexOf(a) < p.indexOf(b),
      );
      if (level >= 2 && j === i + 1)
        add(
          `Сразу после «${a}» идёт «${b}».`,
          (p) => p.indexOf(b) - p.indexOf(a) === 1,
        );
      if (level >= 5 && j === i + 2)
        add(
          `Между «${a}» и «${b}» ровно одно место.`,
          (p) => Math.abs(p.indexOf(b) - p.indexOf(a)) === 2,
        );
      if (level >= 7 && j > i + 1)
        add(
          `«${b}» и «${a}» не соседи.`,
          (p) => Math.abs(p.indexOf(b) - p.indexOf(a)) > 1,
        );
      if (level >= 8 && j > i + 1) {
        const c = solution[i + 1];
        add(
          `«${c}» где-то между «${a}» и «${b}».`,
          (p) =>
            (p.indexOf(c) - p.indexOf(a)) * (p.indexOf(c) - p.indexOf(b)) < 0,
        );
      }
    }
  }
  // Берём только те условия, которые сокращают множество допустимых порядков.
  let possible = candidates;
  const selected = [];
  for (const clue of shuffle(clues)) {
    const filtered = possible.filter(clue.test);
    if (filtered.length < possible.length) {
      possible = filtered;
      selected.push(clue);
    }
    if (possible.length === 1) break;
  }
  // Удаляем условия, которые стали лишними после добавления последующих.
  for (let i = selected.length - 1; i >= 0; i--) {
    const others = selected.filter((_, k) => k !== i);
    if (candidates.filter((p) => others.every((c) => c.test(p))).length === 1)
      selected.splice(i, 1);
  }
  const target =
    shuffle(solution.map((_, i) => i)).find(
      (i) => !selected.some((c) => c.text.endsWith(`» на месте № ${i + 1}.`)),
    ) ?? 0;
  const question =
    level % 3 === 0
      ? `Какое место занимает «${solution[target]}»?`
      : `Что на месте № ${target + 1}?`;
  const choices =
    level % 3 === 0 ? solution.map((_, i) => String(i + 1)) : solution;
  const answer = choices[target];
  return {
    title,
    body: context + " " + shuffle(solution).join(", ") + ".",
    lines: selected.map((c) => c.text),
    question,
    choices: shuffle(choices),
    answer,
    why:
      "Условиям соответствует только один порядок. " +
      solution.map((x, i) => `${i + 1}. ${x}`).join(", ") +
      ".",
    selected,
    candidates,
  };
}

export function logic(ctx) {
  const tasks = shuffle(stories[ctx.level - 1])
    .slice(0, 2)
    .map(([question, answer, b, c, why]) => ({
      title: "Задача на логику",
      question,
      answer,
      choices: shuffle([answer, b, c]),
      why,
    }));
  const generated = shuffle(scenes)
    .slice(0, 3)
    .map((scene) => puzzle(ctx.level, scene));
  quiz(ctx, shuffle([...tasks, ...generated]));
}
