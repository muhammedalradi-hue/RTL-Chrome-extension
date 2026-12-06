// الالتقاط السحري والملء السحري: التنسيق في عامل الخدمة.
//
// الالتقاط: يقرأ الحقول المعبّأة في كل إطارات الصفحة، ويصنّفها محليًا، وما
// بقي غامضًا يُرسل وصفه فقط (label وname وplaceholder، بلا القيمة) إلى Gemini.
// ثم تُعرض القائمة في لوحة داخل الصفحة للمراجعة، ولا يُحفظ شيء قبل «حفظ».
//
// الملء: يقرأ وصف الحقول الفارغة (بلا قيم)، ويطابقها محليًا مع أنواع الملف
// الشخصي، وما بقي غامضًا يُرسل وصفه مع أسماء الأنواع المتاحة (بلا قيمها)
// إلى Gemini. القيم نفسها تُكتب في الصفحة من الجهاز ولا تخرج منه.
// الحقول التي تحتاج نصًا جديدًا (نبذة، سبب الطلب) لا يُكتب فيها شيء إلا بعد
// أن يطلبه المستخدم من اللوحة.

/* global MangoStore, MangoClassify */

const MAGIC_MODELS = ["gemini-3.5-flash", "gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"];
const MAGIC_API = "https://generativelanguage.googleapis.com/v1beta";

// آخر نتيجة لكل تبويب: ما يحتاجه الحفظ والتوليد بعد ردّ اللوحة.
const magicState = new Map();

async function askGeminiJson(prompt, schema) {
  const { key, model } = await MangoStore.getDictSettings();
  if (!key) throw Object.assign(new Error("no-key"), { code: "no-key" });
  const models = [...new Set([model, ...MAGIC_MODELS].filter(Boolean))];
  let lastErr = null;
  for (const m of models) {
    try {
      const res = await fetch(`${MAGIC_API}/models/${m}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: schema },
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = String(body?.error?.message || res.status);
        lastErr = new Error(msg);
        if (/models\/.*(not found|not supported)/i.test(msg)) continue;
        throw lastErr;
      }
      const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
      return JSON.parse(text);
    } catch (e) {
      lastErr = e;
      if (!/not found|not supported/i.test(String(e?.message))) break;
    }
  }
  throw lastErr || new Error("gemini");
}

async function askGeminiText(prompt) {
  const { key, model } = await MangoStore.getDictSettings();
  if (!key) throw Object.assign(new Error("no-key"), { code: "no-key" });
  for (const m of [...new Set([model, ...MAGIC_MODELS].filter(Boolean))]) {
    const res = await fetch(`${MAGIC_API}/models/${m}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.6 } }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (/models\/.*(not found|not supported)/i.test(String(body?.error?.message))) continue;
      throw new Error(body?.error?.message || String(res.status));
    }
    return (body?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
  }
  throw new Error("gemini");
}

// وصف الحقل كما يُرسل إلى Gemini: لا قيمة فيه أبدًا.
function publicDescriptor(f) {
  const d = { key: f.key, type: f.type };
  for (const k of ["label", "name", "id", "placeholder", "aria", "autocomplete"]) if (f[k]) d[k] = String(f[k]).slice(0, 120);
  if (f.options?.length) d.options = f.options.slice(0, 30).map((o) => o.text);
  return d;
}

// ===== الإطارات =====

async function scanTab(tabId, mode) {
  await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ["fill.js"] }).catch(async () => {
    // إطار يرفض الحقن لا يمنع البقية؛ الإطار العلوي إلزامي.
    await chrome.scripting.executeScript({ target: { tabId }, files: ["fill.js"] });
  });
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: (m) => globalThis.__mangoScan?.(m) ?? null,
    args: [mode],
  });
  const fields = [];
  let title = "";
  for (const r of results) {
    if (!r?.result) continue;
    if (r.frameId === 0) title = r.result.title;
    for (const f of r.result.fields) fields.push({ ...f, frameId: r.frameId, key: `${r.frameId}:${f.fid}` });
  }
  return { fields, title };
}

async function applyInTab(tabId, items) {
  const byFrame = new Map();
  for (const it of items) {
    if (!byFrame.has(it.frameId)) byFrame.set(it.frameId, []);
    byFrame.get(it.frameId).push({ fid: it.fid, value: it.value, option: it.option });
  }
  let done = 0;
  for (const [frameId, list] of byFrame) {
    try {
      const [r] = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [frameId] },
        func: (l) => globalThis.__mangoApply?.(l) ?? [],
        args: [list],
      });
      done += r?.result?.length || 0;
    } catch (_) {}
  }
  return done;
}

// ===== اللوحة داخل الصفحة =====

async function showPanel(tabId, view) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["panel.js"] });
  await chrome.tabs.sendMessage(tabId, { type: "mango-panel", view }, { frameId: 0 }).catch(() => {});
}

