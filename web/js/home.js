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
 <span class="muted">${categories[g.category]} · Уровень ${g.level}</span><h3>${esc(g.title)}</h3>
 ${compact ? "" : `<p>${esc(g.description)}</p>`}</div>${icon("chevron-right")}</a>`;
}
export function home({ user, games, recommend }) {
  const day = new Date(),
    hour = day.getHours();
  const pick = games.find((g) => g.code === recommend) || games[0];
  const others = games.filter((g) => g !== pick).slice(0, 2);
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
        .filter((g) => code === "all" || g.category === code)
        .map((g) => line(g, false))
        .join("") || "<p>Игры этой категории пока недоступны.</p>";
  };
  select("all");
  main
    .querySelectorAll("[data-filter]")
    .forEach((b) => (b.onclick = () => select(b.dataset.filter)));
}

export function welcome(games) {
  main.innerHTML = `<section class="feature welcome">${art({ code: "welcome" })}<div>
 <h1>Тренировки памяти и внимания</h1>
 <p>Запоминайте рисунки, считайте в уме и решайте задачи в своём темпе. После первого входа можно играть без интернета.</p>
 <a class="primary" href="/register">Создать аккаунт ${icon("arrow-right")}</a>
 </div></section>
 <h2 class="section">Во что можно поиграть</h2>
 <div class="showcase">${games.map((g) => `<div class="sample"><div class="thumb ${g.code}">${art(g)}</div><div><h3>${esc(g.title)}</h3><p>${esc(g.description)}</p></div></div>`).join("") || "Пока нет доступных игр."}</div>
 <section class="guide"><div><h2>Как меняется сложность</h2><p>В каждой игре десять уровней. После тренировки приложение учитывает точность и время ответа. Следующее задание может стать чуть сложнее или проще.</p><p>В разделе «Прогресс» можно сравнить результаты и посмотреть календарь занятий.</p></div>
 <div><h2>Установка на телефон</h2><p><strong>Android</strong> · В меню Chrome выберите «Добавить на главный экран», затем «Установить».</p>
 <p><strong>iPhone</strong> · В Safari нажмите «Поделиться», выберите «На экран Домой» и нажмите «Добавить».</p></div></section>`;
}
