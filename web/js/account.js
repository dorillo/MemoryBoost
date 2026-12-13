import { api, state, identify, signout, refresh } from "./store.js";
import { main, icon, esc, toast } from "./ui.js";

function bind(form, submit) {
  form.onsubmit = async (e) => {
    e.preventDefault();
    const button = form.querySelector("button[type=submit]");
    const error = form.querySelector("[role=alert]");
    error.textContent = "";
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = "Подождите…";
    try {
      await submit(Object.fromEntries(new FormData(form)));
    } catch (err) {
      error.textContent = err.message;
    } finally {
      button.innerHTML = original;
      button.disabled = false;
    }
  };
}
const nameInput = (value = "") =>
  `<label>Имя<input name="name" autocomplete="nickname" value="${esc(value)}" maxlength="48" required pattern=".*\\S.*"></label>`;
const submit = (title) =>
  `<div role="alert"></div><button class="primary" type="submit">${title}</button>`;
export function auth(register, after) {
  main.innerHTML = `<section class="narrow"><h1>${register ? "Регистрация" : "Вход"}</h1>
 <form>${register ? nameInput() : ""}
 <label>Логин<input name="login" autocomplete="username" minlength="3" maxlength="32" pattern="[A-Za-zА-Яа-яЁё0-9._\\-]{3,32}" required>
 ${register ? "<small>От 3 символов. Буквы, цифры, точка, дефис или подчёркивание.</small>" : ""}</label>
 <label>Пароль<input name="password" type="password" autocomplete="${register ? "new" : "current"}-password" minlength="8" maxlength="128" required>${register ? "<small>От 8 символов</small>" : ""}</label>
 ${register ? '<p class="muted">Можно использовать псевдоним. Имя, логин и результаты сохраняются на сервере и на этом устройстве. На общем устройстве выходите из аккаунта.</p>' : ""}
 ${submit(register ? "Создать аккаунт" : "Войти")}</form>
 <a class="text" href="/${register ? "login" : "register"}">${register ? "Уже есть аккаунт" : "Зарегистрироваться"}</a></section>`;
  bind(main.querySelector("form"), async (data) => {
    await identify(register ? "register" : "login", data);
    await after();
  });
}
export function profile(go) {
  const u = state.user;
  const options = [
    ["stats", "chart-no-axes-column", "Прогресс"],
    ["awards", "trophy", "Награды"],
    ["settings", "settings", "Настройки"],
    ["help", "circle-help", "Помощь и установка"],
  ];
  if (u.admin) options.push(["admin", "shield-check", "Управление"]);
  main.innerHTML = `<section class="narrow"><h1>${esc(u.name)}</h1><p class="muted">@${esc(u.login)}</p>
 <div class="menu">${options.map(([href, i, title]) => `<a href="/${href}">${icon(i)}${title}${icon("chevron-right")}</a>`).join("")}</div>
 <button class="text" id="logout">${icon("log-out")}Выйти из аккаунта</button></section>`;
  main.querySelector("#logout").onclick = async () => {
    if (
      state.queue.length &&
      !confirm(
        "Неотправленные результаты останутся на этом устройстве до следующего входа в ваш аккаунт. Выйти?",
      )
    )
      return;
    await signout();
    go("/");
  };
}
export function settings(go) {
  const { name, settings } = state.user;
  main.innerHTML = `<section class="narrow"><a class="text" href="/profile">${icon("arrow-left")}Профиль</a><h1>Настройки</h1>
 <form>${nameInput(name)}
 <label>Оформление<select name="theme">${[
   ["light", "Светлое"],
   ["dark", "Тёмное"],
   ["system", "Как на устройстве"],
 ]
   .map(
     ([key, title]) =>
       `<option value="${key}" ${settings.theme === key ? "selected" : ""}>${title}</option>`,
   )
   .join("")}</select></label>
 <label class="row"><input type="checkbox" name="reminders" ${settings.reminders ? "checked" : ""}>Напомнить о тренировке при первом открытии за день</label>
 ${submit("Сохранить")}</form></section>`;
  bind(main.querySelector("form"), async (data) => {
    await api("profile", "PUT", { ...data, reminders: !!data.reminders });
    await refresh();
    go("/profile");
    toast("Настройки сохранены");
  });
}
export function help() {
  main.innerHTML = `<section class="narrow"><h1>Помощь</h1>
 <h2>Как установить</h2><p>Откройте меню браузера и выберите «Установить приложение» или «На главный экран». На iPhone откройте сайт в Safari и нажмите «Поделиться», затем «На экран Домой».</p>
 <h2>Как играть без сети</h2><p>Сначала откройте приложение с интернетом и войдите в аккаунт. Сыгранные без сети тренировки отправятся при восстановлении связи в открытом приложении.</p>
 <h2>Сообщить об ошибке</h2>
 ${state.user ? `<form><label>Что произошло?<textarea name="body" minlength="5" maxlength="1000" required></textarea><small>Не указывайте пароли и личные данные.</small></label>${submit("Отправить")}</form>` : '<a class="text" href="/login">Войти в аккаунт</a>'}</section>`;
  if (state.user)
    bind(main.querySelector("form"), async (data) => {
      await api("reports", "POST", data);
      main.querySelector("form").reset();
      toast("Сообщение отправлено");
    });
}
export async function admin(signal) {
  const data = await api("admin");
  if (signal.aborted) return;
  main.innerHTML = `<a href="/profile" class="text">${icon("arrow-left")}Профиль</a><h1>Управление играми</h1>
 ${data.games
   .map(
     (
       g,
     ) => `<details><summary>${esc(g.title)} · ${g.active ? "Доступна" : "Отключена"}</summary>
 <p>Сеансов — ${g.total}. Среднее время ответа — ${g.reaction === null ? "нет данных" : g.reaction + " мс"}. Точность — ${g.accuracy === null ? "нет данных" : g.accuracy + "%"}.</p>
 <form data-code="${g.code}"><label>Название<input name="title" maxlength="40" required value="${esc(g.title)}"></label><label>Описание<textarea name="description" maxlength="160" required>${esc(g.description)}</textarea></label>
 <label>Стартовый уровень<input type="number" name="base" required min="1" max="10" value="${g.base}"></label>
 <label class="row"><input type="checkbox" name="active" ${g.active ? "checked" : ""}>Доступна в каталоге</label>${submit("Сохранить")}</form></details>`,
   )
   .join("")}
 <h2 class="section">Сообщения об ошибках</h2>
 ${
   data.reports
     .map(
       (
         r,
       ) => `<article><p>${esc(r.body)}</p><small>${new Date(r.created_at).toLocaleString("ru-RU")}</small>
 ${r.closed ? " · Обработано" : `<button class="text" data-id="${r.id}">Отметить обработанным</button>`}</article>`,
     )
     .join("") || "<p>Сообщений пока нет.</p>"
 }`;
  main.querySelectorAll("form").forEach((f) =>
    bind(f, async (fields) => {
      await api("admin/games/" + f.dataset.code, "PUT", {
        ...fields,
        base: Number(fields.base),
        active: !!fields.active,
      });
      await refresh();
      await admin(signal);
      toast("Изменения сохранены");
    }),
  );
  main.querySelectorAll("[data-id]").forEach(
    (b) =>
      (b.onclick = async () => {
        await api("admin/reports/" + b.dataset.id, "PUT");
        await admin(signal);
      }),
  );
}
