// أيقونة الإضافة تشغّل إصلاح RTL أو توقفه في التبويب الحالي فقط.
// وقائمة الزر الأيمن على أيقونة الإضافة تتيح تثبيت الإصلاح دائمًا
// على الموقع النشط، فيعمل تلقائيًا في كل مرة تُفتح فيها صفحاته.
// كما تتيح حفظ الصفحة الحالية كما تظهر للمستخدم في ملف PDF بحجم الصفحة،
// والإملاء بالصوت في أي حقل كتابة، والالتقاط والملء السحريين للنماذج.

importScripts("storage.js", "classify.js", "magic.js");

const ICONS = {
  on: {
    16: "icons/on-16.png",
    32: "icons/on-32.png",
    48: "icons/on-48.png",
    128: "icons/on-128.png",
  },
  off: {
    16: "icons/off-16.png",
    32: "icons/off-32.png",
    48: "icons/off-48.png",
    128: "icons/off-128.png",
  },
};

const STORAGE_KEY = "alwaysOnSites";
const MENU_ALWAYS = "crtl-always-on-site";
const MENU_MANAGE = "crtl-manage-sites";
const MENU_PDF = "crtl-save-pdf";
const MENU_PDF_PAGE = "crtl-save-pdf-page";
const MENU_RTL = "crtl-toggle";
const GROUP_FORMS = "mango-group-forms";
const GROUP_PAGE = "mango-group-page";
const MENU_FILL_ACTION = "mango-fill-action";
const MENU_CAPTURE_ACTION = "mango-capture-action";
const SCRIPT_ID = "crtl-always-on";

// ===== المواقع الدائمة =====

// من عنوان الصفحة إلى نمط مطابقة: https://example.com/*
function patternFromUrl(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname) return null;
    return `${u.protocol}//${u.hostname}/*`;
  } catch (_) {
    return null;
  }
}

const getSites = () => MangoStore.getSites();
const setSites = (list) => MangoStore.setSites(list);

async function isAlwaysOn(url) {
  const pattern = patternFromUrl(url);
  if (!pattern) return false;
  const sites = await getSites();
  return sites.includes(pattern);
}

async function hasOriginPermission(pattern) {
  try {
    return await chrome.permissions.contains({ origins: [pattern] });
  } catch (_) {
    return false;
  }
}

// نسجّل سكربت محتوى ديناميكيًا للمواقع الدائمة، فيُحقن مع كل تحميل صفحة
// دون انتظار ضغط المستخدم. نتجاهل أي موقع لم يُمنح إذنه بعد.
// الاستدعاءات تُنفَّذ بالتسلسل: استدعاءان متزامنان (من storage.onChanged
// ومن enableSite مثلًا) كانا يتسابقان على التسجيل ويلغي أحدهما الآخر.
let registrationQueue = Promise.resolve();

function syncRegistration() {
  registrationQueue = registrationQueue.then(doSyncRegistration, doSyncRegistration);
  return registrationQueue;
}

async function doSyncRegistration() {
  let registered = [];
  try {
    registered = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  } catch (_) {}

  const sites = await getSites();
  const allowed = [];
  for (const pattern of sites) {
    if (await hasOriginPermission(pattern)) allowed.push(pattern);
  }

  if (!allowed.length) {
    if (registered.length) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
      } catch (_) {}
    }
    return;
  }

  const script = {
    id: SCRIPT_ID,
    matches: allowed,
    js: ["content.js"],
    css: ["content.css"],
    runAt: "document_idle",
    allFrames: false,
    persistAcrossSessions: true,
  };

  try {
    if (registered.length) await chrome.scripting.updateContentScripts([script]);
    else await chrome.scripting.registerContentScripts([script]);
  } catch (_) {
    // إعادة المحاولة بتسجيل نظيف إن فشل التحديث
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    } catch (_) {}
    try {
      await chrome.scripting.registerContentScripts([script]);
    } catch (_) {}
  }
}

// ===== حالة الأيقونة =====

async function updateAction(enabled, tabId) {
  const target = tabId == null ? {} : { tabId };
  try {
    await chrome.action.setIcon({
      ...target,
      path: enabled ? ICONS.on : ICONS.off,
    });
    await chrome.action.setTitle({
      ...target,
      title: enabled ? "إيقاف إصلاح RTL" : "تشغيل إصلاح RTL",
    });
    // الأيقونة الملوّنة تعني التشغيل والرمادية الإيقاف، فلا علامة فوقها.
    // النص الفارغ يمسح أيضًا شارة «PDF» بعد انتهاء الحفظ.
    await chrome.action.setBadgeText({ ...target, text: "" });
  } catch (_) {
    // التبويب أُغلق أثناء التحديث
  }
}

