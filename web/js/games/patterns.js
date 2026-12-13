import { shuffle } from "./memory.js";

export function range(count) {
  return Array.from({ length: count }, (_, i) => i);
}
export function sequenceTask(level, round) {
  const cells = level < 4 ? 4 : level < 7 ? 6 : 9;
  const order = [];
  for (let i = 0; i < level + 2 + round; i++) {
    // Соседние вспышки должны различаться даже при медленной перерисовке.
    order.push(shuffle(range(cells).filter((n) => n !== order.at(-1)))[0]);
  }
  return { cells, order, delay: 1250 - 55 * level };
}
export function table(level) {
  const [cols, rows] = [
    [3, 2],
    [3, 3],
    [4, 3],
    [4, 4],
    [5, 4],
    [6, 4],
    [5, 5],
    [6, 5],
    [5, 7],
    [6, 6],
  ][level - 1];
  return { cols, numbers: shuffle(range(cols * rows).map((i) => i + 1)) };
}
export function islands(level) {
  const side = level < 3 ? 3 : level < 6 ? 4 : level < 9 ? 5 : 6;
  return { side, targets: shuffle(range(side * side)).slice(0, level + 2) };
}

export const colors = [
  "Синий",
  "Красный",
  "Зелёный",
  "Чёрный",
  "Фиолетовый",
  "Коричневый",
];
export function words(level) {
  const palette = shuffle(range(colors.length)).slice(
    0,
    3 + Math.floor((level - 1) / 3),
  );
  let last;
  return range(level + 5).map((_, i) => {
    const ink = shuffle(palette.filter((n) => n !== last))[0];
    last = ink;
    const word = shuffle(palette.filter((n) => n !== ink))[0];
    const options =
      level < 4
        ? palette
        : level < 7
          ? palette
              .slice(i % palette.length)
              .concat(palette.slice(0, i % palette.length))
          : shuffle(palette);
    return { ink, word, options };
  });
}

const families = [
  [
    "фрукты",
    [
      "яблоко",
      "груша",
      "слива",
      "лимон",
      "персик",
      "банан",
      "апельсин",
      "манго",
    ],
  ],
  [
    "птицы",
    ["сова", "синица", "дятел", "грач", "ласточка", "воробей", "аист", "орёл"],
  ],
  [
    "мебель",
    ["шкаф", "стол", "тумба", "кровать", "комод", "кресло", "диван", "стул"],
  ],
  [
    "цветы",
    ["роза", "тюльпан", "пион", "мак", "ирис", "лилия", "ромашка", "астра"],
  ],
  [
    "деревья",
    ["сосна", "берёза", "осина", "клён", "липа", "дуб", "ольха", "ель"],
  ],
  [
    "посуда",
    [
      "блюдце",
      "чашка",
      "чайник",
      "кружка",
      "бокал",
      "тарелка",
      "кувшин",
      "миска",
    ],
  ],
  [
    "музыкальные инструменты",
    [
      "скрипка",
      "арфа",
      "флейта",
      "рояль",
      "гитара",
      "домра",
      "барабан",
      "виолончель",
    ],
  ],
  [
    "одежда",
    [
      "пальто",
      "брюки",
      "рубашка",
      "платье",
      "шорты",
      "юбка",
      "жилет",
      "куртка",
    ],
  ],
];
export function oddTasks(level) {
  const count = 3 + Math.ceil(level / 2);
  const icons = shuffle([
    "apple",
    "cherry",
    "fish",
    "feather",
    "shell",
    "star",
    "mountain",
    "leaf",
    "bird",
    "flower-2",
    "bell",
    "heart",
    "gem",
    "tree-pine",
    "umbrella",
    "coffee",
  ]);
  const groups = shuffle(families);
  return shuffle([
    "family",
    "shape",
    "pattern",
    "family",
    level < 4 ? "shape" : "pattern",
  ]).map((type, index) => {
    const answer = Math.floor(Math.random() * count);
    if (type === "family") {
      const [kind, pool] = groups[index];
      const items = shuffle(pool).slice(0, count);
      items[answer] = shuffle(groups[(index + 1) % groups.length][1])[0];
      return {
        items,
        answer,
        type,
        why: `Остальные слова относятся к группе «${kind}».`,
        pool,
      };
    }
    const [a, b, c] = icons.slice(index * 3, index * 3 + 3);
    const length = type === "shape" ? 1 : 2 + Math.floor(level / 2);
    const symbols = range(length).map((_, i) => [a, b, c][i % 3]);
    const error = Math.floor(Math.random() * length);
    const items = range(count).map((_, i) => {
      const arr = [...symbols];
      if (i === answer)
        arr[error] =
          [a, b, c].find((s) => s !== arr[error] && !arr.includes(s)) ||
          [a, b, c].find((s) => s !== arr[error]);
      return arr;
    });
    return {
      items,
      answer,
      type,
      why:
        length === 1
          ? "Все остальные рисунки одинаковы."
          : `В этом ряду отличается рисунок на месте ${error + 1}.`,
    };
  });
}
