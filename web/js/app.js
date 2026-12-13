import { main, nav, toast, esc } from "./ui.js";
import { home, catalog, welcome } from "./home.js";
import { prepare } from "./play.js";
import { refresh, save, state } from "./store.js";
import { auth, profile, settings, help, admin } from "./account.js";
import { awards } from "./awards.js";
import { stats, summary } from "./progress.js";

if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((registration) => {
      const inform = () => {
        if (sessionStorage.getItem("update-notice")) return;
        sessionStorage.setItem("update-notice", "1");
        toast(
          "Обновление готово. Закройте все вкладки MemoryBoost и откройте приложение снова.",
        );
      };
      if (!registration.waiting) sessionStorage.removeItem("update-notice");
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
  currentResult,
  requested,
  playing = false;
function go(path) {
  history.pushState(null, "", path);
  render();
}
function failure(err) {
  main.innerHTML = `<h1>Не удалось загрузить страницу</h1><p>${esc(err.message)}</p><button class="secondary">Попробовать ещё раз</button>`;
  main.querySelector("button").onclick = () => location.reload();
}
async function completed(game, result, owner, signal) {
  playing = false;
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
  if (!signal.aborted) {
    if (state.user?.id !== owner) {
      go("/");
      return;
    }
    currentResult = { game, result };
    summary(game, result);
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
  }
}
async function signedIn() {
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
    toast("Сегодня вы ещё не занимались.");
  }
}
async function render() {
  currentResult = null;
  screen?.abort();
  screen = new AbortController();
  const signal = screen.signal;
  let [, route, code] = location.pathname.split("/");
  const { user, games } = state;
  if (!user && route && !["login", "register"].includes(route)) {
    requested = location.pathname;
    history.replaceState(null, "", "/login");
    route = "login";
    code = null;
  } else if (
    user &&
    (["login", "register"].includes(route) ||
      (route === "admin" && !user.admin))
  ) {
    history.replaceState(null, "", "/");
    route = "";
    code = null;
  }
  if (!route) requested = null;
  const theme = user?.settings.theme || "system";
  const dark =
    theme === "dark" ||
    (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = dark
    ? "#121A3A"
    : "#B2F2D8";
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
      if (user) home(state);
      else welcome(games);
      remind();
    } else if (route === "games" && !code) catalog(state);
    else if (route === "games" && games.some((g) => g.code === code)) {
      const g = games.find((g) => g.code === code);
      prepare(g, (r) => completed(g, r, user?.id, signal), signal);
      main
        .querySelector("#start")
        .addEventListener("click", () => (playing = true));
    } else if (route === "help") help();
    else if (["login", "register"].includes(route)) {
      auth(route === "register", signedIn);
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
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !state?.user) return;
  const uid = state.user.id;
  await refresh();
  if (state.user?.id !== uid) render();
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) reconnect();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (!playing && (!state?.user || state.user.settings.theme === "system"))
    render();
});
window.addEventListener("offline", () => {
  document.querySelector("#network").textContent =
    "Нет соединения с интернетом.";
});
setInterval(() => {
  if (
    !document.hidden &&
    ((state?.user && Date.parse(state.user.expires) <= Date.now()) ||
      (navigator.onLine && document.querySelector("#network").textContent))
  )
    reconnect();
}, 5000);
try {
  await refresh();
  await render();
} catch (e) {
  failure(e);
}
