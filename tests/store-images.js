// صور المتجر بالعربية والإنجليزية من الواجهة الحقيقية:
// خمس لقطات 1280×800، والصورة الترويجية 440×280، والشريط 1400×560.
// node tests/shots.js && node tests/store-images.js
const { chromium } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const SHOTS = path.join(ROOT, ".shots");
const OUT = path.join(ROOT, "store", "images");
const b64 = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");

// أربعة ألوان فقط، مسطّحة: برتقالي المانجو، والأخضر، والحبر، والأصفر.
const C = { mango: "#FF9F1C", leaf: "#0B7A50", ink: "#13213C", sun: "#FFD447", white: "#FFFFFF" };

const TEXT = {
  ar: {
    panel: ["أدواتك العربية في لوحة واحدة", "تصحيح الاتجاه والملء السحري وحفظ PDF، بضغطة على أيقونة الإضافة."],
    rtl: ["النص العربي في مكانه الصحيح", "صفحات تعرض العربي من اليسار تصير مقروءة بضغطة، دون تحديث الصفحة."],
    before: "قبل",
    after: "بعد",
    fill: ["املأ النموذج من ملفك", "الاسم والإيميل والجوال والجواز تُكتب في الحقول، ولا يُضغط «إرسال» أبدًا."],
    capture: ["اكتبها مرة واحفظها", "الالتقاط السحري يقرأ النموذج، فتراجع البيانات ثم تحفظها في ملفك."],
    privacy: ["بياناتك في متصفحك", "ملفك في مزامنة Chrome على أجهزتك، ولا يصل إلى Gemini إلا وصف الحقول، بلا قيم."],
    tagline: "أدوات Chrome للعربية",
  },
  en: {
    panel: ["Your Arabic tools in one panel", "Fix text direction, fill forms and save pages as PDF from the toolbar icon."],
    rtl: ["Arabic text, right to left again", "Pages that show Arabic left-to-right read correctly in one click, with no reload."],
    before: "Before",
    after: "After",
    fill: ["Fill forms from your profile", "Name, email, phone and passport go into the right fields. Submit is never pressed."],
    capture: ["Type it once, keep it", "Magic capture reads a form you filled in. Review it, then save it to your profile."],
    privacy: ["Your data stays in your browser", "Your profile syncs through Chrome. Gemini only sees field labels, never values."],
    tagline: "Arabic tools for Chrome",
  },
};

const FONT = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@500;700;900&display=block" rel="stylesheet">`;

const BASE_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; position: relative; overflow: hidden; font-family: Cairo, "Segoe UI", Tahoma, sans-serif; }
  h1 { margin: 0; font-weight: 900; line-height: 1.12; text-wrap: balance; letter-spacing: 0; }
  p { margin: 0; font-weight: 500; line-height: 1.6; text-wrap: pretty; }
  .frame { position: relative; width: 100vw; height: 100vh; overflow: clip; }
  .shape { position: absolute; }
  .card { position: absolute; border: 4px solid ${C.ink}; border-radius: 20px; overflow: hidden; background: #fff; }
  .card img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top center; }
  .slab { position: absolute; border-radius: 20px; background: ${C.ink}; }
`;

// ورقة المانجو: شكل مسطّح بعِرق واحد.
const LEAF = (fill, vein) => `<svg viewBox="0 0 220 120" aria-hidden="true"><path d="M6 104C40 26 128 4 214 8c-22 70-96 118-208 96z" fill="${fill}"/><path d="M20 98C80 70 140 40 200 16" fill="none" stroke="${vein}" stroke-width="5" stroke-linecap="round"/></svg>`;

// لقطة: نص على جهة البداية، وصورة كبيرة تخرج من حافة النهاية ومن تحتها كتلة حبر مزاحة.
function slide(lang, { bg, fg, sub, title, body, shapes, visual }) {
  const dir = lang === "ar" ? "rtl" : "ltr";
  return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8">${FONT}<style>${BASE_CSS}
    body { width: 1280px; height: 800px; background: ${bg}; color: ${fg}; }
    .copy { position: absolute; inset-inline-start: 84px; top: 0; bottom: 0; width: 420px; display: flex; flex-direction: column; justify-content: center; gap: 24px; z-index: 2; }
    h1 { font-size: ${lang === "ar" ? 60 : 56}px; }
    p { font-size: 24px; color: ${sub}; }
  </style></head><body><div class="frame">${shapes}<div class="copy"><h1>${title}</h1><p>${body}</p></div>${visual}</div></body></html>`;
}

// صورة كبيرة على جهة النهاية بنسبة اللقطة نفسها، فلا يُقص منها شيء.
const bigShot = (img, { top = 181, width = 700, height = 438, slab = C.ink } = {}) => `
  <div class="slab" style="inset-inline-end:26px; top:${top + 22}px; width:${width}px; height:${height}px; background:${slab}; "></div>
  <div class="card" style="inset-inline-end:48px; top:${top}px; width:${width}px; height:${height}px"><img src="${img}" alt=""></div>`;

