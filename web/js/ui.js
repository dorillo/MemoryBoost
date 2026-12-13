export const main = document.querySelector("main");
export const icon = (name, size = 24) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="/art/icons.svg#${name}"/></svg>`;
export const esc = (value) =>
  String(value ?? "").replace(
    /[<>"'&]/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "&": "&amp;" })[
        c
      ],
  );
export const categories = {
  memory: "Память",
  math: "Внимание",
  logic: "Логика",
};
export const art = (game) => `<img alt="" src="/art/${game.code}.svg">`;
export const date = (value, options = { day: "numeric", month: "long" }) =>
  new Date(value).toLocaleDateString("ru-RU", options);
let timer;
export function toast(text) {
  const box = document.querySelector("#toast");
  box.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => (box.textContent = ""), 4500);
}
export function nav(user, route) {
  document.querySelector("header").innerHTML =
    `<div class="wrap"><a class="brand" href="/"><img src="/art/mark.svg" width="44" height="44" alt="">MemoryBoost</a>
 <nav aria-label="Разделы">${[
   ["", "house", "Главная"],
   ["games", "layout-grid", "Игры"],
   ["stats", "chart-no-axes-column", "Прогресс"],
   ["awards", "trophy", "Награды"],
 ]
   .map(
     ([href, i, title]) =>
       `<a href="/${href}" ${route === href ? 'aria-current="page"' : ""}>${icon(i, 22)}${title}</a>`,
   )
   .join("")}</nav>
 <a class="account" href="/${user ? "profile" : "login"}">${icon("user-round")}<span>${user ? esc(user.name) : "Войти"}</span></a></div>`;
}
