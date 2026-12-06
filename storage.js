// التخزين المشترك بين عامل الخدمة وصفحة الإعدادات.
// الإعدادات والمواقع الدائمة وبيانات الملء في chrome.storage.sync فتتبع
// المستخدم على كل أجهزته، ومفتاح Gemini وحده يبقى في local ولا يتزامن.
// النقل من local إلى sync يحدث مرة واحدة تلقائيًا (migrateToSync).

(() => {
  "use strict";

  const SITES = "alwaysOnSites";
  const DICT_LANG = "dictLang";
  // يبقى في local: مفتاح Gemini وما تعلّمه الإملاء عن الحساب.
  const DICT_KEY = "dictKey";
  const DICT_MODEL = "dictModel";
  const MIGRATED = "syncMigrated";
  // كل عنصر من الملف الشخصي مفتاح مستقل: حد sync للعنصر الواحد 8KB.
  const PROFILE_PREFIX = "pf.";
  const SYNC_KEYS = [SITES, DICT_LANG];

  let migrating = null;

  async function doMigrate() {
    const local = await chrome.storage.local.get(null);
    if (local[MIGRATED]) return;
    const move = {};
    for (const k of Object.keys(local)) {
      if (SYNC_KEYS.includes(k) || k.startsWith(PROFILE_PREFIX)) move[k] = local[k];
    }
    if (Object.keys(move).length) {
      const existing = await chrome.storage.sync.get(Object.keys(move));
      // ما وصل من جهاز آخر لا يُستبدل؛ المواقع تُدمج.
      if (Array.isArray(existing[SITES]) && Array.isArray(move[SITES])) {
        move[SITES] = [...new Set([...existing[SITES], ...move[SITES]])];
      } else if (existing[SITES] !== undefined) delete move[SITES];
      for (const k of Object.keys(move)) {
        if (k !== SITES && existing[k] !== undefined) delete move[k];
      }
      if (Object.keys(move).length) await chrome.storage.sync.set(move);
    }
    await chrome.storage.local.remove([...SYNC_KEYS, ...Object.keys(local).filter((k) => k.startsWith(PROFILE_PREFIX))]);
    await chrome.storage.local.set({ [MIGRATED]: 1 });
  }

  function migrateToSync() {
    if (!migrating) migrating = doMigrate().catch((e) => {
      migrating = null;
      throw e;
    });
    return migrating;
  }

  async function getSites() {
    await migrateToSync();
    const list = (await chrome.storage.sync.get(SITES))[SITES];
    return Array.isArray(list) ? list.filter((p) => typeof p === "string") : [];
  }

  async function setSites(list) {
    await migrateToSync();
    await chrome.storage.sync.set({ [SITES]: [...new Set(list)] });
  }

  async function getDictSettings() {
    await migrateToSync();
    const [s, l] = await Promise.all([chrome.storage.sync.get(DICT_LANG), chrome.storage.local.get([DICT_KEY, DICT_MODEL])]);
    return { key: String(l[DICT_KEY] || "").trim(), lang: s[DICT_LANG] === "en" ? "en" : "ar", model: l[DICT_MODEL] || null };
  }

  async function setDictLang(lang) {
    await migrateToSync();
    await chrome.storage.sync.set({ [DICT_LANG]: lang === "en" ? "en" : "ar" });
  }

  // ===== الملف الشخصي =====
  // عنصر: { id, kind, value, label?, updated }

  async function getProfile() {
    await migrateToSync();
    const all = await chrome.storage.sync.get(null);
    return Object.keys(all)
      .filter((k) => k.startsWith(PROFILE_PREFIX))
      .map((k) => all[k])
      .filter((e) => e && typeof e.value === "string" && typeof e.kind === "string")
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.updated ?? 0) - (b.updated ?? 0));
  }

  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  async function saveProfileEntry(entry) {
    await migrateToSync();
    const e = {
      id: entry.id || newId(),
      kind: String(entry.kind),
      value: String(entry.value).slice(0, 2000),
      updated: Date.now(),
    };
    if (entry.label) e.label = String(entry.label).slice(0, 80);
    if (entry.order != null) e.order = entry.order;
    await chrome.storage.sync.set({ [PROFILE_PREFIX + e.id]: e });
    return e;
  }

  // يحفظ مجموعة من الالتقاط: نوع موجود بالقيمة نفسها لا يتكرر، ونوع
  // له قيمة واحدة (الإيميل، الاسم…) تُحدَّث قيمته بدل إضافة عنصر ثانٍ.
  async function mergeProfile(entries) {
    const current = await getProfile();
    const out = {};
    let order = current.length;
    for (const item of entries) {
      const value = String(item.value || "").trim();
      if (!value || !item.kind) continue;
      if (current.some((c) => c.kind === item.kind && c.value === value)) continue;
      const same = current.find((c) => c.kind === item.kind && item.kind !== "other");
      const e = {
        id: same?.id || newId(),
        kind: item.kind,
        value: value.slice(0, 2000),
        updated: Date.now(),
        order: same?.order ?? order++,
      };
      if (item.label) e.label = String(item.label).slice(0, 80);
      out[PROFILE_PREFIX + e.id] = e;
      if (same) same.value = value;
      else current.push(e);
    }
    if (Object.keys(out).length) await chrome.storage.sync.set(out);
    return Object.keys(out).length;
  }

  async function deleteProfileEntry(id) {
    await chrome.storage.sync.remove(PROFILE_PREFIX + id);
  }

  globalThis.MangoStore = {
    SITES,
    DICT_LANG,
    DICT_KEY,
    DICT_MODEL,
    PROFILE_PREFIX,
    migrateToSync,
    getSites,
    setSites,
    getDictSettings,
    setDictLang,
    getProfile,
    saveProfileEntry,
    mergeProfile,
    deleteProfileEntry,
    // للاختبارات: يسمح بتشغيل النقل مرة أخرى.
    resetMigrationForTests: () => (migrating = null),
  };
})();
