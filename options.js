// الإعدادات: الملف الشخصي (للملء السحري)، والإملاء، والمواقع الدائمة.
// الملف والمواقع واللغة في chrome.storage.sync، ومفتاح Gemini في local.

/* global MangoStore, MangoClassify */

const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null) e.append(kid);
  return e;
}

const kindName = (e) => (e.kind === "other" && e.label ? e.label : MangoClassify.KIND_LABELS[e.kind] || e.kind);

function kindSelect(selected, attrs = {}) {
  return el(
    "select",
    attrs,
    MangoClassify.KINDS.map(([id, name]) => el("option", { value: id, selected: id === selected }, name))
  );
}

// ===== الملف الشخصي =====

const entriesEl = $("entries");
const entriesEmpty = $("entries-empty");
let editingId = null;
let confirmingId = null;

async function renderProfile() {
  const list = await MangoStore.getProfile();
  entriesEl.textContent = "";
  entriesEmpty.hidden = list.length > 0;
  $("profile-state").textContent = list.length ? String(list.length) : "فارغ";

  for (const e of list) {
    if (e.id === editingId) {
      entriesEl.append(editRow(e));
      continue;
    }
    if (e.id === confirmingId) {
      entriesEl.append(
        el(
          "li",
          { class: "confirming" },
          el(
            "div",
            { class: "confirm-row" },
            el("span", {}, "حذف «", el("bdi", {}, kindName(e)), "»؟"),
            el("button", { type: "button", class: "small", onclick: () => ((confirmingId = null), renderProfile()) }, "إلغاء"),
            el(
              "button",
              {
                type: "button",
                class: "small danger",
                onclick: async () => {
                  confirmingId = null;
                  await MangoStore.deleteProfileEntry(e.id);
                },
              },
              "حذف"
            )
          )
        )
      );
      continue;
    }
    entriesEl.append(
      el(
        "li",
        {},
        el("span", { class: "kind" }, kindName(e)),
        el("span", { class: "value" }, el("bdi", { dir: /\p{L}/u.test(e.value) ? "auto" : "ltr" }, e.value)),
        el(
          "span",
          { class: "actions" },
          el("button", { type: "button", class: "small", "aria-label": `تعديل ${kindName(e)}`, onclick: () => ((editingId = e.id), (confirmingId = null), renderProfile()) }, "تعديل"),
          el("button", { type: "button", class: "small", "aria-label": `حذف ${kindName(e)}`, onclick: () => ((confirmingId = e.id), (editingId = null), renderProfile()) }, "حذف")
        )
      )
    );
  }
  const focus = entriesEl.querySelector("[data-autofocus]");
  focus?.focus();
}

function editRow(e) {
  const kind = kindSelect(e.kind, { "aria-label": "النوع" });
  const label = el("input", { type: "text", value: e.label || "", "aria-label": "الاسم", maxlength: 80, hidden: e.kind !== "other" });
  const value = el("input", { type: "text", value: e.value, "aria-label": "القيمة", dir: "auto", maxlength: 2000, "data-autofocus": true });
  kind.addEventListener("change", () => (label.hidden = kind.value !== "other"));
  const save = async () => {
    if (!value.value.trim()) return value.focus();
    await MangoStore.saveProfileEntry({ id: e.id, kind: kind.value, value: value.value.trim(), label: kind.value === "other" ? label.value.trim() : "", order: e.order });
    editingId = null;
  };
  value.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") save();
    if (ev.key === "Escape") ((editingId = null), renderProfile());
  });
  return el(
    "li",
    { class: "editing" },
    el(
      "div",
      { class: "edit-row" },
      kind,
      label,
      value,
      el("button", { type: "button", class: "small primary", onclick: save }, "حفظ"),
      el("button", { type: "button", class: "small", onclick: () => ((editingId = null), renderProfile()) }, "إلغاء")
    )
  );
}

function setupAddForm() {
  const form = $("add-form");
  const kind = $("add-kind");
  for (const [id, name] of MangoClassify.KINDS) kind.append(el("option", { value: id }, name));
  const labelField = $("add-label-field");
  kind.addEventListener("change", () => (labelField.hidden = kind.value !== "other"));
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const value = $("add-value").value.trim();
    if (!value) return;
    const list = await MangoStore.getProfile();
    await MangoStore.saveProfileEntry({
      kind: kind.value,
      value,
      label: kind.value === "other" ? $("add-label").value.trim() : "",
      order: list.length,
    });
    $("add-value").value = "";
    $("add-label").value = "";
    $("add-value").focus();
  });
}

