import { date, esc, icon } from "./ui.js";

export function calendar(root, rows) {
  const now = new Date();
  let chosen = new Date(rows[0].started);
  const groups = new Map();
  for (const row of rows) {
    const key = new Date(row.started).toDateString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  function draw(focus) {
    const y = chosen.getFullYear(),
      m = chosen.getMonth();
    const month = new Date(y, m, 1);
    const shift = (month.getDay() + 6) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const selected = groups.get(chosen.toDateString()) || [];
    const titles = new Map();
    for (const item of selected)
      titles.set(item.title, (titles.get(item.title) || 0) + 1);
    root.innerHTML = `<h2 class="section">Календарь занятий</h2><div class="calendar">
    <div><div class="heading"><button id="prev" aria-label="Предыдущий месяц">${icon("arrow-left")}</button>
    <h3>${date(month, { month: "long", year: "numeric" })}</h3>
    <button id="forward" aria-label="Следующий месяц" ${new Date(y, m + 1, 1) > now ? "disabled" : ""}>${icon("arrow-right")}</button></div>
    <div class="dates">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => `<span>${d}</span>`).join("")}${"<span></span>".repeat(shift)}
    ${Array.from({ length: days }, (_, i) => {
      const d = new Date(y, m, i + 1),
        count = groups.get(d.toDateString())?.length || 0;
      return `<button data-day="${i + 1}" aria-pressed="${chosen.getDate() === i + 1}" ${d > now ? "disabled" : ""}>${i + 1}<span class="sr">${date(d).replace(/^\d+ /, "")}, тренировок</span>${count ? `<small>${count}</small>` : '<span class="sr">0</span>'}</button>`;
    }).join("")}</div></div>
    <div aria-live="polite"><h3>${date(chosen, { day: "numeric", month: "long", year: "numeric" })}</h3>
    <p>${selected.length ? "Тренировок — " + selected.length : "В этот день тренировок не было."}</p>
    ${[...titles].map(([t, n]) => `<p class="row">${esc(t)}<strong>${n}</strong></p>`).join("")}</div></div>`;
    root.querySelectorAll("[data-day]").forEach(
      (b) =>
        (b.onclick = () => {
          chosen = new Date(y, m, Number(b.dataset.day));
          draw("[aria-pressed=true]");
        }),
    );
    for (const [id, diff] of [
      ["#prev", -1],
      ["#forward", 1],
    ]) {
      root.querySelector(id).onclick = () => {
        chosen = new Date(y, m + diff, 1);
        draw(id);
      };
    }
    if (focus) root.querySelector(focus).focus({ preventScroll: true });
  }
  draw();
}