// ===== الالتقاط =====

async function magicCapture(tab) {
  if (!tab?.id) return;
  const tabId = tab.id;
  try {
    await showPanel(tabId, { screen: "loading", mode: "capture" });
  } catch (_) {
    return; // صفحة محمية
  }
  let scan;
  try {
    scan = await scanTab(tabId, "capture");
  } catch (_) {
    await showPanel(tabId, { screen: "error", mode: "capture", message: "تعذّرت قراءة هذه الصفحة" });
    return;
  }

  const items = [];
  const unclear = [];
  for (const f of scan.fields) {
    const c = MangoClassify.classifyLocal(f);
    if (c.never || c.generate) continue;
    if (c.kind) items.push({ key: f.key, kind: c.kind, value: f.value, label: f.label || f.placeholder || f.name });
    else unclear.push(f);
  }

  let aiNote = null;
  if (unclear.length) {
    try {
      const out = await askGeminiJson(
        `صنّف حقول نموذج ويب حسب نوع البيانات الشخصية التي يطلبها كل حقل. لديك وصف الحقل فقط بلا قيمته.
الأنواع المسموحة: ${MangoClassify.KIND_IDS.join(", ")}. إن لم يكن الحقل بيانات شخصية ثابتة (بحث، تعليق، كمية، رمز…) فأعد "skip".
الحقول: ${JSON.stringify(unclear.map(publicDescriptor))}`,
        {
          type: "array",
          items: {
            type: "object",
            properties: { key: { type: "string" }, kind: { type: "string" } },
            required: ["key", "kind"],
          },
        }
      );
      for (const r of Array.isArray(out) ? out : []) {
        const f = unclear.find((u) => u.key === r.key);
        if (!f || !MangoClassify.KIND_IDS.includes(r.kind)) continue;
        items.push({ key: f.key, kind: r.kind, value: f.value, label: f.label || f.placeholder || f.name, ai: true });
      }
    } catch (e) {
      aiNote = e?.code === "no-key" ? "no-key" : "ai-failed";
      // الغامض يُعرض بنوع «أخرى» ليقرر المستخدم بنفسه.
      for (const f of unclear) {
        if (String(f.value).length <= 200) items.push({ key: f.key, kind: "other", value: f.value, label: f.label || f.placeholder || f.name, off: true });
      }
    }
  }

  // الترتيب كما في الإعدادات، ثم ترتيب الصفحة.
  items.sort((a, b) => MangoClassify.KIND_IDS.indexOf(a.kind) - MangoClassify.KIND_IDS.indexOf(b.kind));
  magicState.set(tabId, { mode: "capture" });
  await showPanel(tabId, {
    screen: "capture",
    items: items.map((i) => ({ ...i, value: String(i.value).trim() })),
    kinds: MangoClassify.KINDS,
    note: aiNote,
  });
}

// ===== الملء =====