(async () => {
  const server = await new Promise((r) => {
    const s = http
      .createServer((req, res) => {
        const f = path.join(__dirname, "pages", decodeURIComponent(req.url.split("?")[0]));
        if (!fs.existsSync(f)) return res.writeHead(404).end();
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(fs.readFileSync(f));
      })
      .listen(0, "127.0.0.1", () => r(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mango-store-"));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|html|css|json)$/.test(f) && !/^(package|playwright)/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.cpSync(path.join(ROOT, "icons"), path.join(dir, "icons"), { recursive: true });
  fs.cpSync(path.join(ROOT, "_locales"), path.join(dir, "_locales"), { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  m.host_permissions = ["http://127.0.0.1/*"];
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m));
  // بدقة مضاعفة لتبقى اللقطات حادة؛ الصور النهائية تُحفظ بمقاسها الحقيقي.
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  const id = sw.url().split("/")[2];

  // قبل الإصلاح وبعده على صفحة تعرض العربي من اليسار.
  const article = await ctx.newPage();
  await article.setViewportSize({ width: 400, height: 606 });
  await article.goto(base + "/article.html");
  const before = await article.screenshot();
  const tab = await sw.evaluate(async (u) => {
    const t = (await chrome.tabs.query({})).find((x) => x.url === u);
    return { id: t.id, url: t.url };
  }, base + "/article.html");
  await sw.evaluate((t) => applyToTab(t, true), tab.id);
  await article.waitForTimeout(300);
  const after = await article.screenshot();

  // لوحة الأيقونة والتصحيح مفعّل دائمًا على الموقع.
  await sw.evaluate(() => MangoStore.setSites(["http://127.0.0.1/*"]));
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 320, height: 600 });
  await pop.addInitScript((t) => {
    chrome.tabs.query = async () => [t];
  }, tab);
  await pop.goto(`chrome-extension://${id}/popup.html`);
  await pop.waitForTimeout(400);
  const panel = await pop.locator("body").screenshot();
  await sw.evaluate(() => MangoStore.setSites([]));
  const png = (buf) => "data:image/png;base64," + buf.toString("base64");

  const imgs = {
    before: png(before),
    after: png(after),
    panel: png(panel),
    fill: b64(path.join(SHOTS, "fill-desktop-light.png")),
    capture: b64(path.join(SHOTS, "capture-desktop-light.png")),
    profile: b64(path.join(SHOTS, "settings-profile-desktop-light.png")),
    logo: b64(path.join(ROOT, "icons", "on-128.png")),
  };

  const p = await ctx.newPage();
  const shoot = async (html, w, h, file) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(html, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: file, scale: "css" });
  };

  for (const lang of ["ar", "en"]) {
    const T = TEXT[lang];
    const out = path.join(OUT, lang);
    fs.mkdirSync(out, { recursive: true });
    const flip = lang === "ar" ? -1 : 1;

    const slides = {
      // 1) اللوحة: شمس صفراء كبيرة خلفها.
      "screenshot-1-panel": slide(lang, {
        bg: C.mango, fg: C.ink, sub: C.ink, title: T.panel[0], body: T.panel[1],
        shapes: `<div class="shape" style="inset-inline-end:110px; top:90px; width:620px; height:620px; border-radius:50%; background:${C.sun}"></div>
                 <div class="shape" style="inset-inline-end:40px; bottom:-40px; width:260px; transform:scaleX(${flip}) rotate(-12deg)">${LEAF(C.leaf, C.sun)}</div>`,
        visual: `<div class="slab" style="inset-inline-end:226px; top:132px; width:404px; height:576px"></div>
                 <div class="card" style="inset-inline-end:246px; top:112px; width:404px; height:576px; background:#fff"><img src="${imgs.panel}" alt="" style="object-fit:contain; object-position:top center"></div>`,
      }),
      // 2) قبل وبعد على أرض الحبر.
      "screenshot-2-rtl": slide(lang, {
        bg: C.ink, fg: C.white, sub: "#D6DEEB", title: T.rtl[0], body: T.rtl[1],
        shapes: `<div class="shape" style="inset-inline-end:-120px; top:-140px; width:440px; height:440px; border-radius:50%; background:${C.mango}"></div>`,
        visual: `<style>.pair{position:absolute; inset-inline-end:64px; top:120px; display:flex; gap:28px} .pair figure{margin:0; position:relative; width:330px} .pair .card{position:relative; width:330px; height:500px; border-color:${C.white}} .pair figcaption{margin-top:14px; font-weight:700; font-size:26px; color:${C.white}} .pair figure.on figcaption{color:${C.sun}} .pair figure.on .card{border-color:${C.sun}}</style>
                 <div class="pair"><figure><div class="card"><img src="${imgs.before}" alt=""></div><figcaption>${T.before}</figcaption></figure>
                 <figure class="on"><div class="card"><img src="${imgs.after}" alt=""></div><figcaption>${T.after}</figcaption></figure></div>`,
      }),
      // 3) الملء على الأخضر، وورقة صفراء.
      "screenshot-3-fill": slide(lang, {
        bg: C.leaf, fg: C.white, sub: "#E3F4EC", title: T.fill[0], body: T.fill[1],
        shapes: `<div class="shape" style="inset-inline-start:40px; bottom:-30px; width:300px; transform:scaleX(${-flip}) rotate(8deg)">${LEAF(C.sun, C.leaf)}</div>`,
        visual: bigShot(imgs.fill),
      }),
      // 4) الالتقاط على الأصفر، ودائرة برتقالية.
      "screenshot-4-capture": slide(lang, {
        bg: C.sun, fg: C.ink, sub: C.ink, title: T.capture[0], body: T.capture[1],
        shapes: `<div class="shape" style="inset-inline-end:-80px; bottom:-200px; width:560px; height:560px; border-radius:50%; background:${C.mango}"></div>`,
        visual: bigShot(imgs.capture),
      }),
      // 5) الخصوصية: أرض بيضاء وكتلة خضراء.
      "screenshot-5-privacy": slide(lang, {
        bg: C.white, fg: C.ink, sub: "#3A4660", title: T.privacy[0], body: T.privacy[1],
        shapes: `<div class="shape" style="inset-inline-end:0; top:0; bottom:0; width:520px; background:${C.leaf}"></div>
                 <div class="shape" style="inset-inline-end:380px; top:60px; width:120px; height:120px; border-radius:50%; background:${C.mango}"></div>`,
        visual: bigShot(imgs.profile, { slab: C.mango }),
      }),
    };
    for (const [name, html] of Object.entries(slides)) await shoot(html, 1280, 800, path.join(out, name + ".png"));

    const dirAttr = lang === "ar" ? "rtl" : "ltr";
    // الصورة الترويجية الصغيرة 440×280.
    await shoot(
      `<!doctype html><html lang="${lang}" dir="${dirAttr}"><head><meta charset="utf-8">${FONT}<style>${BASE_CSS}
        body { width:440px; height:280px; background:${C.mango}; color:${C.ink}; }
        .sun { position:absolute; inset-inline-end:-70px; top:-70px; width:260px; height:260px; border-radius:50%; background:${C.sun}; }
        .leaf { position:absolute; inset-inline-end:16px; bottom:-14px; width:150px; transform:scaleX(${lang === "ar" ? -1 : 1}) rotate(-10deg); }
        .in { position:absolute; inset-inline-start:36px; top:0; bottom:0; display:flex; flex-direction:column; justify-content:center; gap:6px; }
        img { width:76px; height:76px; margin-bottom:8px; }
        h1 { font-size:42px; direction:ltr; text-align:start; }
        [dir=rtl] h1 { text-align:end; }
        p { font-size:22px; font-weight:700; }
      </style></head><body><div class="frame"><div class="sun"></div><div class="leaf">${LEAF(C.leaf, C.sun)}</div>
      <div class="in"><img src="${imgs.logo}" alt=""><h1>Mango Tools</h1><p>${T.tagline}</p></div></div></body></html>`,
      440, 280, path.join(out, "promo-small-440x280.png")
    );

    // الشريط الكبير 1400×560.
    await shoot(
      `<!doctype html><html lang="${lang}" dir="${dirAttr}"><head><meta charset="utf-8">${FONT}<style>${BASE_CSS}
        body { width:1400px; height:560px; background:${C.ink}; color:${C.white}; }
        .sun { position:absolute; inset-inline-end:180px; top:-120px; width:560px; height:560px; border-radius:50%; background:${C.mango}; }
        .leaf { position:absolute; inset-inline-end:40px; bottom:-30px; width:280px; transform:scaleX(${lang === "ar" ? -1 : 1}) rotate(-10deg); }
        .in { position:absolute; inset-inline-start:96px; top:0; bottom:0; width:520px; display:flex; flex-direction:column; justify-content:center; gap:16px; }
        .brand { display:flex; align-items:center; gap:16px; }
        .brand img { width:72px; height:72px; }
        .brand b { font-size:44px; font-weight:900; direction:ltr; }
        h1 { font-size:52px; }
        p { font-size:24px; color:#D6DEEB; }
      </style></head><body><div class="frame"><div class="sun"></div><div class="leaf">${LEAF(C.leaf, C.sun)}</div>
      <div class="in"><div class="brand"><img src="${imgs.logo}" alt=""><b>Mango Tools</b></div><h1>${T.panel[0]}</h1><p>${T.panel[1]}</p></div>
      <div class="slab" style="inset-inline-end:306px; top:96px; width:300px; height:430px"></div>
      <div class="card" style="inset-inline-end:322px; top:80px; width:300px; height:430px; border-color:${C.white}"><img src="${imgs.panel}" alt="" style="object-fit:contain"></div>
      </div></body></html>`,
      1400, 560, path.join(out, "marquee-1400x560.png")
    );
  }

  await ctx.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  for (const lang of ["ar", "en"]) console.log(lang, fs.readdirSync(path.join(OUT, lang)).join(" "));
})();
