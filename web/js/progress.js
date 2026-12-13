import { main, icon, esc, toast, date, art } from "./ui.js";
import { api, refresh, state } from "./store.js";

const accuracy = (r) =>
  Math.round(((r.attempts - r.errors) * 100) / r.attempts);
const seconds = (r) => Number((r.elapsed / r.attempts / 1000).toFixed(2));
const secondsText = (r) => seconds(r).toLocaleString("ru-RU") + " с";
const points = (r) => accuracy(r) * r.level;
function metrics(items) {
  return `<dl class="metrics">${items.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
}
export function summary(game, row, guest = false) {
  const next = state.games.find((g) => g.code === game.code)?.level;
  const waiting = state.queue.some((r) => r.id === row.id);
  const old = state.history.find(
    (s) => s.id !== row.id && s.code === game.code,
  );
  main.innerHTML = `<section class="summary"><div class="thumb ${game.code}">${art(game)}</div>
 <h1>Тренировка завершена</h1><p>${esc(game.title)} · Уровень ${row.level}</p>
 ${metrics([
   ["Точность", accuracy(row) + "%"],
   ["Ошибки", row.errors],
   ["Среднее время", secondsText(row)],
   ["Очки", points(row)],
 ])}
 ${old ? `<p>В прошлый раз — ${accuracy(old)}% верных ответов, в среднем ${secondsText(old)}.</p>` : ""}
 ${guest ? '<a class="text" href="/login">Войти и сохранить результат</a>' : `<p role="status">${waiting ? "Сохранено на устройстве. Отправим при подключении." : "Результат сохранён." + (next ? " Следующий уровень — " + next + "." : "")}</p>`}
 <div class="row"><a class="primary" href="/games/${game.code}">${icon("rotate-ccw")}Сыграть ещё</a><a class="text" href="/${guest ? "games" : "stats"}">${guest ? "Все игры" : "Прогресс"}${icon("chevron-right")}</a></div></section>`;
}
export function awards() {
  const icons = {
    start: "award",
    exact: "target",
    variety: "compass",
    ten: "medal",
    top: "trophy",
    regular: "calendar-days",
  };
  main.innerHTML = `<h1>Награды</h1><p class="muted">Получено ${state.badges.filter((b) => b.awarded).length} из ${state.badges.length}</p>
 <div class="awards">${state.badges.map((b) => `<article class="row ${b.awarded ? "earned" : ""}">${icon(icons[b.code], 40)}<div><h3>${esc(b.title)}</h3><p>${esc(b.description)}</p><span class="muted">${b.awarded ? icon("check", 18) + " Получено " + date(b.awarded, { dateStyle: "long" }) : "Пока не получено"}</span></div></article>`).join("")}</div>`;
}
function graph(title, values, unit) {
  const max = unit === "%" ? 100 : Math.max(0.01, ...values);
  const pairs = values.map((v, i) => [
    14 + (i * 372) / (values.length - 1),
    115 - (v / max) * 100,
  ]);
  return `<figure><figcaption>${title} <strong>${values.at(-1)}${unit}</strong></figcaption>
 <svg role="img" aria-label="${title}, от ранних к поздним: ${values.join(", ")} ${unit}" viewBox="0 0 400 130">
 <path d="M14 15H386 M14 65H386 M14 115H386" stroke="var(--line)" fill="none"/>
 <polyline fill="none" stroke="currentColor" stroke-width="3" points="${pairs.map((p) => p.join(",")).join(" ")}"/>
 ${pairs.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="5" fill="currentColor"><title>${values[i]}${unit}</title></circle>`).join("")}</svg>
 <div class="row muted"><span>${values[0]}${unit}</span><span>${values.at(-1)}${unit}</span></div></figure>`;
}
export function stats(selected = "all") {
  const { history, games, queue } = state;
  const names = new Map([...history, ...games].map((g) => [g.code, g.title]));
  if (!names.has(selected)) selected = "all";
  const rows = history.filter((s) => selected === "all" || s.code === selected);
  const total = rows.reduce((n, r) => n + r.attempts, 0);
  const errors = rows.reduce((n, r) => n + r.errors, 0);
  const avg = rows.reduce((n, r) => n + r.elapsed, 0) / total;
  const recent = rows.slice(0, 12).reverse();
  main.innerHTML = `<div class="heading"><h1>Прогресс</h1><select aria-label="Игра"><option value="all">Все игры</option>${[...names].map(([key, title]) => `<option value="${key}" ${key === selected ? "selected" : ""}>${esc(title)}</option>`).join("")}</select></div>
 ${queue.map((r) => `<p class="muted">${esc(names.get(r.code))} · ${accuracy(r)}% · Ожидает отправки</p>`).join("")}
 ${
   rows.length
     ? `
 ${metrics([
   ["Тренировки", rows.length],
   ["Точность", Math.round(100 - (100 * errors) / total) + "%"],
   ["Среднее время", secondsText({ elapsed: avg, attempts: 1 })],
   ["Очки", rows.reduce((n, r) => n + r.score, 0)],
 ])}
 ${
   rows.length > 1
     ? `<h2>Последние тренировки</h2><p class="muted">От ${date(recent[0].started)} до ${date(recent.at(-1).started)} · ${recent.length} из ${rows.length}</p>
 <div class="charts">${graph("Точность", recent.map(accuracy), "%")}${graph("Время ответа", recent.map(seconds), " с")}</div>`
     : ""
 }
 <h2 class="section">История</h2>
 <div id="history"></div>`
     : '<p>Здесь появятся результаты завершённых тренировок.</p><a class="text" href="/games">Выбрать игру</a>'
 }`;
  main.querySelector("select").onchange = (e) => stats(e.target.value);
  let shown = 0;
  function more() {
    main.querySelector("#more")?.remove();
    const box = main.querySelector("#history");
    const batch = rows.slice(shown, shown + 20);
    box.insertAdjacentHTML(
      "beforeend",
      batch
        .map(
          (r) => `<article class="history-row">
 <div><h3>${esc(r.title)}</h3><span class="muted">${new Date(r.started).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })} · Уровень ${r.level}</span></div>
 <div><strong>${accuracy(r)}% · ${secondsText(r)}</strong><p class="muted">Ошибки — ${r.errors} из ${r.attempts} · Очки — ${r.score}</p></div>
 <button aria-label="Удалить результат" data-id="${r.id}">${icon("trash-2")}</button></article>`,
        )
        .join(""),
    );
    shown += batch.length;
    if (shown < rows.length) {
      box.insertAdjacentHTML(
        "beforeend",
        '<button id="more" class="text">Показать ещё</button>',
      );
      box.querySelector("#more").onclick = more;
    }
    box.querySelectorAll("[data-id]").forEach(
      (b) =>
        (b.onclick = async () => {
          if (!confirm("Удалить тренировку и пересчитать уровень и награды?"))
            return;
          await api("sessions/" + b.dataset.id, "DELETE");
          await refresh();
          stats(selected);
          toast("Результат удалён");
        }),
    );
  }
  if (rows.length) more();
}