// ===== المواقع الدائمة =====

const siteList = $("site-list");
const emptyEl = $("empty");
const grantBox = $("grant-box");
const grantText = $("grant-text");
const grantBtn = $("grant-btn");

function hostFromPattern(pattern) {
  return String(pattern).replace(/^https?:\/\//, "").replace(/\/\*$/, "");
}

async function removeSite(pattern) {
  const sites = (await MangoStore.getSites()).filter((p) => p !== pattern);
  await MangoStore.setSites(sites);
  try {
    await chrome.permissions.remove({ origins: [pattern] });
  } catch (_) {}
}

async function renderSites() {
  const sites = await MangoStore.getSites();
  siteList.textContent = "";
  emptyEl.hidden = sites.length > 0;
  $("sites-state").textContent = sites.length ? String(sites.length) : "لا مواقع";

  for (const pattern of sites) {
    let granted = false;
    try {
      granted = await chrome.permissions.contains({ origins: [pattern] });
    } catch (_) {}
    const name = el("span", { class: "site-name" }, hostFromPattern(pattern));
    // المواقع تتزامن، والإذن لا: على جهاز جديد يلزم منحه مرة.
    if (!granted) name.append(el("span", { class: "warn" }, "الإذن غير ممنوح على هذا الجهاز"));
    const actions = el("span", { class: "actions" });
    if (!granted) {
      actions.append(
        el(
          "button",
          {
            type: "button",
            class: "small",
            onclick: async () => {
              try {
                if (await chrome.permissions.request({ origins: [pattern] })) renderSites();
              } catch (_) {}
            },
          },
          "منح الإذن"
        )
      );
    }
    actions.append(el("button", { type: "button", class: "small", "aria-label": `إزالة ${hostFromPattern(pattern)}`, onclick: () => removeSite(pattern) }, "إزالة"));
    siteList.append(el("li", {}, name, actions));
  }
}

// إن وصلنا من قائمة الأيقونة بطلب إذن لم يُمنح بعد، نعرض زر المنح.
async function setupGrant() {
  const pattern = new URLSearchParams(location.search).get("grant");
  if (!pattern) return;
  let granted = false;
  try {
    granted = await chrome.permissions.contains({ origins: [pattern] });
  } catch (_) {
    return;
  }
  if (granted) return;

  grantText.textContent = `تشغيل الإصلاح دائمًا على ${hostFromPattern(pattern)} يحتاج إذنك بالوصول إليه.`;
  grantBox.hidden = false;
  location.hash = "sites";
  grantBtn.addEventListener("click", async () => {
    let ok = false;
    try {
      ok = await chrome.permissions.request({ origins: [pattern] });
    } catch (_) {}
    if (!ok) return;
    const sites = await MangoStore.getSites();
    sites.push(pattern);
    await MangoStore.setSites(sites);
    grantBox.hidden = true;
  });
}

// ===== الإملاء =====

const keyInput = $("dict-key");
const eyeBtn = $("dict-key-eye");
const langSelect = $("dict-lang");
const micState = $("mic-state");
const micBtn = $("mic-btn");
const micDenied = $("mic-denied");

async function setupDictation() {
  const s = await MangoStore.getDictSettings();
  keyInput.value = s.key;
  langSelect.value = s.lang;
  if (!keyInput.value && location.hash === "#dictation") keyInput.focus();
}

let keyTimer = 0;
keyInput.addEventListener("input", () => {
  clearTimeout(keyTimer);
  keyTimer = setTimeout(() => chrome.storage.local.set({ [MangoStore.DICT_KEY]: keyInput.value.trim() }), 300);
});

// زر العين لا يأخذ المؤشر من الحقل ولا يغيّر ما كُتب فيه.
eyeBtn.addEventListener("mousedown", (e) => e.preventDefault());
eyeBtn.addEventListener("click", () => {
  const show = keyInput.type === "password";
  keyInput.type = show ? "text" : "password";
  const label = show ? "إخفاء المفتاح" : "إظهار المفتاح";
  eyeBtn.setAttribute("aria-label", label);
  eyeBtn.title = label;
  eyeBtn.querySelector(".eye-show").hidden = show;
  eyeBtn.querySelector(".eye-hide").hidden = !show;
});

langSelect.addEventListener("change", () => MangoStore.setDictLang(langSelect.value));

// إذن الميكروفون يُمنح لأصل الإضافة كله، ولا يظهر طلبه إلا في صفحة ظاهرة
// كهذه؛ المستند الخفي الذي يسجّل يستعمله بعد ذلك.
function showMic(state) {
  micState.textContent = state === "granted" ? "مسموح" : state === "denied" ? "محظور" : "";
  micBtn.hidden = state !== "prompt";
  micDenied.hidden = state !== "denied";
}

async function setupMic() {
  try {
    const status = await navigator.permissions.query({ name: "microphone" });
    showMic(status.state);
    status.onchange = () => showMic(status.state);
  } catch (_) {
    showMic("prompt");
  }
}

micBtn.addEventListener("click", async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const t of stream.getTracks()) t.stop();
    showMic("granted");
  } catch (_) {
    setupMic();
  }
});

