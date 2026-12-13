import { main, icon, esc, art } from "./ui.js";
import { memory } from "./games/memory.js";
import { math } from "./games/math.js";
import { logic } from "./games/logic.js";
const games = { memory, math, logic };
function rules({ code, level }) {
  return {
    math: [
      "Решите пять цепочек. Сначала запомните число.",
      "Нажимайте «Дальше» или смахивайте влево. Выполняйте действия в порядке показа.",
      "Выберите ответ. После каждого решения можно проверить ход вычислений.",
    ],
    logic: [
      "Вас ждут пять историй. Читайте условия в своём темпе.",
      "В задачах на порядок каждое место занимает только один предмет.",
      "Выберите один ответ и проверьте объяснение.",
    ],
    memory: [
      `На поле ${(level + 2) * 2} ${level >= 9 ? "карточки" : "карточек"}. У каждого рисунка есть пара.`,
      "Запомните рисунки и нажмите «Я запомнил».",
      "Открывайте по две карточки. Найдите все пары за меньшее число попыток.",
    ],
  }[code];
}
export function prepare(g, finish, signal) {
  main.innerHTML = `<a class="text" href="/games">${icon("arrow-left")}Игры</a>
 <div class="intro"><div class="thumb ${g.code}">${art(g)}</div><div><span class="muted">Уровень ${g.level} из 10</span>
 <h1>${esc(g.title)}</h1><ol>${rules(g)
   .map((r) => `<li>${r}</li>`)
   .join("")}</ol>
 <button class="primary" id="start">${icon("play")}Начать</button></div></div>`;
  main.querySelector("#start").onclick = () => run(g, finish, signal);
}
function run(g, save, signal) {
  main.innerHTML = `<div class="arena"><div class="heading"><h2>${esc(g.title)}</h2><a class="text" href="/games">${icon("x")}Выйти</a></div>
 <canvas width="840" height="8" aria-hidden="true"></canvas>
 <div class="row message" role="status"></div><div id="field"></div></div>`;
  window.scrollTo(0, 0);
  main.focus();
  const canvas = main.querySelector("canvas"),
    message = main.querySelector(".message");
  const pen = canvas.getContext("2d");
  const result = {
    id: crypto.randomUUID(),
    code: g.code,
    level: g.level,
    errors: 0,
    attempts: 0,
    elapsed: 0,
  };
  let since;
  function info(label, n, total) {
    pen.fillStyle = getComputedStyle(document.body).getPropertyValue("--line");
    pen.fillRect(0, 0, 840, 8);
    pen.fillStyle = getComputedStyle(document.body).getPropertyValue(
      "--accent",
    );
    pen.fillRect(0, 0, (840 * n) / total, 8);
    message.innerHTML = `<span>${esc(label)}</span><strong>${n} / ${total}</strong>`;
  }
  function resume() {
    since = performance.now();
  }
  function start() {
    result.started = new Date().toISOString();
    resume();
  }
  function answer(ok) {
    result.elapsed += Math.max(1, Math.round(performance.now() - since));
    result.attempts++;
    if (!ok) result.errors++;
  }
  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    signal.addEventListener("abort", () => clearTimeout(id), { once: true });
  }
  function finish() {
    save({ ...result, finished: new Date().toISOString() });
  }
  games[g.code]({
    field: main.querySelector("#field"),
    level: g.level,
    info,
    start,
    resume,
    answer,
    later,
    finish,
    signal,
  });
}