async function magicFill(tab) {
  if (!tab?.id) return;
  const tabId = tab.id;
  try {
    await showPanel(tabId, { screen: "loading", mode: "fill" });
  } catch (_) {
    return;
  }
  const profile = await MangoStore.getProfile();
  if (!profile.length) {
    await showPanel(tabId, { screen: "empty-profile" });
    return;
  }
  let scan;
  try {
    scan = await scanTab(tabId, "fill");
  } catch (_) {
    await showPanel(tabId, { screen: "error", mode: "fill", message: "تعذّرت قراءة هذه الصفحة" });
    return;
  }

  const has = new Set(profile.map((p) => p.kind));
  const plan = []; // { field, kind }
  const generate = [];
  const unclear = [];
  for (const f of scan.fields) {
    const c = MangoClassify.classifyLocal(f);
    if (c.never) continue;
    if (c.generate) generate.push(f);
    else if (c.kind && has.has(c.kind)) plan.push({ field: f, kind: c.kind });
    else if (c.kind && c.kind === "fullName" && has.has("givenName")) plan.push({ field: f, kind: "fullName" });
    else if (!c.kind) unclear.push(f);
  }

  let aiNote = null;
  if (unclear.length) {
    // ما يُرسل: وصف الحقول الفارغة، وأسماء الأنواع الموجودة في الملف. لا قيم.
    const others = profile.filter((p) => p.kind === "other" && p.label).map((p) => ({ id: p.id, label: p.label }));
    try {
      const out = await askGeminiJson(
        `طابق حقول نموذج ويب فارغة مع بيانات ملف شخصي. لا تعرف القيم، فقط أنواعها.
الأنواع المتاحة في الملف: ${JSON.stringify([...has])}.
عناصر «أخرى» المسمّاة: ${JSON.stringify(others)} (أعد "other:<id>" للمطابقة معها).
لكل حقل أعد نوعًا من المتاح، أو "generate" إن كان يطلب نصًا يُكتب (نبذة، سبب، رسالة)، أو "skip".
الحقول: ${JSON.stringify(unclear.map(publicDescriptor))}`,
        {
          type: "array",
          items: { type: "object", properties: { key: { type: "string" }, kind: { type: "string" } }, required: ["key", "kind"] },
        }
      );
      for (const r of Array.isArray(out) ? out : []) {
        const f = unclear.find((u) => u.key === r.key);
        if (!f) continue;
        if (r.kind === "generate") generate.push(f);
        else if (String(r.kind).startsWith("other:")) plan.push({ field: f, kind: "other", id: r.kind.slice(6) });
        else if (has.has(r.kind)) plan.push({ field: f, kind: r.kind });
      }
    } catch (e) {
      aiNote = e?.code === "no-key" ? "no-key" : "ai-failed";
    }
  }

  const valueFor = (p) => {
    if (p.id) return profile.find((e) => e.id === p.id)?.value;
    const e = profile.find((x) => x.kind === p.kind);
    if (e) return e.value;
    if (p.kind === "fullName") {
      return ["givenName", "fatherName", "familyName"].map((k) => profile.find((x) => x.kind === k)?.value).filter(Boolean).join(" ");
    }
    return null;
  };

  const items = [];
  for (const p of plan) {
    const value = valueFor(p);
    if (!value) continue;
    const f = p.field;
    const it = { frameId: f.frameId, fid: f.fid, value };
    if (f.type === "radio" || f.tag === "select" || f.type === "checkbox") {
      if (f.type === "checkbox" && f.options?.length > 1) {
        const picks = String(value)
          .split(/[،,]/)
          .map((v) => MangoClassify.matchOption(v, f.options))
          .filter((n) => n >= 0);
        if (!picks.length) continue;
        it.option = picks;
      } else {
        const n = MangoClassify.matchOption(value, f.options);
        if (n < 0) continue;
        it.option = n;
      }
    }
    items.push(it);
  }

  const filled = await applyInTab(tabId, items);
  const gen = generate.map((f) => ({ key: f.key, label: f.label || f.placeholder || f.name || "حقل نصي" }));
  magicState.set(tabId, { mode: "fill", generate, title: scan.title });
  await showPanel(tabId, { screen: "filled", filled, total: scan.fields.length, generate: gen, note: aiNote });
}

// نص لحقل يطلبه المستخدم بنفسه من اللوحة. يُرسل: عنوان الصفحة ووصف الحقل
// وما كتبه المستخدم في «الفكرة». لا شيء من الملف الشخصي.
async function magicGenerate(tabId, key, idea) {
  const st = magicState.get(tabId);
  const f = st?.generate?.find((g) => g.key === key);
  if (!f) return { ok: false };
  const arabic = /[؀-ۿ]/.test(`${f.label} ${f.placeholder} ${st.title}`);
  let text;
  try {
    text = await askGeminiText(
      `اكتب نص حقل في نموذج على صفحة بعنوان «${st.title}». الحقل: «${f.label || f.placeholder || f.name}».
${idea ? `فكرة المستخدم: ${idea}` : ""}
${f.maxLength ? `لا يتجاوز ${f.maxLength} حرفًا.` : "فقرة قصيرة."}
اكتب ${arabic ? "بالعربية" : "in English"}، بأسلوب طبيعي ومباشر، بلا عناوين ولا علامات تنسيق. أعد النص وحده.`
    );
  } catch (e) {
    return { ok: false, error: e?.code === "no-key" ? "no-key" : "ai-failed" };
  }
  if (!text) return { ok: false, error: "ai-failed" };
  const n = await applyInTab(tabId, [{ frameId: f.frameId, fid: f.fid, value: text }]);
  return { ok: n > 0 };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // رسائل اللوحة داخل الصفحة فقط؛ غيرها (مثل لوحة الأيقونة) لها مستمعها.
  if (!["mango-save", "mango-generate", "mango-open-settings", "mango-capture-now"].includes(msg?.type)) return;
  const tabId = sender?.tab?.id;
  if (tabId == null) return;
  (async () => {
    switch (msg.type) {
      case "mango-save": {
        const n = await MangoStore.mergeProfile(msg.items || []);
        magicState.delete(tabId);
        sendResponse({ ok: true, saved: n });
        break;
      }
      case "mango-generate":
        sendResponse(await magicGenerate(tabId, msg.key, String(msg.idea || "").slice(0, 500)));
        break;
      case "mango-open-settings":
        chrome.tabs.create({ url: chrome.runtime.getURL("options.html#" + (msg.hash || "profile")) });
        sendResponse({ ok: true });
        break;
      case "mango-capture-now":
        magicCapture(sender.tab);
        sendResponse({ ok: true });
        break;
    }
  })();
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => magicState.delete(tabId));
