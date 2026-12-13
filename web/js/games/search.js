import { icon } from "../ui.js";
import { islands, range, table } from "./patterns.js";

function mark(ctx, b, correct, done) {
  ctx.answer(correct);
  b.className = correct ? "hit" : "miss";
  if (correct) {
    b.disabled = true;
    done();
  } else {
    ctx.later(() => b.classList.remove("miss"), 550);
  }
  ctx.resume();
}
export function schulte(ctx) {
  const { cols, numbers } = table(ctx.level);
  let count = 0;
  ctx.field.innerHTML = `<div class="grid schulte-table n${cols}">${numbers.map((n) => `<button>${n}</button>`).join("")}</div>`;
  const prompt = (ok) =>
    ctx.info(
      (ok ? "Найдите число " : "Попробуйте ещё. Найдите ") + (count + 1),
      count,
      numbers.length,
    );
  prompt(true);
  const buttons = [...ctx.field.querySelectorAll("button")];
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        const correct = numbers[i] === count + 1;
        mark(ctx, b, correct, () => {
          count++;
          b.insertAdjacentHTML("beforeend", icon("check", 16));
          buttons.find((key) => !key.disabled)?.focus({ preventScroll: true });
        });
        if (count === numbers.length) {
          ctx.info("Все числа найдены", count, count);
          ctx.later(ctx.finish, 550);
        } else prompt(correct);
      }),
  );
  buttons[0].focus({ preventScroll: true });
  ctx.start();
}

export function locations(ctx) {
  let round = 0;
  const { field } = ctx;
  function preview() {
    const { side, targets } = islands(ctx.level);
    let count = 0;
    ctx.info(`Раунд ${round + 1} из 3 · Запомните клетки`, 0, targets.length);
    field.innerHTML = `<div class="grid beach n${side}">${range(side * side)
      .map(
        (i) =>
          `<button disabled aria-label="Ряд ${Math.floor(i / side) + 1}, столбец ${(i % side) + 1}">${targets.includes(i) ? icon("shell", 36) : ""}</button>`,
      )
      .join("")}</div><button class="primary" id="ready">Я запомнил</button>`;
    const buttons = [...field.querySelectorAll(".grid button")],
      ready = field.querySelector("#ready");
    buttons
      .filter((b) => b.hasChildNodes())
      .forEach((b) => (b.ariaLabel += ", ракушка"));
    ready.focus({ preventScroll: true });
    ready.onclick = () => {
      ready.remove();
      buttons.forEach((b, i) => {
        b.textContent = "";
        b.ariaLabel = b.ariaLabel.replace(", ракушка", "");
        b.disabled = false;
        b.onclick = () => {
          const ok = targets.includes(i);
          mark(ctx, b, ok, () => {
            count++;
            b.innerHTML = icon("shell", 36);
            b.ariaLabel += ", найдена";
            buttons
              .find((key) => !key.disabled)
              ?.focus({ preventScroll: true });
          });
          ctx.info(
            ok ? "Ракушка найдена" : "Пустая клетка",
            count,
            targets.length,
          );
          if (count === targets.length) {
            buttons.forEach((key) => (key.disabled = true));
            ctx.later(++round === 3 ? ctx.finish : preview, 850);
          }
        };
      });
      buttons[0].focus({ preventScroll: true });
      ctx.info("Где были ракушки?", 0, targets.length);
      if (!round) ctx.start();
      else ctx.resume();
    };
  }
  preview();
}
