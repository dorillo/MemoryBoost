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
    offline ? "Нет связи с сервером. Игры доступны офлайн." : "",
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
  if (!(await get("logout"))) {
    await put("snapshot", data);
    await put(
      "games",
      data.games.map((g) => ({ ...g, level: 1 })),
    );
  }
  state = { ...data, queue: await pending(uid) };
  network(false);
}
async function revoke() {
  if (await get("logout")) {
    await api("logout", "POST");
    await remove("logout");
  }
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
  await api(path, "POST", data);
  await refresh();
  channel?.postMessage("login");
}
const key = (row) => "queue:" + row.owner + ":" + row.id;
export async function save(row) {
  await put(key(row), row);
  await syncing;
  await refresh();
}
async function sync() {
  try {
    await revoke();
    let data = await api("state");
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
    if (queue.length) data = await api("state");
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
  if (!syncing) syncing = sync().finally(() => (syncing = null));
  return syncing;
}
