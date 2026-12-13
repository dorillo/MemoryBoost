import { sequenceTask, range } from "./patterns.js";
export function sequence(ctx) {
  const { field, level } = ctx;
  let round = 0;
  function demonstrate() {
    const { cells, order, delay } = sequenceTask(level, round);
    const total = order.length;
    field.innerHTML = `<div class="pads grid n${cells === 4 ? 2 : 3}">${range(
      cells,
    )
      .map((i) => `<button disabled>${i + 1}</button>`)
      .join("")}</div><div class="trail" role="status"></div>`;
    const keys = [...field.querySelectorAll("button")],
      trail = field.querySelector(".trail");
    const replies = [];
    function flash(i) {
      const key = keys[order[i]];
      key.className = "flash";
      ctx.info(`Раунд ${round + 1} из 3 · Запомните порядок`, i + 1, total);
      trail.textContent = `Клавиша ${order[i] + 1}`;
      ctx.later(() => {
        key.className = "";
        trail.textContent = "";
      }, delay - 190);
      ctx.later(() => (i + 1 < total ? flash(i + 1) : recall()), delay);
    }
    function recall() {
      ctx.info("Повторите по памяти", 0, total);
      keys.forEach((b, k) => {
        b.disabled = false;
        b.onclick = () => {
          const correct = order[replies.length];
          const ok = k === correct;
          ctx.answer(ok);
          replies.push(k);
          keys.forEach((key) => (key.disabled = true));
          b.className = ok ? "hit" : "miss";
          keys[correct].className = "hit";
          ctx.info(
            ok ? "Верно" : "Нужна клавиша " + (correct + 1),
            replies.length,
            total,
          );
          trail.textContent =
            "Ваш ответ · " + replies.map((x) => x + 1).join(" ");
          ctx.later(
            () => {
              if (replies.length === total) {
                const last = ++round === 3;
                field.insertAdjacentHTML(
                  "beforeend",
                  `<p class="trail">Образец · ${order.map((x) => x + 1).join(" ")}</p><button class="primary next">${last ? "Посмотреть итог" : "Следующий раунд"}</button>`,
                );
                const next = field.querySelector(".next");
                next.onclick = last ? ctx.finish : demonstrate;
                next.focus();
              } else {
                keys.forEach((key) => {
                  key.disabled = false;
                  key.className = "";
                });
                b.focus({ preventScroll: true });
                ctx.resume();
              }
            },
            ok ? 280 : 900,
          );
        };
      });
      keys[0].focus({ preventScroll: true });
      if (!round) ctx.start();
      else ctx.resume();
    }
    ctx.info("Приготовьтесь", 0, total);
    ctx.later(() => flash(0), 650);
  }
  demonstrate();
}
