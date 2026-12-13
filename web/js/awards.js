import { main, icon, esc, date } from "./ui.js";
import { state } from "./store.js";

const groups = [
  "Первые шаги",
  "Опыт",
  "Точность",
  "Мастерство",
  "Память",
  "Математика",
  "Логика",
  "Внимание",
  "Разнообразие",
  "Особые достижения",
];
function medal(b) {
  const progress = `<span class="muted">${b.current} из ${b.target}</span>`;
  return `<article class="row ${b.awarded ? "earned" : "locked"}"><svg class="medal" viewBox="0 0 96 108" aria-hidden="true"><use href="/art/awards.svg#${b.code}"/></svg>
 <div><h3>${esc(b.title)}</h3><p>${esc(b.description)}</p>
 ${b.awarded ? `<span class="muted">${icon("check", 18)} Получено ${date(b.awarded, { dateStyle: "long" })}</span>` : `<div class="row">${icon("lock-keyhole", 17)}<progress aria-label="${esc(b.title)}" value="${b.current}" max="${b.target}"></progress>${progress}</div>`}</div></article>`;
}
export function awards() {
  const all = state.badges;
  const earned = all.filter((b) => b.awarded).length;
  main.innerHTML = `<div class="heading"><h1>Награды</h1><span>Получено ${earned} из ${all.length}</span></div>
 <div class="award-filters"><div class="filters">${["Все", "Полученные", "Закрытые"].map((t, i) => `<button data-status="${i}" aria-pressed="${i === 0}">${t}</button>`).join("")}</div>
 <select aria-label="Категория"><option value="">Все категории</option>${groups.map((t) => `<option>${t}</option>`).join("")}</select></div>
 <div id="medals"></div>`;
  let status = 0;
  const category = main.querySelector("select");
  const buttons = main.querySelectorAll("[data-status]");
  function draw() {
    buttons.forEach((b) =>
      b.setAttribute("aria-pressed", Number(b.dataset.status) === status),
    );
    main.querySelector("#medals").innerHTML =
      groups
        .filter((g) => !category.value || g === category.value)
        .map((g) => {
          const list = all.filter(
            (b) =>
              b.category === g &&
              (!status || Boolean(b.awarded) === (status === 1)),
          );
          return list.length
            ? `<h2 class="section">${g}</h2><div class="awards">${list.map(medal).join("")}</div>`
            : "";
        })
        .join("") ||
      "<p class='section'>В этой категории нет таких наград.</p>";
  }
  category.onchange = draw;
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        status = Number(b.dataset.status);
        draw();
      }),
  );
  draw();
}
