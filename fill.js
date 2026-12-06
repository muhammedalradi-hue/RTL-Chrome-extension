// قراءة حقول النماذج وتعبئتها داخل الصفحة. يُحقن في كل الإطارات عند
// الطلب فقط (الالتقاط السحري أو الملء السحري)، ولا يرسل شيئًا بنفسه:
// عامل الخدمة يستدعي __mangoScan و__mangoApply ويجمع النتائج من الإطارات.
// لا يضغط هذا الملف أي زر إرسال، ولا يلمس حقول كلمات المرور أو البطاقات.

(() => {
  "use strict";

  if (globalThis.__mangoFillLoaded) return;
  globalThis.__mangoFillLoaded = true;

  const TEXT_TYPES = new Set(["", "text", "email", "tel", "url", "search", "number", "date", "month"]);
  const CONSENT = /agree|terms|consent|privacy|newsletter|subscribe|أوافق|اوافق|الشروط|الأحكام|الخصوصية|النشرة|اشترك/i;
  const MARK_MS = 8000;
  const PLACEHOLDER = /^(اختر|اختار|حدد|إختر|select|choose|please select|pick|-+|…|\.\.\.)(\s.*)?$/i;

  let seq = 0;
  const fid = (el) => el.dataset.mangoFid || (el.dataset.mangoFid = "f" + ++seq);
  const clean = (s, n = 120) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

  function visible(el) {
    if (!el.isConnected) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function textById(ids) {
    return clean(
      String(ids || "")
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent || "")
        .join(" ")
    );
  }

  // أقرب نص قبل الحقل في الحاوية نفسها (نماذج بلا label).
  function nearbyText(el) {
    for (let node = el, depth = 0; node && depth < 3; node = node.parentElement, depth++) {
      let prev = node.previousElementSibling;
      while (prev) {
        if (!prev.querySelector?.("input,select,textarea")) {
          const t = clean(prev.textContent, 80);
          if (t) return t;
        }
        prev = prev.previousElementSibling;
      }
    }
    return "";
  }

  function labelOf(el) {
    const parts = [];
    if (el.labels?.length) parts.push([...el.labels].map((l) => l.textContent).join(" "));
    else if (el.closest("label")) parts.push(el.closest("label").textContent);
    if (el.getAttribute("aria-labelledby")) parts.push(textById(el.getAttribute("aria-labelledby")));
    const label = clean(parts.join(" "));
    return label || nearbyText(el);
  }

  function groupLabel(el) {
    const fs = el.closest("fieldset");
    const legend = fs?.querySelector("legend")?.textContent;
    if (legend) return clean(legend);
    const group = el.closest('[role="radiogroup"],[role="group"]');
    if (group) return clean(group.getAttribute("aria-label") || textById(group.getAttribute("aria-labelledby")));
    const first = document.querySelector(`input[name="${CSS.escape(el.name)}"]`);
    return first ? nearbyText(first.closest("label") || first) : "";
  }

  function optionText(input) {
    return clean(labelOf(input) || input.value, 60);
  }

  function isCustomCombo(el) {
    const role = el.getAttribute("role");
    return role === "combobox" || (el.getAttribute("aria-haspopup") === "listbox" && el.tagName !== "SELECT");
  }

  // يجمع الحقول الظاهرة. mode: "capture" (المعبّأ مع قيمته) أو "fill" (الفارغ بلا قيمة).
  function scan(mode) {
    const capture = mode === "capture";
    const out = [];
    const groups = new Set();

    for (const el of document.querySelectorAll("input, select, textarea, [role=combobox], [aria-haspopup=listbox]")) {
      if (el.disabled || el.readOnly || el.closest("[data-mango-ui]")) continue;
      const tag = el.tagName.toLowerCase();
      const type = tag === "input" ? (el.getAttribute("type") || "").toLowerCase() : tag;
      if (type === "hidden" || type === "password" || type === "file" || type === "submit" || type === "button") continue;

      if (type === "radio" || type === "checkbox") {
        const key = type + ":" + (el.name || fid(el));
        if (groups.has(key)) continue;
        groups.add(key);
        const members = el.name
          ? [...document.querySelectorAll(`input[type="${type}"][name="${CSS.escape(el.name)}"]`)]
          : [el];
        if (!members.some(visible)) continue;
        const single = type === "checkbox" && members.length === 1;
        const label = single ? labelOf(el) : groupLabel(el) || labelOf(el);
        if (type === "checkbox" && CONSENT.test(label + " " + members.map(optionText).join(" "))) continue;
        const checked = members.filter((m) => m.checked);
        if (capture ? !checked.length : checked.length) continue;
        out.push({
          fid: fid(members[0]),
          tag: "input",
          type,
          label,
          name: el.name || "",
          options: members.slice(0, 40).map((m) => ({ text: optionText(m), value: m.value })),
          value: capture ? checked.map(optionText).join("، ") : undefined,
        });
        continue;
      }

      const custom = isCustomCombo(el);
      if (!custom && tag === "input" && !TEXT_TYPES.has(type)) continue;
      if (!visible(el)) continue;
      // عنصر combobox داخله حقل إدخال: يكفي الحقل نفسه.
      if (custom && tag !== "input" && el.querySelector("input")) continue;

      let value = "";
      if (tag === "select") value = el.selectedIndex > 0 || el.value ? clean(el.selectedOptions[0]?.textContent, 200) : "";
      else if (tag === "input" || tag === "textarea") value = el.value;
      else value = clean(el.textContent, 200);
      if (tag === "select" && el.selectedIndex === 0 && !el.options[0]?.value) value = "";
      // قائمة مخصصة تعرض نص «اختر» حين لا يكون فيها اختيار.
      if (custom && tag !== "input" && (value === clean(el.getAttribute("aria-placeholder")) || PLACEHOLDER.test(value))) value = "";

      const filled = String(value).trim() !== "";
      if (capture ? !filled : filled) continue;

      const d = {
        fid: fid(el),
        tag,
        type: custom ? "combobox" : type,
        label: labelOf(el),
        name: el.getAttribute("name") || "",
        id: el.id || "",
        autocomplete: el.getAttribute("autocomplete") || "",
        placeholder: clean(el.getAttribute("placeholder"), 80),
        aria: clean(el.getAttribute("aria-label"), 80),
        maxLength: el.maxLength > 0 ? el.maxLength : undefined,
        multiline: tag === "textarea" || el.isContentEditable || undefined,
      };
      if (tag === "select") {
        d.options = [...el.options].slice(0, 300).map((o) => ({ text: clean(o.textContent, 60), value: o.value }));
      }
      if (capture) d.value = String(value).slice(0, 2000);
      out.push(d);
    }
    return { fields: out, title: clean(document.title, 120), url: location.origin };
  }

  // ===== التعبئة =====

  function setNative(el, value) {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : el instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
    // المُعدِّل الأصلي من النموذج الأولي: React وAngular يتابعان القيمة
    // بتعريف خاص على العنصر، فنتجاوزه حتى يرى الإطار أن القيمة تغيّرت.
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  }

  function fire(el, ...types) {
    for (const t of types) {
      const ev = t === "input" ? new InputEvent("input", { bubbles: true, inputType: "insertText" }) : new Event(t, { bubbles: true });
      el.dispatchEvent(ev);
    }
  }

  function toIsoDate(v) {
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    return null;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function mark(el) {
    ensureStyle();
    el.setAttribute("data-mango-filled", "");
    const clear = () => el.removeAttribute("data-mango-filled");
    el.addEventListener("input", clear, { once: true });
    setTimeout(clear, MARK_MS);
  }

  let styleEl = null;
  function ensureStyle() {
    if (styleEl?.isConnected) return;
    styleEl = document.createElement("style");
    styleEl.setAttribute("data-mango-ui", "");
    styleEl.textContent = `
      [data-mango-filled] {
        outline: 2px solid #d97706 !important;
        outline-offset: 1px !important;
        background-color: #fef3c7 !important;
        color: #1f2937 !important;
        transition: background-color 200ms, outline-color 200ms;
      }
      @media (prefers-reduced-motion: reduce) { [data-mango-filled] { transition: none; } }`;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  async function pickCustom(el, text) {
    el.focus();
    for (const t of ["pointerdown", "mousedown", "mouseup", "click"]) {
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
    }
    if (el.tagName === "INPUT") {
      setNative(el, text);
      fire(el, "input");
    }
    const want = norm(text);
    for (let i = 0; i < 10; i++) {
      await sleep(80);
      const list = el.getAttribute("aria-controls") && document.getElementById(el.getAttribute("aria-controls"));
      const opts = [...(list || document).querySelectorAll('[role="option"]')].filter(visible);
      const hit = opts.find((o) => norm(o.textContent) === want) || opts.find((o) => norm(o.textContent).includes(want));
      if (hit) {
        for (const t of ["pointerdown", "mousedown", "mouseup", "click"]) {
          hit.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
        }
        return true;
      }
    }
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return false;
  }

  // items: [{ fid, value, option }] — option رقم الخيار للقوائم والأزرار الدائرية.
  async function apply(items) {
    const done = [];
    for (const it of items) {
      const el = document.querySelector(`[data-mango-fid="${CSS.escape(it.fid)}"]`);
      if (!el) continue;
      try {
        const type = (el.getAttribute("type") || "").toLowerCase();
        if (type === "radio" || type === "checkbox") {
          const members = el.name
            ? [...document.querySelectorAll(`input[type="${type}"][name="${CSS.escape(el.name)}"]`)]
            : [el];
          const picks = (Array.isArray(it.option) ? it.option : [it.option]).filter((n) => n != null && members[n]);
          for (const n of picks) {
            const m = members[n];
            // click يمر عبر معالجات الإطار نفسه (React وAngular) كما لو ضغطه المستخدم.
            if (!m.checked) m.click();
            mark(m.closest("label") || m);
          }
          if (picks.length) done.push(it.fid);
          continue;
        }
        if (el.tagName === "SELECT") {
          if (it.option == null || !el.options[it.option]) continue;
          el.focus();
          setNative(el, el.options[it.option].value);
          fire(el, "input", "change");
          el.blur();
          mark(el);
          done.push(it.fid);
          continue;
        }
        if (isCustomCombo(el)) {
          if (await pickCustom(el, it.value)) {
            mark(el.closest('[class*="control"],[class*="select"]') || el);
            done.push(it.fid);
          }
          continue;
        }
        let value = String(it.value);
        if (type === "date") {
          value = toIsoDate(value);
          if (!value) continue;
        }
        if (el.isContentEditable) {
          el.focus();
          document.execCommand("insertText", false, value);
        } else {
          el.focus();
          setNative(el, el.maxLength > 0 ? value.slice(0, el.maxLength) : value);
          fire(el, "input", "change");
          el.blur();
        }
        mark(el);
        done.push(it.fid);
      } catch (_) {}
    }
    return done;
  }

  globalThis.__mangoScan = scan;
  globalThis.__mangoApply = apply;
})();
