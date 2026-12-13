import { setTheme } from "./theme.js";
import { toast } from "./ui.js";

const opened = new Promise((resolve, reject) => {
  const request = indexedDB.open("memoryboost", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("data");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
async function readwrite(action) {
  const db = await opened;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("data", "readwrite");
    const req = action(tx.objectStore("data"));
    tx.oncomplete = () => resolve(req?.result);
    tx.onabort = () =>
      reject(
        new Error("Не удалось записать данные. Проверьте свободное место."),
      );
  });
}
const get = (key) => readwrite((s) => s.get(key));
const put = (key, value) => readwrite((s) => s.put(value, key));
const remove = (key) => readwrite((s) => s.delete(key));
async function pending(owner) {
  if (!owner) return [];
  const range = IDBKeyRange.bound(
    "queue:" + owner + ":",
    "queue:" + owner + ":~",
  );
  return (await readwrite((s) => s.getAll(range))).sort((a, b) =>
    a.started.localeCompare(b.started),
  );
}
export async function api(path, method = "GET", body) {
  if (!navigator.onLine)
    throw new Error("Нет интернета. Повторите при подключении.");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch("/api/" + path, {
      method,
      signal: ctrl.signal,
      headers: { "X-MemoryBoost": "1", "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(
        r.status === 429
          ? "Слишком много попыток. Подождите минуту."
          : err.detail || "Сервис временно недоступен.",
      );
    }
    return await r.json();
  } catch (e) {
    if (e.name === "AbortError" || e.name === "TypeError")
      throw new Error("Нет связи с сервером.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export let state;
let syncing;
const channel =
  "BroadcastChannel" in window ? new BroadcastChannel("mb-account") : null;
if (channel) channel.onmessage = () => location.reload();

function network(offline) {
  document.querySelector("#network").textContent = [
    offline
      ? state?.user
        ? "Нет связи. Можно играть без интернета."
        : "Для входа нужен интернет."
      : "",
    state?.queue.length ? "Ожидают отправки: " + state.queue.length : "",
  ]
    .filter(Boolean)
    .join(" ");
}
async function guest() {
  return {
    user: null,
    history: [],
    badges: [],
    games: (await get("games")) || [],
    queue: [],
  };
}
async function apply(data) {
  const uid = data.user?.id;
  if (await get("logout")) {
    state = await guest();
    return;
  }
  await put("snapshot", data);
  await put(
    "games",
    data.games.map((g) => ({ ...g, level: 1 })),
  );
  state = { ...data, queue: await pending(uid) };
  network(false);
}
async function revoke() {
  if (await get("logout")) {
    await api("logout", "POST");
    await remove("logout");
  }
}
export async function deleteAccount(password) {
  await syncing;
  const uid = state.user.id;
  await api("account", "DELETE", { password, confirm: true });
  await readwrite((s) => {
    s.delete("snapshot");
    s.delete(IDBKeyRange.bound("queue:" + uid + ":", "queue:" + uid + ":~"));
  });
  setTheme(null);
  localStorage.removeItem("remind:" + uid);
  state = await guest();
  channel?.postMessage("deleted");
  network(false);
}
export async function signout() {
  await syncing;
  await readwrite((s) => {
    s.delete("snapshot");
    s.put(true, "logout");
  });
  state = await guest();
  channel?.postMessage("logout");
  try {
    await revoke();
    network(false);
  } catch {
    network(true);
  }
}
export async function identify(path, data) {
  await syncing;
  await revoke();
  const login = await api(path, "POST", data);
  await refresh();
  if (state.user?.id !== login.id)
    throw new Error("Не удалось загрузить профиль. Попробуйте ещё раз.");
  channel?.postMessage("login");
}
const key = (row) => "queue:" + row.owner + ":" + row.id;
export async function save(row) {
  if (row.owner !== state.user?.id) throw new Error("Войдите в свой аккаунт.");
  await put(key(row), row);
  await syncing;
  await refresh();
}
async function sync() {
  try {
    await revoke();
    let data = await api("bootstrap");
    const queue = await pending(data.user?.id);
    for (const row of queue) {
      try {
        await api("sessions", "POST", row);
        await remove(key(row));
      } catch (err) {
        toast(err.message);
        if (!navigator.onLine) break;
      }
    }
    if (queue.length) {
      const previous = new Set(
        data.badges.filter((b) => b.awarded).map((b) => b.code),
      );
      data = await api("bootstrap");
      const unlocked = data.badges.filter(
        (b) => b.awarded && !previous.has(b.code),
      );
      if (unlocked.length)
        toast(
          (unlocked.length === 1 ? "Новая награда — " : "Новые награды — ") +
            unlocked.map((b) => b.title).join(", "),
        );
    }
    await apply(data);
  } catch (err) {
    const cached = await get("snapshot");
    state =
      cached && (!cached.user || Date.parse(cached.user.expires) > Date.now())
        ? { ...cached, queue: await pending(cached.user?.id) }
        : await guest();
    network(true);
    if (!state.games.length && !cached) throw err;
  }
}
export function refresh() {
  if (!syncing)
    syncing = sync()
      .then(() => {
        if (state.user) setTheme(state.user.settings.theme);
      })
      .finally(() => (syncing = null));
  return syncing;
}
