// لوحة الأيقونة: كل الأدوات ظاهرة مباشرة، بلا قوائم فرعية.

const $ = (id) => document.getElementById(id);
let tab = null;
let state = { pattern: null, rtl: false, always: false };

const send = (msg) => chrome.runtime.sendMessage(msg);

function render() {
  const usable = !!state.pattern;
  $("blocked").hidden = usable;
  for (const b of document.querySelectorAll(".page-only")) b.disabled = !usable;
  $("rtl").setAttribute("aria-checked", String(state.rtl));
  $("always").setAttribute("aria-checked", String(state.always));
}

async function showShortcuts() {
  let commands = [];
  try {
    commands = await chrome.commands.getAll();
  } catch (_) {}
  for (const [name, id] of [["magic-fill", "kbd-fill"], ["dictate", "kbd-dictate"]]) {
    const key = commands.find((c) => c.name === name)?.shortcut;
    $(id).textContent = key || "";
    $(id).hidden = !key;
  }
}

async function run(tool, wait = false) {
  const res = await send({ type: "mango-run", tool, tabId: tab.id, url: tab.url, pattern: state.pattern, wait });
  if (wait && res) {
    state = res;
    render();
  }
}

async function toggleAlways() {
  if (state.always) {
    await run("always-off", true);
    return;
  }
  // الإذن يُطلب من هنا لأنه يحتاج لمسة المستخدم. إن أُغلقت اللوحة أثناء
  // سؤال Chrome يكمل عامل الخدمة الإضافة حين يُمنح الإذن.
  await send({ type: "mango-run", tool: "always-pending", tabId: tab.id, pattern: state.pattern });
  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [state.pattern] });
  } catch (_) {}
  if (granted) await run("always-on", true);
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest(".tool");
  if (!b || b.disabled) return;
  const tool = b.dataset.tool;
  if (tool === "settings") {
    chrome.runtime.openOptionsPage();
    window.close();
  } else if (tool === "rtl") {
    await run("rtl", true);
  } else if (tool === "always") {
    await toggleAlways();
  } else {
    // الأداة تعمل في الصفحة، فتُغلق اللوحة ليعود التركيز إليها.
    await run(tool);
    window.close();
  }
});

(async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  showShortcuts();
  if (tab?.id != null) state = await send({ type: "mango-popup-state", tabId: tab.id, url: tab.url });
  render();
})();
