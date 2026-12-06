// لوحة الالتقاط والملء داخل الصفحة (الإطار العلوي فقط)، في Shadow DOM
// حتى لا تتأثر بتنسيق الموقع ولا تؤثر فيه. تعرض ولا تقرر: الحفظ والتوليد
// يطلبهما المستخدم بنفسه، وتُرسل إلى عامل الخدمة.

(() => {
  "use strict";

  if (globalThis.__mangoPanelLoaded) return;
  globalThis.__mangoPanelLoaded = true;

  const STYLE = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .panel {
      --bg: #ffffff; --fg: #1f2937; --muted: #6b7280; --line: #e5e7eb; --soft: #f3f4f6;
      --accent: #16835b; --accent-ink: #ffffff; --danger: #b91c1c; --warn-bg: #fef3c7; --warn-fg: #92400e;
      position: fixed;
      inset-block-start: 16px;
      inset-inline-end: 16px;
      z-index: 2147483647;
      width: min(380px, calc(100vw - 32px));
      max-height: calc(100vh - 32px);
      display: flex;
      flex-direction: column;
      background: var(--bg);
      color: var(--fg);
      border-radius: 12px;
      box-shadow: 0 12px 32px rgba(17, 24, 39, 0.22);
      font: 14px/1.7 system-ui, "Segoe UI", Tahoma, sans-serif;
      animation: in 240ms cubic-bezier(.2, .8, .2, 1);
    }
    @media (prefers-color-scheme: dark) {
      .panel { --bg: #111827; --fg: #e5e7eb; --muted: #9ca3af; --line: #374151; --soft: #1f2937;
        --accent: #34d399; --accent-ink: #052e1c; --danger: #f87171; --warn-bg: #451a03; --warn-fg: #fcd34d; }
    }
    @keyframes in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    header { display: flex; align-items: center; gap: 8px; padding: 12px 16px 8px; }
    h2 { flex: 1; margin: 0; font-size: 16px; font-weight: 600; }
    .body { overflow: auto; padding: 4px 16px 12px; }
    footer { display: flex; gap: 8px; padding: 12px 16px; border-block-start: 1px solid var(--line); }
    button {
      font: inherit; cursor: pointer; height: 36px; padding-inline: 14px; border-radius: 8px;
      border: 1px solid var(--line); background: transparent; color: var(--fg);
      transition: background-color 200ms, transform 140ms;
    }
    button:active { transform: scale(.97); }
    button:hover { background: var(--soft); }
    button:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    button.primary { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); font-weight: 600; }
    button.primary:disabled { opacity: .55; cursor: default; }
    button.icon { width: 36px; padding: 0; display: grid; place-items: center; border-color: transparent; color: var(--muted); }
    button.icon svg { width: 18px; height: 18px; }
    .state { margin: 0 0 8px; color: var(--muted); }
    .state strong { color: var(--fg); font-weight: 600; font-variant-numeric: tabular-nums; }
    .note { margin: 0 0 12px; padding: 8px 12px; border-radius: 8px; background: var(--warn-bg); color: var(--warn-fg); }
    .note button { height: 28px; padding-inline: 10px; margin-inline-start: 8px; border-color: currentColor; color: inherit; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 20px 132px 1fr; gap: 8px; align-items: center; padding-block: 6px; }
    li + li { border-block-start: 1px solid var(--line); }
    li.off { color: var(--muted); }
    li.off input[type=text], li.off select { opacity: .6; }
    input[type=checkbox] { width: 18px; height: 18px; margin: 0; accent-color: var(--accent); }
    select, input[type=text] {
      font: inherit; width: 100%; min-width: 0; height: 36px; padding-inline: 8px; border-radius: 6px;
      border: 1px solid var(--line); background: var(--bg); color: var(--fg);
    }
    .gen { padding-block: 10px; }
    .gen + .gen { border-block-start: 1px solid var(--line); }
    .gen-name { display: block; margin-bottom: 6px; font-weight: 600; }
    h3 { font-size: 14px; font-weight: 600; margin: 16px 0 0; }
    .gen-row { display: flex; gap: 8px; }
    .gen label { display: block; color: var(--muted); font-size: 12px; margin-bottom: 2px; }
    .gen-row input { flex: 1; }
    .gen.done .gen-row { display: none; }
    .gen-state { color: var(--muted); }
    .skeleton { height: 36px; border-radius: 6px; background: var(--soft); margin-block: 8px; }
    .error { color: var(--danger); margin: 0 0 8px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    [hidden] { display: none !important; }
  `;

  const ICON_CLOSE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  const NOTES = {
    "no-key": "بعض الحقول لم تُصنَّف لأن مفتاح Gemini غير مضاف.",
    "ai-failed": "تعذّر الاتصال بـ Gemini، فبقيت بعض الحقول دون تصنيف.",
  };

  let host = null;
  let root = null;
  let lastFocus = null;

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null) e.append(kid);
    return e;
  }

  function close() {
    host?.remove();
    host = null;
    lastFocus?.focus?.({ preventScroll: true });
  }

  function send(msg) {
    return chrome.runtime.sendMessage(msg).catch(() => null);
  }

  function frame(title, body, foot) {
    if (!host) {
      lastFocus = document.activeElement;
      host = document.createElement("mango-panel");
      host.setAttribute("data-mango-ui", "");
      root = host.attachShadow({ mode: "open" });
      document.documentElement.appendChild(host);
    }
    root.textContent = "";
    root.append(el("style", {}, STYLE));
    const panel = el(
      "section",
      { class: "panel", dir: "rtl", lang: "ar", role: "dialog", "aria-label": title },
      el("header", {}, el("h2", {}, title), el("button", { class: "icon", type: "button", "aria-label": "إغلاق", title: "إغلاق", html: ICON_CLOSE, onclick: close })),
      el("div", { class: "body" }, body),
      foot ? el("footer", {}, foot) : null
    );
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    });
    root.append(panel);
    return panel;
  }

  function noteBox(note) {
    if (!note || !NOTES[note]) return null;
    return el(
      "p",
      { class: "note", role: "status" },
      NOTES[note],
      note === "no-key" ? el("button", { type: "button", onclick: () => send({ type: "mango-open-settings", hash: "dictation" }) }, "إضافة المفتاح") : null
    );
  }

  function renderLoading(mode) {
    frame(
      mode === "capture" ? "الالتقاط السحري" : "الملء السحري",
      el("div", { "aria-busy": "true" }, el("span", { class: "sr" }, "جارٍ قراءة الحقول"), el("div", { class: "skeleton" }), el("div", { class: "skeleton" }), el("div", { class: "skeleton" }))
    );
  }

  function renderError(mode, message) {
    frame(mode === "capture" ? "الالتقاط السحري" : "الملء السحري", el("p", { class: "error", role: "alert" }, message), el("button", { type: "button", onclick: close }, "إغلاق"));
  }

  function renderCapture(v) {
    if (!v.items.length) {
      frame("الالتقاط السحري", [noteBox(v.note), el("p", { class: "state" }, "لا حقول معبّأة في هذه الصفحة.")], el("button", { type: "button", onclick: close }, "إغلاق"));
      return;
    }
    const rows = v.items.map((it, i) => {
      const check = el("input", { type: "checkbox", "aria-label": "تضمين", checked: !it.off });
      const kind = el(
        "select",
        { "aria-label": "النوع" },
        v.kinds.map(([id, name]) => el("option", { value: id, selected: id === it.kind }, name))
      );
      const value = el("input", { type: "text", value: it.value, "aria-label": "القيمة", dir: "auto", spellcheck: "false" });
      const li = el("li", { class: it.off ? "off" : null }, check, kind, value);
      check.addEventListener("change", () => {
        li.classList.toggle("off", !check.checked);
        update();
      });
      return { li, check, kind, value, label: it.label, i };
    });
    const save = el("button", { class: "primary", type: "button" });
    const count = () => rows.filter((r) => r.check.checked && r.value.value.trim()).length;
    const update = () => {
      const n = count();
      save.textContent = n ? `حفظ ${n}` : "حفظ";
      save.disabled = !n;
    };
    save.addEventListener("click", async () => {
      save.disabled = true;
      const items = rows
        .filter((r) => r.check.checked && r.value.value.trim())
        .map((r) => ({ kind: r.kind.value, value: r.value.value.trim(), label: r.kind.value === "other" ? r.label : undefined }));
      const res = await send({ type: "mango-save", items });
      if (res?.ok) {
        frame(
          "الالتقاط السحري",
          el("p", { class: "state", role: "status" }, res.saved ? el("strong", {}, `حُفظ ${res.saved}`) : "كل البيانات محفوظة من قبل."),
          [el("button", { type: "button", onclick: close }, "إغلاق"), el("button", { type: "button", onclick: () => send({ type: "mango-open-settings" }) }, "الملف الشخصي")]
        );
      } else {
        save.disabled = false;
      }
    });
    rows.forEach((r) => r.value.addEventListener("input", update));
    update();
    frame("الالتقاط السحري", [noteBox(v.note), el("ul", {}, rows.map((r) => r.li))], [save, el("button", { type: "button", onclick: close }, "إلغاء")]);
    rows[0].kind.focus({ preventScroll: true });
  }

  function renderFilled(v) {
    const parts = [noteBox(v.note)];
    parts.push(
      el(
        "p",
        { class: "state", role: "status" },
        v.filled ? el("strong", {}, `مُلئ ${v.filled} ${v.filled === 1 ? "حقل" : v.filled === 2 ? "حقلان" : v.filled <= 10 ? "حقول" : "حقلًا"}`) : "لم يُملأ أي حقل."
      )
    );
    if (v.generate?.length) {
      parts.push(
        el("h3", {}, "حقول تحتاج نصًا"),
        v.generate.map((g) => {
          const ideaId = "idea-" + g.key.replace(/[^a-z0-9]/gi, "");
          const idea = el("input", { type: "text", id: ideaId, "aria-label": `فكرة النص: ${g.label}`, dir: "auto" });
          const state = el("span", { class: "gen-state", role: "status" });
          const box = el("div", { class: "gen" }, el("span", { class: "gen-name" }, el("bdi", {}, g.label)));
          const btn = el("button", { type: "button" }, "اكتب");
          btn.addEventListener("click", async () => {
            btn.disabled = true;
            state.textContent = "جارٍ الكتابة";
            const res = await send({ type: "mango-generate", key: g.key, idea: idea.value });
            if (res?.ok) {
              box.classList.add("done");
              state.textContent = "كُتب";
            } else {
              btn.disabled = false;
              state.textContent = res?.error === "no-key" ? "أضف مفتاح Gemini أولًا" : "تعذّرت الكتابة";
            }
          });
          box.append(el("label", { for: ideaId }, "الفكرة"), el("div", { class: "gen-row" }, idea, btn), state);
          return box;
        })
      );
    }
    frame("الملء السحري", parts, el("button", { type: "button", onclick: close }, "إغلاق"));
  }

  function renderEmptyProfile() {
    frame(
      "الملء السحري",
      el("p", { class: "state" }, "الملف الشخصي فارغ."),
      [
        el("button", { class: "primary", type: "button", onclick: () => send({ type: "mango-capture-now" }) }, "التقاط من هذه الصفحة"),
        el("button", { type: "button", onclick: () => send({ type: "mango-open-settings" }) }, "إضافة يدويًا"),
      ]
    );
  }

  chrome.runtime.onMessage.addListener((m) => {
    if (m?.type !== "mango-panel") return;
    const v = m.view || {};
    switch (v.screen) {
      case "loading":
        renderLoading(v.mode);
        break;
      case "error":
        renderError(v.mode, v.message);
        break;
      case "capture":
        renderCapture(v);
        break;
      case "filled":
        renderFilled(v);
        break;
      case "empty-profile":
        renderEmptyProfile();
        break;
    }
  });
})();