async function setupShortcuts() {
  let commands = [];
  try {
    commands = await chrome.commands.getAll();
  } catch (_) {}
  $("shortcut").textContent = commands.find((c) => c.name === "dictate")?.shortcut || "غير محدد";
  $("shortcut-fill").textContent = commands.find((c) => c.name === "magic-fill")?.shortcut || "غير محدد";
  $("shortcut-rtl").textContent = commands.find((c) => c.name === "toggle-rtl")?.shortcut || "غير محدد";
}

const openShortcuts = () => chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
$("shortcut-btn").addEventListener("click", openShortcuts);
$("shortcut-fill-btn").addEventListener("click", openShortcuts);
$("shortcut-rtl-btn").addEventListener("click", openShortcuts);
// يعود المستخدم من صفحة الاختصارات إلى هذه الصفحة.
window.addEventListener("focus", setupShortcuts);

// ===== التحديث الحي =====

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync") return;
  const keys = Object.keys(changes);
  if (keys.some((k) => k.startsWith(MangoStore.PROFILE_PREFIX))) renderProfile();
  if (changes[MangoStore.SITES]) renderSites();
  if (changes[MangoStore.DICT_LANG]) langSelect.value = changes[MangoStore.DICT_LANG].newValue === "en" ? "en" : "ar";
});

// ===== الصفحات: الرئيسية، والملف الشخصي، والمواقع الدائمة =====

const SUBPAGES = { profile: "الملف الشخصي", sites: "المواقع الدائمة" };
let currentView = null;

function route() {
  const name = location.hash.slice(1);
  const sub = SUBPAGES[name] ? name : null;
  const next = sub || "home";
  if (next === currentView) return;
  const back = currentView && currentView !== "home" && next === "home";
  for (const v of document.querySelectorAll(".view")) {
    v.hidden = v.id !== next;
    v.classList.remove("enter", "enter-back");
  }
  const shown = $(next);
  if (currentView) shown.classList.add(back ? "enter-back" : "enter");
  $("back").hidden = !sub;
  $("logo").hidden = !!sub;
  $("title").textContent = sub ? SUBPAGES[sub] : "Mango Tools";
  document.title = sub ? `${SUBPAGES[sub]}: Mango Tools` : "إعدادات Mango Tools";
  scrollTo(0, 0);
  if (sub) $("back").focus({ preventScroll: true });
  else if (currentView && SUBPAGES[currentView]) document.querySelector(`.go[href="#${currentView}"]`)?.focus({ preventScroll: true });
  if (name === "dictation") $("dictation").scrollIntoView();
  currentView = next;
}

// الرجوع يعود في السجل إن جئنا من الرئيسية، فلا يتراكم السجل.
let cameFromHome = false;
document.addEventListener("click", (e) => {
  if (e.target.closest(".go")) cameFromHome = true;
});
$("back").addEventListener("click", (e) => {
  e.preventDefault();
  if (cameFromHome) history.back();
  else location.hash = "";
  cameFromHome = false;
});
addEventListener("hashchange", route);
route();

(async () => {
  await MangoStore.migrateToSync().catch(() => {});
  setupAddForm();
  await Promise.all([renderProfile(), renderSites()]);
  setupGrant();
  setupDictation();
  setupMic();
  setupShortcuts();
})();
