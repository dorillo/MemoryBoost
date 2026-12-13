import { main, nav, toast, esc } from "./ui.js";
import { home, catalog } from "./home.js";
import { prepare } from "./play.js";
import { refresh, save, state } from "./store.js";
import { auth, profile, settings, help, admin } from "./account.js";
import { stats, summary, awards } from "./progress.js";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((registration) => {
      const inform = () =>
        toast(
          "Обновление готово. Закройте вкладки приложения и откройте его снова.",
        );
      if (registration.waiting) inform();
      registration.addEventListener("updatefound", () => {
        const installing = registration.installing;
        installing?.addEventListener("statechange", () => {
          if (
            installing.state === "installed" &&
            navigator.serviceWorker.controller
          )
            inform();
        });
      });
    })
    .catch(() =>
      toast(
        "Не удалось подготовить офлайн-режим. Обновите страницу при устойчивой связи.",
      ),
    );
}
let screen,
  guestResult,
  currentResult,
  requested,
  playing = false;
function go(path) {
  history.pushState(null, "", path);
  render();
}
function failure(err) {
  main.innerHTML = `<h1>Не удалось загрузить страницу</h1><p>${esc(err.message)}</p><button class="text">Попробовать ещё раз</button>`;
  main.querySelector("button").onclick = () => location.reload();
}
async function completed(game, result, owner, signal) {
  playing = false;
  if (owner) {
    main.innerHTML = '<p role="status">Сохраняем результат…</p>';
    try {
      await save({ ...result, owner });
    } catch (err) {
      if (!signal.aborted) {
        failure(err);
        main.querySelector("button").onclick = () =>
          completed(game, result, owner, signal);
      }
      return;
    }
  } else guestResult = { game, result };
  if (!signal.aborted) {
    if (owner) currentResult = { game, result };
    summary(game, result, !owner);
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
async function signedIn() {
  if (guestResult) {
    const { game, result } = guestResult;
    guestResult = null;
    await save({ ...result, owner: state.user.id });
    toast("Тренировка сохранена");
  }
  go(requested || "/");
  requested = null;
}
function remind() {
  const user = state.user;
  const today = new Date().toDateString();
  if (
    !user?.settings.reminders ||
    state.history.some((s) => new Date(s.started).toDateString() === today)
  )
    return;
  const key = "remind:" + user.id;
  if (localStorage.getItem(key) !== today) {
    localStorage.setItem(key, today);
    toast("Сегодня вы ещё не занимались. Выберите игру для тренировки.");
  }
}
async function render() {
  currentResult = null;
  screen?.abort();
  screen = new AbortController();
  const signal = screen.signal;
  const [, route, code] = location.pathname.split("/");
  const { user, games } = state;
  document.documentElement.dataset.theme = user?.settings.theme || "light";
  nav(user, route);
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
  playing = false;
  const pages = {
    stats: () => stats(),
    awards,
    settings: () => settings(go),
    profile: () => profile(go),
    admin: () => admin(signal),
  };
  try {
    if (!route) {
      home(state);
      remind();
    } else if (route === "games" && !code) catalog(state);
    else if (route === "games" && games.some((g) => g.code === code)) {
      const g = games.find((g) => g.code === code);
      prepare(g, (r) => completed(g, r, user?.id, signal), signal);
      main
        .querySelector("#start")
        .addEventListener("click", () => (playing = true));
    } else if (route === "help") help();
    else if (
      ["login", "register"].includes(route) ||
      (Object.hasOwn(pages, route) && !user)
    ) {
      if (user) profile(go);
      else {
        if (Object.hasOwn(pages, route)) requested = location.pathname;
        auth(route === "register", signedIn);
      }
    } else if (Object.hasOwn(pages, route)) {
      main.innerHTML = '<p role="status">Загружаем данные…</p>';
      await pages[route]();
    } else
      main.innerHTML =
        '<h1>Страница недоступна</h1><a class="text" href="/">На главную</a>';
    const meta = document.querySelector("meta[name=description]");
    if (code && route === "games")
      meta.content =
        games.find((g) => g.code === code)?.description || "Игры MemoryBoost";
    else
      meta.content =
        route === "games"
          ? "Каталог упражнений на память, внимание и логику."
          : "Тренажёр памяти. Ищите пары, считайте в уме и решайте логические задачи.";
    document.title =
      (main.querySelector("h1")?.textContent && route
        ? main.querySelector("h1").textContent
        : "Тренажёр памяти") + " · MemoryBoost";
  } catch (e) {
    if (!signal.aborted) failure(e);
  }
}
window.addEventListener("unhandledrejection", (e) => {
  e.preventDefault();
  toast(e.reason?.message || "Проверьте соединение и повторите действие.");
});
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (
    !a ||
    e.defaultPrevented ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    a.origin !== location.origin ||
    a.hash
  )
    return;
  e.preventDefault();
  if (playing && !confirm("Завершить игру без сохранения?")) return;
  go(a.pathname);
});
window.addEventListener("popstate", () => render());
async function reconnect() {
  const id = state?.user?.id;
  const old = state?.queue.length;
  await refresh();
  if (old && currentResult && id === state.user?.id && !state.queue.length)
    summary(currentResult.game, currentResult.result);
  if (
    id !== state.user?.id ||
    (!playing && ["/stats", "/awards", "/"].includes(location.pathname))
  )
    render();
}
window.addEventListener("online", reconnect);
window.addEventListener("offline", () => {
  document.querySelector("#network").textContent =
    "Нет интернета. Игры доступны офлайн.";
});
setInterval(() => {
  if (
    navigator.onLine &&
    !document.hidden &&
    document.querySelector("#network").textContent
  )
    reconnect();
}, 5000);
try {
  await refresh();
  await render();
} catch (e) {
  failure(e);
}
