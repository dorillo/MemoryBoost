import { esc, icon } from "../ui.js";
import { path } from "./canvas.js";
export function quiz(ctx, tasks) {
  const { field } = ctx;
  let round = 0;
  function next() {
    window.scrollTo(0, 0);
    const task = tasks[round];
    ctx.info(task.title || "Цепочка действий", round + 1, tasks.length);
    if (round === 0) ctx.start();
    else ctx.resume();
    if (task.steps) sequence(task, ask);
    else ask(task);
  }
  function sequence(task, done) {
    let step = 0;
    field.innerHTML = `<div class="chain"><span></span><canvas width="640" height="72" aria-hidden="true"></canvas><strong aria-live="polite"></strong>
 <button class="primary">Дальше ${icon("arrow-right")}</button><p class="muted">Можно смахнуть влево</p></div>`;
    const button = field.querySelector("button");
    function render() {
      path(field.querySelector("canvas"), task.steps.length, step);
      field.querySelector("span").textContent =
        step === 0
          ? "Начните с числа"
          : `Действие ${step} из ${task.steps.length - 1}`;
      field.querySelector("strong").textContent = task.steps[step];
      if (step === task.steps.length - 1) button.textContent = "Выбрать ответ";
    }
    render();
    button.focus();
    button.onclick = () =>
      ++step === task.steps.length ? done(task) : render();
    let x, y;
    const panel = field.querySelector(".chain");
    panel.ontouchstart = (e) => {
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
    };
    panel.ontouchend = (e) => {
      if (
        x - e.changedTouches[0].clientX > 65 &&
        Math.abs(y - e.changedTouches[0].clientY) < 45
      )
        button.click();
    };
  }
  function ask(t) {
    field.innerHTML = `<section class="task">
 ${t.body ? `<p>${esc(t.body)}</p><ul>${t.lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>` : ""}
 <h3 tabindex="-1">${esc(t.question)}</h3>
 <div class="choices ${t.steps ? "numbers" : ""}">${t.choices.map((c) => `<button>${esc(c)}</button>`).join("")}</div>
 <div role="status"></div></section>`;
    field.querySelector("h3").focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const options = [...field.querySelectorAll("button")];
    for (const option of options)
      option.onclick = () => {
        const ok = option.textContent === t.answer;
        ctx.answer(ok);
        for (const b of options) {
          b.disabled = true;
          if (b.textContent === t.answer) {
            b.className = "right";
            b.insertAdjacentHTML("beforeend", icon("check"));
          } else if (b === option) {
            b.className = "wrong";
            b.insertAdjacentHTML("beforeend", icon("x"));
          }
        }
        round++;
        const feedback = field.querySelector("[role=status]");
        feedback.innerHTML = `<strong>${ok ? "Верно!" : "Правильный ответ — " + esc(t.answer) + "."}</strong> ${esc(t.why)}`;
        feedback.insertAdjacentHTML(
          "afterend",
          `<button class="primary next">${round === tasks.length ? "Посмотреть итог" : "Дальше"}${icon("arrow-right")}</button>`,
        );
        const btn = field.querySelector(".next");
        btn.onclick = round === tasks.length ? ctx.finish : next;
        btn.focus();
      };
  }
  next();
}
