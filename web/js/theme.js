const key = "memoryboost:theme";
const system = matchMedia("(prefers-color-scheme: dark)");
let preference = "system";

function apply() {
  const dark =
    preference === "dark" || (preference === "system" && system.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("meta[name=theme-color]").content = dark
    ? "#121A3A"
    : "#B2F2D8";
}

// Публичные страницы наследуют только режим оформления, без данных аккаунта.
function readPreference() {
  try {
    preference = localStorage.getItem(key) || "system";
  } catch {
    // При запрете хранилища настройка действует до закрытия страницы.
  }
  apply();
}

export function setTheme(mode) {
  preference = mode || "system";
  apply();
  try {
    if (mode) localStorage.setItem(key, mode);
    else localStorage.removeItem(key);
  } catch {
    // Браузер может запретить запись даже при доступном чтении.
  }
}

readPreference();
system.addEventListener("change", apply);
window.addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) readPreference();
});