// ===== التواصل مع الصفحة =====

async function sendToggle(tabId) {
  return chrome.tabs.sendMessage(tabId, { type: "crtl-toggle" });
}

// هل الإصلاح مشغّل في هذا التبويب الآن؟ (false إن لم يكن السكربت محقونًا)
async function getTabState(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "crtl-state" });
    return res?.enabled === true;
  } catch (_) {
    return false;
  }
}

async function injectIntoTab(tabId) {
  await chrome.scripting.insertCSS({
    target: { tabId },
    files: ["content.css"],
  });
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

// يفرض حالة محددة (تشغيل/إيقاف) بدل التبديل
async function applyToTab(tabId, on) {
  if (tabId == null) return;
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "crtl-set", enabled: on });
    if (typeof res?.enabled !== "boolean") throw new Error("لا استجابة");
    await updateAction(res.enabled, tabId);
    return;
  } catch (_) {}

  if (!on) {
    await updateAction(false, tabId);
    return;
  }

  try {
    await injectIntoTab(tabId);
    const res = await chrome.tabs.sendMessage(tabId, { type: "crtl-set", enabled: true });
    await updateAction(res?.enabled === true, tabId);
  } catch (_) {
    await updateAction(false, tabId);
  }
}

// المسار الاحتياطي للمواقع الدائمة: إن لم يُحقن السكربت المسجّل لأي سبب
// (تسجيل ضاع بعد تحديث الإضافة، أو صفحة كانت مفتوحة قبل التثبيت) نحقنه
// نحن مباشرة ما دام إذن الموقع ممنوحًا. إن كان يعمل أصلًا فلا يتغير شيء.
async function ensureAutoOn(tabId, url) {
  if (tabId == null || !url) return false;
  const pattern = patternFromUrl(url);
  if (!pattern) return false;
  const sites = await getSites();
  if (!sites.includes(pattern)) return false;
  if (!(await hasOriginPermission(pattern))) return false;
  await applyToTab(tabId, true);
  return true;
}

// عند تثبيت الإضافة أو تحديثها أو تشغيل المتصفح: شغّل الإصلاح في
// التبويبات المفتوحة فعلًا على مواقع دائمة دون انتظار إعادة تحميلها.
async function applyToOpenTabs() {
  let tabs = [];
  try {
    tabs = await chrome.tabs.query({});
  } catch (_) {
    return;
  }
  for (const tab of tabs) {
    // tab.url لا يصلنا إلا للمواقع التي مُنح إذنها، وهي المطلوبة هنا
    if (!tab?.id || !tab.url) continue;
    try {
      await ensureAutoOn(tab.id, tab.url);
    } catch (_) {}
  }
}

// عنوان التبويب: قد لا يرسله Chrome في كائن tab قبل منح الإذن،
// لذلك نجرّب أكثر من طريق قبل الاستسلام.
async function resolveTabUrl(tab) {
  if (tab?.url) return tab.url;
  if (tab?.id == null) return null;
  try {
    const fresh = await chrome.tabs.get(tab.id);
    if (fresh?.url) return fresh.url;
  } catch (_) {}
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => location.href,
    });
    if (res?.result) return res.result;
  } catch (_) {}
  return null;
}

// ===== حفظ الصفحة كملف PDF =====

// نستخدم بروتوكول DevTools عبر chrome.debugger لأنه الطريقة الوحيدة في
// الإضافات لإنتاج PDF متجهي (نص قابل للتحديد) بأبعاد مخصصة. نطبع بوسائط
// "screen" لا "print" حتى تخرج الصفحة كما يراها المستخدم (بما فيها الوضع
// الداكن والخلفيات)، ونجعل حجم الورقة مساويًا لعرض نافذة العرض وطول
// الصفحة الكامل، فتخرج الصفحة كلها في ورقة واحدة بلا هوامش ولا تقسيم.

const PX_PER_INCH = 96;
// أقصى بُعد تقبله معظم قارئات PDF (200 بوصة = 14400 نقطة)
const MAX_PAPER_INCHES = 200;

function cdp(target, method, params = {}) {
  return chrome.debugger.sendCommand(target, method, params);
}

