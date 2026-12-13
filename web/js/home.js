import { main, icon, art, esc, categories, date } from "./ui.js";
export function feature(g, label) {
  return `<section class="feature ${g.code}">${art(g)}<div>
 <strong class="row">${icon("sun")}${label}</strong>
 <h2>${esc(g.title)}</h2><p>${esc(g.description)}</p>
 <a class="primary" href="/games/${g.code}">Начать тренировку ${icon("arrow-right")}</a>
 </div></section>`;
}
function line(g, compact) {
  return `<a class="game-link" href="/games/${g.code}"><div class="thumb ${g.code}">${art(g)}</div><div>
 <span class="muted">${categories[g.code]} · Уровень ${g.level}</span><h3>${esc(g.title)}</h3>
 ${compact ? "" : `<p>${esc(g.description)}</p>`}</div>${icon("chevron-right")}</a>`;
}
export function home({ user, games, recommend }) {
  const day = new Date(),
    hour = day.getHours();
  const pick = games.find((g) => g.code === recommend) || games[0];
  const others = games.filter((g) => g !== pick);
  main.innerHTML = `<div class="heading"><h1>${hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер"}${user ? ", " + esc(user.name) : ""}!</h1>
 <span class="muted row">${icon("calendar-days", 21)}${date(day, { weekday: "long", day: "numeric", month: "long" })}</span></div>
 ${pick ? feature(pick, "Тренировка дня") : "<p>Пока нет доступных игр.</p>"}
 ${
   others.length
     ? `<div class="heading section"><h2>Другие игры</h2><a class="text" href="/games">Все игры ${icon("arrow-right", 20)}</a></div>
 <div class="suggestions">${others.map((g) => line(g, true)).join("")}</div>`
     : ""
 }`;
}
export function catalog({ games }) {
  main.innerHTML = `<h1>Игры</h1><div class="filters" role="group" aria-label="Тип тренировки">${Object.entries(
    { all: "Все", ...categories },
  )
    .map(
      ([code, title]) =>
        `<button data-filter="${code}" aria-pressed="${code === "all"}">${title}</button>`,
    )
    .join("")}</div><div id="list"></div>`;
  const select = (code) => {
    main
      .querySelectorAll("[data-filter]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.filter === code),
      );
    main.querySelector("#list").innerHTML =
      games
        .filter((g) => code === "all" || g.code === code)
        .map((g) => line(g, false))
        .join("") || "<p>Игры этой категории пока недоступны.</p>";
  };
  select("all");
  main
    .querySelectorAll("[data-filter]")
    .forEach((b) => (b.onclick = () => select(b.dataset.filter)));
}
