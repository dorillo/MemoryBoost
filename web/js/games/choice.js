import { icon } from "../ui.js";
import { pictures } from "./memory.js";
import { oddTasks, words, colors } from "./patterns.js";
const names = new Map(pictures);

function series(ctx, tasks, render) {
  const { field } = ctx;
  let i = 0;
  function next() {
    const { prompt, body, options, answer, why, layout } = render(tasks[i]);
    ctx.info(prompt, i + 1, tasks.length);
    field.innerHTML = `<div class="task">${body}<div class="choices ${layout}">${options.map((option) => `<button>${option}</button>`).join("")}</div><div role="status"></div></div>`;
    const buttons = [...field.querySelectorAll("button")];
    buttons.forEach(
      (b, k) =>
        (b.onclick = () => {
          const ok = k === answer;
          ctx.answer(ok);
          buttons.forEach((key) => (key.disabled = true));
          buttons[answer].className = "right";
          buttons[answer].insertAdjacentHTML("beforeend", icon("check", 20));
          if (!ok) {
            b.className = "wrong";
            b.insertAdjacentHTML("beforeend", icon("x", 20));
          }
          field.querySelector("[role=status]").textContent =
            (ok ? "Верно! " : "Ответ неверный. ") + why;
          const last = ++i === tasks.length;
          field.insertAdjacentHTML(
            "beforeend",
            `<button class="primary next">${last ? "Посмотреть итог" : "Дальше"} ${icon("arrow-right")}</button>`,
          );
          const btn = field.querySelector(".next");
          btn.onclick = last ? ctx.finish : next;
          btn.focus();
        }),
    );
    window.scrollTo(0, 0);
    buttons[0].focus({ preventScroll: true });
    if (!i) ctx.start();
    else ctx.resume();
  }
  next();
}
export function color(ctx) {
  series(ctx, words(ctx.level), ({ ink, word, options }) => ({
    prompt: "Какого цвета буквы?",
    layout: "swatches",
    body: `<p class="ink ink${ink}">${colors[word]}</p>`,
    options: options.map(
      (n) => `<span><i class="ink${n}"></i>${colors[n]}</span>`,
    ),
    answer: options.indexOf(ink),
    why: "Цвет букв — " + colors[ink].toLowerCase() + ".",
  }));
}
export function odd(ctx) {
  series(ctx, oddTasks(ctx.level), ({ items, answer, type, why }) => ({
    prompt:
      type === "family"
        ? "Какое слово лишнее?"
        : type === "shape"
          ? "Найдите другой рисунок"
          : "Какой ряд отличается?",
    body: "",
    layout: type,
    answer,
    why,
    options: items.map((item) =>
      typeof item === "string"
        ? item
        : `<span role="img" aria-label="${item.map((s) => names.get(s)).join(", ")}">${item.map((s) => icon(s, 40)).join("")}</span>`,
    ),
  }));
}