function pdfFilename(title, url, asciiOnly = false) {
  let base = String(title || "").trim();
  if (!base) {
    try {
      base = new URL(url).hostname;
    } catch (_) {}
  }
  if (!base) base = "page";
  if (asciiOnly) base = base.replace(/[^\x20-\x7e]/g, "");
  base = base
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .replace(/[. ]+$/, "");
  if (!base) base = "page";
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${base} ${stamp}.pdf`;
}

async function notifyTab(tabId, text) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (t) => window.alert(t),
      args: [text],
    });
  } catch (_) {
    // صفحة محمية: لا يمكن عرض الرسالة
  }
}

// يُنفَّذ داخل الصفحة قبل الطباعة: كثير من تطبيقات الويب تجعل المستند
// بطول الشاشة وتضع التمرير في حاوية داخلية (overflow: auto)، فتخرج
// الطباعة بالجزء الظاهر فقط. نوسّع حاويات التمرير هذه وسلسلة آبائها
// مؤقتًا حتى يظهر محتواها كاملًا، ونعطّل المؤثرات التي تتحول إلى صور
// نقطية ضخمة تبطئ فتح الملف، ثم نقيس الطول الحقيقي.
function preparePageForPdf() {
  const doc = document;
  const root = doc.documentElement;
  const body = doc.body;
  const viewportWidth = root.clientWidth;
  const saved = [];
  const seen = new Set();
  const remember = (el) => {
    if (seen.has(el)) return;
    seen.add(el);
    saved.push([el, el.getAttribute("style")]);
  };
  const css = (el) => {
    try {
      return getComputedStyle(el);
    } catch (_) {
      return null;
    }
  };

  // 1) حاويات التمرير العمودي التي يستطيع المستخدم تمريرها فعلًا.
  //    لا نغيّر overflow إطلاقًا (حتى لا يتسرب أي محتوى أفقيًا ويجعل
  //    Chrome يصغّر الصفحة)، بل نوسّع ارتفاع الحاوية إلى ارتفاع محتواها
  //    ونحرر ارتفاع سلسلة آبائها حتى تنمو معها.
  const scrollers = [];
  for (const el of doc.querySelectorAll("body *")) {
    const tag = el.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT" || tag === "PRE" || tag === "CODE") continue;
    const cs = css(el);
    if (!cs) continue;
    const oy = cs.overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) {
      scrollers.push([el, el.scrollHeight]);
    }
  }

  const chain = new Set();
  for (const [el] of scrollers) {
    for (let e = el.parentElement; e && e !== root && e !== body; e = e.parentElement) chain.add(e);
  }

  const freeHeight = (el) => {
    remember(el);
    el.style.setProperty("height", "auto", "important");
    el.style.setProperty("max-height", "none", "important");
    // عنصر داخل flex عمودي يتجاهل height ما دام flex-basis صفرًا
    const pcs = el.parentElement ? css(el.parentElement) : null;
    if (pcs && /flex/.test(pcs.display) && /column/.test(pcs.flexDirection)) {
      el.style.setProperty("flex", "0 0 auto", "important");
    }
  };

  if (root) freeHeight(root);
  if (body) freeHeight(body);
  for (const el of chain) freeHeight(el);
  for (const [el, h] of scrollers) {
    freeHeight(el);
    el.style.setProperty("height", h + "px", "important");
    el.style.setProperty("min-height", h + "px", "important");
  }
  // أعد التمرير إلى الأعلى داخل كل حاوية حتى لا يُقص أول المحتوى
  for (const [el] of scrollers) {
    try {
      el.scrollTop = 0;
    } catch (_) {}
  }

  // 2) عناصر خارج الشاشة أفقيًا بالكامل (ألواح منزلقة، قوائم مخفية بإزاحة):
  //    لا يراها المستخدم لكنها توسّع المستند عند الطباعة فيصغّر Chrome
  //    الصفحة كلها. نخفيها مؤقتًا.
  for (const el of doc.querySelectorAll("body *")) {
    const cs = css(el);
    if (!cs || cs.display === "none") continue;
    if (cs.position !== "fixed" && cs.position !== "absolute") continue;
    let r;
    try {
      r = el.getBoundingClientRect();
    } catch (_) {
      continue;
    }
    if (r.width === 0) continue;
    if (r.right <= 0 || r.left >= viewportWidth) {
      remember(el);
      el.style.setProperty("display", "none", "important");
    }
  }

  // 3) الظلال والتمويه تتحول في PDF إلى صور نقطية كبيرة بأقنعة شفافية،
  //    وكثرتها هي ما يبطئ التمرير في القارئ. نستبدل ظل كل عنصر بحد رفيع.
  for (const el of doc.querySelectorAll("body *")) {
    const cs = css(el);
    if (!cs) continue;
    const hasShadow = cs.boxShadow && cs.boxShadow !== "none";
    const hasFilter = cs.filter && cs.filter !== "none" && /blur|drop-shadow/.test(cs.filter);
    if (!hasShadow && !hasFilter) continue;
    remember(el);
    if (hasShadow) {
      el.style.setProperty("box-shadow", "none", "important");
      if (cs.outlineStyle === "none" && cs.borderStyle === "none") {
        el.style.setProperty("outline", "1px solid rgba(0,0,0,0.08)", "important");
        el.style.setProperty("outline-offset", "-1px", "important");
      }
    }
    if (hasFilter) el.style.setProperty("filter", "none", "important");
  }

  const style = doc.createElement("style");
  style.id = "crtl-pdf-style";
  style.textContent = `
    *, *::before, *::after {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      animation: none !important;
      transition: none !important;
      text-shadow: none !important;
    }
  `;
  doc.head.appendChild(style);

  window.__crtlPdfRestore = () => {
    for (const [el, st] of saved) {
      if (st == null || st === "") el.removeAttribute("style");
      else el.setAttribute("style", st);
    }
    style.remove();
    delete window.__crtlPdfRestore;
  };

  // بعد التوسيع: الأبعاد الحقيقية للمحتوى
  let height = Math.max(root.scrollHeight, body ? body.scrollHeight : 0);
  for (const [el] of scrollers) {
    try {
      height = Math.max(height, el.getBoundingClientRect().bottom + window.scrollY);
    } catch (_) {}
  }
  const docWidth = Math.max(root.scrollWidth, body ? body.scrollWidth : 0);
  return { width: viewportWidth, height: Math.ceil(height), docWidth };
}

async function evalInPage(target, fn) {
  const res = await cdp(target, "Runtime.evaluate", {
    expression: `(${fn.toString()})()`,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res?.exceptionDetails) {
    throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || "خطأ داخل الصفحة");
  }
  return res?.result?.value;
}

async function renderPdf(tabId) {
  const target = { tabId };
  await chrome.debugger.attach(target, "1.3");
  let prepared = false;
  try {
    await cdp(target, "Emulation.setEmulatedMedia", { media: "screen" });

    const m = await cdp(target, "Page.getLayoutMetrics");
    const content = m.cssContentSize || m.contentSize || {};
    const viewport = m.cssLayoutViewport || m.layoutViewport || {};

    let widthPx = Math.round(viewport.clientWidth || content.width || 800);
    let heightPx = Math.round(Math.max(content.height || 0, viewport.clientHeight || 0));

    // وسّع حاويات التمرير الداخلية وقِس الطول الحقيقي
    try {
      const dims = await evalInPage(target, preparePageForPdf);
      prepared = true;
      if (dims?.height > heightPx) heightPx = Math.round(dims.height);
      if (dims?.width && !viewport.clientWidth) widthPx = Math.round(dims.width);
    } catch (_) {
      // نكمل بالقياس الأساسي
    }

    // العرض = عرض نافذة العرض (حتى يبقى التخطيط كما يراه المستخدم)،
    // والطول = طول الصفحة كاملة بما فيه ما يُرى بالتمرير.
    widthPx = Math.max(1, widthPx);
    heightPx = Math.max(1, heightPx);

    // هامش صغير لطول الورقة حتى لا يخرج سطر أخير في ورقة ثانية فارغة
    // بسبب فرق تقريب بين تخطيط الشاشة وتخطيط الطباعة.
    const paperWidth = Math.min(widthPx / PX_PER_INCH, MAX_PAPER_INCHES);
    const paperHeight = Math.min((heightPx + 2) / PX_PER_INCH, MAX_PAPER_INCHES);

    const res = await cdp(target, "Page.printToPDF", {
      printBackground: true,
      preferCSSPageSize: false,
      displayHeaderFooter: false,
      landscape: false,
      scale: 1,
      paperWidth,
      paperHeight,
      marginTop: 0,
      marginBottom: 0,
      marginLeft: 0,
      marginRight: 0,
      // الوسوم البنيوية والفهرس يضخّمان الملف ويبطئان التمرير في القارئ
      generateTaggedPDF: false,
      generateDocumentOutline: false,
      transferMode: "ReturnAsBase64",
    });
    if (!res?.data) throw new Error("لم يُعِد المتصفح أي بيانات PDF");
    return res.data;
  } finally {
    if (prepared) {
      try {
        await evalInPage(target, () => {
          if (typeof window.__crtlPdfRestore === "function") window.__crtlPdfRestore();
        });
      } catch (_) {}
    }
    try {
      await cdp(target, "Emulation.setEmulatedMedia", { media: "" });
    } catch (_) {}
    try {
      await chrome.debugger.detach(target);
    } catch (_) {}
  }
}

const pdfInProgress = new Set();

async function savePageAsPdf(tab) {
  if (!tab?.id) return;
  const tabId = tab.id;
  if (pdfInProgress.has(tabId)) return;
  pdfInProgress.add(tabId);

  const wasOn = await getTabState(tabId);
  try {
    await chrome.action.setBadgeText({ tabId, text: "PDF" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#2563EB" });
    await chrome.action.setTitle({ tabId, title: "جارٍ إنشاء ملف PDF…" });
  } catch (_) {}

  try {
    const data = await renderPdf(tabId);
    const url = (await resolveTabUrl(tab)) || tab.url || "";
    const dataUrl = "data:application/pdf;base64," + data;
    try {
      await chrome.downloads.download({
        url: dataUrl,
        filename: pdfFilename(tab.title, url),
        conflictAction: "uniquify",
      });
    } catch (err) {
      // بعض الأنظمة ترفض أسماء الملفات غير اللاتينية؛ نعيد المحاولة باسم بسيط
      if (!/filename/i.test(String(err?.message || err))) throw err;
      await chrome.downloads.download({
        url: dataUrl,
        filename: pdfFilename(null, url, true),
        conflictAction: "uniquify",
      });
    }
  } catch (err) {
    const reason = String(err?.message || err || "");
    let msg = "تعذر حفظ الصفحة كملف PDF.";
    if (/chrome:|extension|devtools|Cannot access|Cannot attach/i.test(reason)) {
      msg += "\nهذه الصفحة محمية أو مفتوحة فيها أدوات المطوّر؛ أغلق أدوات المطوّر أو جرّب صفحة أخرى.";
    } else if (reason) {
      msg += "\n" + reason;
    }
    await notifyTab(tabId, msg);
  } finally {
    pdfInProgress.delete(tabId);
    await updateAction(wasOn, tabId);
  }
}

// ===== الإملاء =====

// الاختصار (أو «إملاء» في قائمة الزر الأيمن على حقل كتابة) يبدأ التسجيل،
// ومرة ثانية توقفه فيُكتب ما قيل في الحقل. التسجيل والطلب إلى Gemini في
// مستند خفي (offscreen.js)، والكتابة في الصفحة في dictate.js؛ هنا ننسق بينهما.

const MENU_DICTATE = "crtl-dictate";
const MENU_CAPTURE = "mango-capture";
const MENU_FILL = "mango-fill";
const COMMAND_DICTATE = "dictate";
// ما تعلّمه الإملاء عن الحساب: النموذج الذي نجح يُحفظ دائمًا، وأي تحسين
// رفضته الواجهة يُترك حتى إغلاق المتصفح فقط، فلا يُفقد إلى الأبد برفض عابر.
const DICT_MODEL = "dictModel";
const DICT_TUNING = "dictTuning";

const DICT_ERRORS = {
  "mic-denied": "اسمح بالميكروفون من الإعدادات",
  "mic-busy": "الميكروفون مشغول",
  "mic-lost": "انقطع الميكروفون",
  "mic-error": "تعذّر تشغيل الميكروفون",
};

// { session, tabId, frameId, phase: "starting" | "recording" | "busy" }
let dict = null;
let dictSession = 0;
let offscreenCreating = null;

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (contexts.length) return;
  if (!offscreenCreating) {
    offscreenCreating = chrome.offscreen
      .createDocument({
        url: "offscreen.html",
        reasons: ["USER_MEDIA"],
        justification: "تسجيل الإملاء من الميكروفون",
      })
      .finally(() => (offscreenCreating = null));
  }
  await offscreenCreating;
}

async function closeOffscreen() {
  // جلسة جديدة بدأت في الأثناء تستعمل المستند نفسه.
  if (dict) return;
  try {
    await chrome.offscreen.closeDocument();
  } catch (_) {}
}

function toOffscreen(msg) {
  return chrome.runtime.sendMessage({ target: "offscreen", ...msg });
}

function toFrame(tabId, frameId, msg) {
  return chrome.tabs.sendMessage(tabId, { type: "crtl-dict", ...msg }, { frameId }).catch(() => null);
}

function openDictationSettings() {
  chrome.tabs.create({ url: chrome.runtime.getURL("options.html#dictation") });
}

// يحقن dictate.js ويعيد الإطار الذي فيه الحقل. الإطار العلوي إلزامي (فيه
// الشريط)، وبقية الإطارات قد يرفض Chrome بعضها فلا يمنع ذلك الإملاء.
async function prepareTab(tabId, frameHint) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["dictate.js"] });
  if (frameHint) {
    try {
      await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameHint] }, files: ["dictate.js"] });
      return frameHint;
    } catch (_) {
      return 0;
    }
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ["dictate.js"] });
  } catch (_) {}
  let probes = [];
  try {
    probes = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => globalThis.__crtlDictProbe?.() ?? null,
    });
  } catch (_) {}
  // الإطار العلوي يُعدّ مركّزًا أيضًا حين يكون المؤشر في إطار داخله، فنفضّل الداخلي.
  const hit = probes
    .filter((p) => p?.result?.focused && p.result.editable)
    .sort((a, b) => (b.frameId || 0) - (a.frameId || 0))[0];
  return hit?.frameId || 0;
}

async function startDictation(tab, frameHint) {
  const stored = await MangoStore.getDictSettings();
  const tuning = (await chrome.storage.session.get(DICT_TUNING))[DICT_TUNING] || {};
  const key = stored.key;
  if (!key) {
    openDictationSettings();
    return;
  }

  let frameId;
  try {
    frameId = await prepareTab(tab.id, frameHint);
  } catch (_) {
    // صفحة محمية مثل chrome:// أو متجر الإضافات
    return;
  }

  const session = ++dictSession;
  dict = { session, tabId: tab.id, frameId, phase: "starting" };
  if (frameId) await toFrame(tab.id, frameId, { op: "begin", target: true });
  await toFrame(tab.id, 0, { op: "begin", ui: true, target: frameId === 0 });

  let res = null;
  try {
    await ensureOffscreen();
    res = await toOffscreen({
      type: "start",
      session,
      key,
      lang: stored.lang,
      model: stored.model,
      thinkingStep: tuning.thinkingStep,
      compressed: tuning.compressed,
    });
  } catch (_) {}

  if (dict?.session !== session) return;
  if (!res?.ok) {
    const error = res?.error || "mic-error";
    await endDictation(DICT_ERRORS[error] || DICT_ERRORS["mic-error"]);
    await closeOffscreen();
    if (error === "mic-denied") openDictationSettings();
    return;
  }
  dict.phase = "recording";
}

async function stopDictation() {
  if (!dict || dict.phase !== "recording") return;
  dict.phase = "busy";
  toOffscreen({ type: "stop", session: dict.session }).catch(() => {});
  await toFrame(dict.tabId, 0, { op: "busy" });
}

async function cancelDictation() {
  if (!dict) return;
  toOffscreen({ type: "cancel", session: dict.session }).catch(() => {});
  await endDictation(null, true);
  await closeOffscreen();
}

// يُنهي الجلسة في الصفحة: الحقل أولًا (فينسخ ما لم يُكتب)، ثم الشريط.
async function endDictation(message, cancelled = false) {
  const d = dict;
  dict = null;
  if (!d) return;
  const res = await toFrame(d.tabId, d.frameId, { op: "end", target: true, cancelled });
  if (!message && res?.copied === true) message = "نُسخ النص";
  else if (!message && res?.copied === false) message = "تعذّرت الكتابة هنا";
  await toFrame(d.tabId, 0, { op: "end", ui: true, message });
}

async function toggleDictation(tab, frameHint) {
  if (!tab?.id) return;
  if (dict) {
    if (dict.tabId === tab.id && dict.phase === "recording") await stopDictation();
    return;
  }
  await startDictation(tab, frameHint);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  // من الصفحة: زر الإيقاف أو الإلغاء في الشريط، أو Esc
  if (msg?.type === "crtl-dict-stop" || msg?.type === "crtl-dict-cancel") {
    if (!dict || sender?.tab?.id !== dict.tabId) return;
    if (msg.type === "crtl-dict-stop") stopDictation();
    else cancelDictation();
    return;
  }

  // من المستند الخفي
  if (msg?.target !== "background" || !dict || msg.session !== dict.session) return;
  switch (msg.type) {
    case "off-level":
      toFrame(dict.tabId, 0, { op: "level", elapsed: msg.elapsed, level: msg.level });
      break;
    case "off-stopped":
      // توقف من تلقاء نفسه (بلوغ الحد أو انقطاع الميكروفون)
      if (dict.phase === "recording") stopDictation();
      break;
    case "off-text":
      toFrame(dict.tabId, dict.frameId, { op: "text", piece: msg.piece });
      break;
    case "off-done":
      if (msg.tuning) {
        const { model, ...rest } = msg.tuning;
        if (model) chrome.storage.local.set({ [DICT_MODEL]: model });
        chrome.storage.session.set({ [DICT_TUNING]: rest });
      }
      endDictation(msg.error || (msg.reason && msg.reason !== "limit" ? DICT_ERRORS[msg.reason] : null)).then(
        closeOffscreen
      );
      break;
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === COMMAND_DICTATE) toggleDictation(tab);
  else if (command === "magic-fill") magicFill(tab);
});

// الصفحة أُغلقت أو انتقلت: لا يُكتب شيء في مكان آخر.
chrome.tabs.onRemoved.addListener((tabId) => {
  if (dict?.tabId === tabId) cancelDictation();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (dict?.tabId === tabId && changeInfo.status === "loading") cancelDictation();
});

// ===== قائمة الزر الأيمن =====

function createMenus() {
  chrome.contextMenus.removeAll(() => {
    // قائمة الأيقونة: قسمان بحسب الميزة، ثم الإعدادات.
    const menu = (id, title, contexts, extra = {}) => chrome.contextMenus.create({ id, title, contexts, ...extra });
    menu(GROUP_FORMS, "ملء النماذج", ["action"]);
    menu(MENU_FILL_ACTION, "الملء السحري", ["action"], { parentId: GROUP_FORMS });
    menu(MENU_CAPTURE_ACTION, "الالتقاط السحري", ["action"], { parentId: GROUP_FORMS });
    menu(GROUP_PAGE, "أدوات الصفحة", ["action"]);
    menu(MENU_RTL, "تصحيح اتجاه النص العربي", ["action"], { parentId: GROUP_PAGE });
    menu(MENU_ALWAYS, "تشغيل دائمًا على هذا الموقع", ["action"], { parentId: GROUP_PAGE, type: "checkbox", checked: false });
    menu("sep-page", "", ["action"], { parentId: GROUP_PAGE, type: "separator" });
    menu(MENU_PDF, "حفظ الصفحة PDF", ["action"], { parentId: GROUP_PAGE });
    menu("sep-1", "", ["action"], { type: "separator" });
    menu(MENU_MANAGE, "الإعدادات", ["action"]);
    // داخل الصفحة
    menu(MENU_FILL, "الملء السحري", ["page", "editable"]);
    menu(MENU_CAPTURE, "الالتقاط السحري", ["page", "editable"]);
    menu(MENU_PDF_PAGE, "حفظ الصفحة PDF", ["page"]);
    menu(MENU_DICTATE, "إملاء", ["editable"]);
  });
}

async function refreshMenuForTab(tab) {
  let checked = false;
  if (tab?.url) checked = await isAlwaysOn(tab.url);
  try {
    await chrome.contextMenus.update(MENU_ALWAYS, { checked });
  } catch (_) {}
}

async function refreshMenuForActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    await refreshMenuForTab(tab);
  } catch (_) {}
}

function openGrantPage(pattern) {
  const url = chrome.runtime.getURL(`options.html?grant=${encodeURIComponent(pattern)}`);
  chrome.tabs.create({ url });
}

async function enableSite(pattern, tab) {
  let granted = false;
  try {
    granted = await chrome.permissions.request({ origins: [pattern] });
  } catch (_) {
    // بعض إصدارات Chrome لا تسمح بطلب الإذن من عامل الخدمة مباشرة
    granted = await hasOriginPermission(pattern);
  }

  if (!granted) {
    try {
      await chrome.contextMenus.update(MENU_ALWAYS, { checked: false });
    } catch (_) {}
    openGrantPage(pattern);
    return;
  }

  const sites = await getSites();
  sites.push(pattern);
  await setSites(sites);
  await syncRegistration();
  await applyToTab(tab?.id, true);
}

async function disableSite(pattern, tab) {
  const sites = (await getSites()).filter((p) => p !== pattern);
  await setSites(sites);
  await syncRegistration();
  try {
    await chrome.permissions.remove({ origins: [pattern] });
  } catch (_) {}
  await applyToTab(tab?.id, false);
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_MANAGE) {
    chrome.runtime.openOptionsPage();
    return;
  }
  if (info.menuItemId === MENU_PDF || info.menuItemId === MENU_PDF_PAGE) {
    await savePageAsPdf(tab);
    return;
  }
  if (info.menuItemId === MENU_RTL) {
    await toggleRtl(tab);
    return;
  }
  if (info.menuItemId === MENU_FILL || info.menuItemId === MENU_FILL_ACTION) {
    await magicFill(tab);
    return;
  }
  if (info.menuItemId === MENU_CAPTURE || info.menuItemId === MENU_CAPTURE_ACTION) {
    await magicCapture(tab);
    return;
  }
  if (info.menuItemId === MENU_DICTATE) {
    await toggleDictation(tab, info.frameId);
    return;
  }
  if (info.menuItemId !== MENU_ALWAYS) return;

  const url = info.pageUrl || (await resolveTabUrl(tab));
  const pattern = patternFromUrl(url);
  if (!pattern) {
    // صفحات محمية مثل chrome:// أو متجر الإضافات
    try {
      await chrome.contextMenus.update(MENU_ALWAYS, { checked: false });
    } catch (_) {}
    return;
  }

  if (info.checked) await enableSite(pattern, tab);
  else await disableSite(pattern, tab);
});

// ===== الضغط على الأيقونة =====

chrome.action.onClicked.addListener((tab) => toggleRtl(tab));

// يقلب إصلاح الاتجاه في التبويب: من الأيقونة أو من «أدوات الصفحة».
async function toggleRtl(tab) {
  // لا نعتمد على tab.url؛ قد لا يرسله Chrome قبل منح activeTab بالكامل.
  // نحاول الحقن مباشرة، وسترفضه فقط الصفحات المحمية مثل chrome:// والمتجر.
  if (!tab?.id) return;

  let result;
  try {
    result = await sendToggle(tab.id);
    if (typeof result?.enabled !== "boolean") {
      throw new Error("لم تصل استجابة صالحة من الصفحة");
    }
  } catch (_) {
    try {
      await injectIntoTab(tab.id);
      result = await sendToggle(tab.id);
      if (typeof result?.enabled !== "boolean") {
        throw new Error("تعذر تشغيل الإضافة في الصفحة");
      }
    } catch (_) {
      await updateAction(false, tab.id);
      return;
    }
  }

  await updateAction(result?.enabled === true, tab.id);
}

// ===== رسائل سكربت المحتوى =====

// يسأل سكربت المحتوى عند تحميله: هل هذا الموقع من المواقع الدائمة؟
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "crtl-hello") return;
  (async () => {
    const url = sender?.tab?.url || message.url || null;
    const auto = url ? await isAlwaysOn(url) : false;
    if (auto && sender?.tab?.id != null) await updateAction(true, sender.tab.id);
    sendResponse({ autoStart: auto });
  })();
  return true; // الاستجابة غير متزامنة
});

// ===== متابعة حالة التبويبات =====

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const url = changeInfo.url || tab?.url || null;

  if (changeInfo.status === "loading") {
    const on = url ? await isAlwaysOn(url) : false;
    await updateAction(on, tabId);
    if (tab?.active) await refreshMenuForTab({ ...tab, url });
    return;
  }

  // اكتمل التحميل: تأكد أن الإصلاح يعمل فعلًا على المواقع الدائمة،
  // حتى لو لم يُحقن السكربت المسجّل لأي سبب.
  if (changeInfo.status === "complete") {
    try {
      await ensureAutoOn(tabId, url);
    } catch (_) {}
  }
});

chrome.tabs.onActivated.addListener(() => refreshMenuForActiveTab());
chrome.windows?.onFocusChanged?.addListener(() => refreshMenuForActiveTab());

// إن سحب المستخدم الإذن من إعدادات Chrome نُسقط الموقع من القائمة
chrome.permissions.onRemoved.addListener(async (permissions) => {
  const removed = permissions?.origins || [];
  if (!removed.length) return;
  const sites = await getSites();
  const kept = sites.filter((p) => !removed.includes(p));
  if (kept.length !== sites.length) await setSites(kept);
  await syncRegistration();
  await refreshMenuForActiveTab();
});

// إن مُنح إذن موقع من صفحة الإعدادات نحدّث التسجيل فورًا
chrome.permissions.onAdded.addListener(async () => {
  await syncRegistration();
  await applyToOpenTabs();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "sync" || !changes[STORAGE_KEY]) return;
  syncRegistration().then(applyToOpenTabs);
  refreshMenuForActiveTab();
});

chrome.runtime.onInstalled.addListener(() => {
  MangoStore.migrateToSync().catch(() => {});
  createMenus();
  updateAction(false);
  syncRegistration().then(applyToOpenTabs);
});

chrome.runtime.onStartup.addListener(() => {
  MangoStore.migrateToSync().catch(() => {});
  createMenus();
  updateAction(false);
  syncRegistration().then(applyToOpenTabs);
});
