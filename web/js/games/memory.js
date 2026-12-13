import { icon } from "../ui.js";
export const pictures = Object.entries({
  fish: "Рыба",
  "flower-2": "Цветок",
  apple: "Яблоко",
  guitar: "Гитара",
  "key-round": "Ключ",
  umbrella: "Зонт",
  coffee: "Кофе",
  sailboat: "Парусник",
  leaf: "Лист",
  snail: "Улитка",
  bike: "Велосипед",
  cat: "Кошка",
  star: "Звезда",
  carrot: "Морковь",
  lamp: "Лампа",
  camera: "Фотоаппарат",
  tent: "Палатка",
  mountain: "Горы",
  anchor: "Якорь",
  rabbit: "Кролик",
  crown: "Корона",
  gem: "Кристалл",
  heart: "Сердце",
  music: "Ноты",
  bell: "Колокол",
  "tree-pine": "Сосна",
  bird: "Птица",
  shell: "Ракушка",
  cherry: "Вишня",
  feather: "Перо",
});
export function shuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function memory(ctx) {
  const count = ctx.level + 2;
  const chosen = shuffle(pictures).slice(0, count);
  const deck = shuffle([...chosen, ...chosen]);
  const columns = [3, 4, 5, 4, 5, 4, 6, 5, 6, 6][ctx.level - 1];
  ctx.field.innerHTML = `<div class="board cols${columns}">${deck.map(([key], i) => `<button data-tint="${chosen.indexOf(deck[i]) % 5}" data-index="${i}">${icon(key)}<img src="/art/mark.svg" alt=""></button>`).join("")}</div>
 <button class="primary" id="ready">Я запомнил</button>`;
  const cards = [...ctx.field.querySelectorAll("[data-index]")];
  const ready = ctx.field.querySelector("#ready");
  function show(i, mode) {
    const b = cards[i];
    b.className = mode;
    b.setAttribute(
      "aria-label",
      `Карточка ${i + 1}. ${mode ? deck[i][1] : "Закрыта"}${mode === "matched" ? ". Пара найдена" : ""}`,
    );
    b.disabled = mode === "matched" || mode === "preview";
  }
  cards.forEach((b, i) => show(i, "preview"));
  let first = null,
    busy = true,
    found = 0;
  ctx.info("Запомните расположение рисунков", 0, count);
  ready.onclick = () => {
    ready.remove();
    cards.forEach((b, i) => show(i, ""));
    busy = false;
    ctx.info("Откройте две карточки", 0, count);
    cards[0].focus();
    ctx.start();
  };
  cards.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (busy || first === i || b.disabled) return;
        show(i, "open");
        if (first === null) {
          first = i;
          return;
        }
        const a = first;
        first = null;
        const ok = deck[a][0] === deck[i][0];
        ctx.answer(ok);
        if (ok) {
          found++;
          show(a, "matched");
          show(i, "matched");
          ctx.info("Пара найдена!", found, count);
          if (found === count) ctx.later(ctx.finish, 700);
          else {
            cards.find((c) => !c.disabled).focus({ preventScroll: true });
            ctx.resume();
          }
        } else {
          busy = true;
          ctx.info("Разные рисунки. Попробуйте ещё", found, count);
          ctx.later(() => {
            show(a, "");
            show(i, "");
            busy = false;
            ctx.resume();
          }, 1100);
        }
      }),
  );
}
