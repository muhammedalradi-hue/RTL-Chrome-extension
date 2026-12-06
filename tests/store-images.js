// صور المتجر من الواجهة الحقيقية: 1280×800 للقطات و440×280 للصورة الترويجية.
// node tests/shots.js && node tests/store-images.js
const { chromium } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const SHOTS = path.join(ROOT, ".shots");
const OUT = path.join(ROOT, "store", "images");
fs.mkdirSync(OUT, { recursive: true });
const b64 = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");

const FRAME = (title, body) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
  body { margin: 0; width: 1280px; height: 800px; overflow: hidden; background: #f6f7f8; color: #1f2937;
         font: 16px/1.5 system-ui, "Segoe UI", Tahoma, sans-serif; display: flex; flex-direction: column; align-items: center; }
  h1 { font-size: 34px; font-weight: 700; margin: 36px 0 28px; text-wrap: balance; }
  .shot { width: 1056px; height: 660px; border-radius: 12px; border: 1px solid #e5e7eb; overflow: hidden; background: #fff; }
  .shot img { width: 100%; height: 100%; object-fit: cover; object-position: top; display: block; }
  .pair { display: flex; gap: 32px; }
  .pair figure { margin: 0; text-align: center; }
  .pair .shot { width: 560px; height: 600px; }
  .pair figcaption { margin-top: 10px; color: #6b7280; font-size: 18px; }
</style></head><body><h1>${title}</h1>${body}</body></html>`;

(async () => {
  // قبل الإصلاح وبعده على صفحة تعرض العربي من اليسار.
  const server = await new Promise((r) => {
    const s = http.createServer((req, res) => {
      const f = path.join(__dirname, "pages", decodeURIComponent(req.url.split("?")[0]));
      if (!fs.existsSync(f)) return res.writeHead(404).end();
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(fs.readFileSync(f));
    }).listen(0, "127.0.0.1", () => r(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mango-store-"));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|html|css|json)$/.test(f) && !/^(package|playwright)/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.cpSync(path.join(ROOT, "icons"), path.join(dir, "icons"), { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  m.host_permissions = ["http://127.0.0.1/*"];
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m));
  const ctx = await chromium.launchPersistentContext("", { channel: "chromium", args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`] });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));

  const page = await ctx.newPage();
  await page.setViewportSize({ width: 560, height: 600 });
  await page.goto(base + "/article.html");
  await page.screenshot({ path: path.join(SHOTS, "rtl-before.png") });
  await sw.evaluate(async (u) => {
    const t = (await chrome.tabs.query({})).find((x) => x.url === u);
    await applyToTab(t.id, true);
  }, base + "/article.html");
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, "rtl-after.png") });
  await page.close();

  const frames = [
    ["screenshot-1-fill", "املأ النموذج من ملفك بنقرة", `<div class="shot"><img src="${b64(path.join(SHOTS, "fill-desktop-light.png"))}"></div>`],
    ["screenshot-2-capture", "راجع بياناتك قبل حفظها", `<div class="shot"><img src="${b64(path.join(SHOTS, "capture-desktop-light.png"))}"></div>`],
    [
      "screenshot-3-rtl",
      "النص العربي في مكانه الصحيح",
      `<div class="pair"><figure><div class="shot"><img src="${b64(path.join(SHOTS, "rtl-before.png"))}"></div><figcaption>قبل</figcaption></figure>
       <figure><div class="shot"><img src="${b64(path.join(SHOTS, "rtl-after.png"))}"></div><figcaption>بعد</figcaption></figure></div>`,
    ],
    ["screenshot-4-dictation", "اكتب بصوتك في أي حقل", `<div class="shot"><img src="${b64(path.join(SHOTS, "dictation-recording.png"))}"></div>`],
    ["screenshot-5-settings", "ملفك على كل أجهزتك", `<div class="shot"><img src="${b64(path.join(SHOTS, "settings-profile-desktop-light.png"))}"></div>`],
  ];
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 1280, height: 800 });
  for (const [name, title, body] of frames) {
    await p.setContent(FRAME(title, body));
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, name + ".png") });
  }

  await p.setViewportSize({ width: 440, height: 280 });
  await p.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
    body { margin: 0; width: 440px; height: 280px; background: #16835b; color: #fff; overflow: hidden;
           font: 16px/1.5 system-ui, "Segoe UI", Tahoma, sans-serif; display: flex; align-items: center; gap: 24px; padding-inline: 36px; box-sizing: border-box; }
    img { width: 104px; height: 104px; flex: none; }
    h1 { margin: 0; font-size: 34px; font-weight: 700; direction: ltr; text-align: end; }
    p { margin: 6px 0 0; font-size: 18px; }
  </style></head><body><img src="${b64(path.join(ROOT, "icons", "on-128.png"))}"><div><h1>Mango Tools</h1><p>أدوات Chrome للعربية</p></div></body></html>`);
  await p.screenshot({ path: path.join(OUT, "promo-small-440x280.png") });

  await ctx.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(fs.readdirSync(OUT).join("\n"));
})();
