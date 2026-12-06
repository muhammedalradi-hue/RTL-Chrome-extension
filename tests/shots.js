// لقطات من الواجهة الحقيقية: للمراجعة على كل العروض، ولصور المتجر.
// node tests/shots.js <مجلد الإخراج>
const { chromium } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.resolve(process.argv[2] || path.join(ROOT, ".shots"));
fs.mkdirSync(OUT, { recursive: true });

const PROFILE = [
  ["fullName", "ليلى عبدالله الحربي"],
  ["email", "layla@example.com"],
  ["phone", "+966 55 012 3456"],
  ["birthDate", "1994-03-18"],
  ["nationality", "سعودية"],
  ["passportNumber", "A0000000"],
  ["city", "جدة"],
  ["country", "السعودية"],
];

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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mango-shots-"));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|html|css|json)$/.test(f) && !/^(package|playwright)/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.cpSync(path.join(ROOT, "icons"), path.join(dir, "icons"), { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  m.host_permissions = ["http://127.0.0.1/*"];
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m));

  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium",
    locale: "ar",
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
  const id = sw.url().split("/")[2];
  await sw.evaluate(async ({ profile }) => {
    await chrome.storage.sync.clear();
    for (const [i, [kind, value]] of profile.entries()) await MangoStore.saveProfileEntry({ kind, value, order: i });
    await MangoStore.setSites(["https://news.example.com/*", "https://wiki.example.org/*"]);
    // بلا Gemini في اللقطات: كل حقول الصفحة التجريبية تُصنَّف محليًا.
    askGeminiJson = async () => [];
  }, { profile: PROFILE });

  const shoot = async (name, url, size, scheme, fn) => {
    const page = await ctx.newPage();
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto(url);
    if (fn) await fn(page);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    return page;
  };
  const tabOf = (url) => sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u), url);

  for (const [w, h, tag] of [[1280, 800, "desktop"], [900, 1000, "tablet"], [390, 844, "phone"], [320, 640, "phone320"]]) {
    for (const [scheme, view] of [["light", ""], ["dark", ""], ["light", "profile-"], ["dark", "profile-"], ["light", "sites-"]]) {
      const hash = view ? "#" + view.slice(0, -1) : "";
      const p = await shoot(`settings-${view}${tag}-${scheme}`, `chrome-extension://${id}/options.html${hash}`, { width: w, height: h }, scheme);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (overflow) console.log("OVERFLOW", tag, scheme, await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map((e) => e.tagName + "." + e.className).join(" ")));
      await p.close();
    }
  }
  // لوحة الأيقونة: على صفحة مقال، وعلى صفحة لا تعمل فيها الأدوات.
  {
    const art = await ctx.newPage();
    await art.goto(`${base}/article.html`);
    const t = await tabOf(`${base}/article.html`);
    for (const [label, target] of [["", { id: t.id, url: t.url }], ["blocked-", { id: t.id, url: "chrome://newtab/" }]]) {
      for (const scheme of ["light", "dark"]) {
        const p = await ctx.newPage();
        await p.setViewportSize({ width: 320, height: 520 });
        await p.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
        await p.addInitScript((tt) => {
          chrome.tabs.query = async () => [tt];
        }, target);
        await p.goto(`chrome-extension://${id}/popup.html`);
        if (!label && scheme === "light") await p.getByRole("switch", { name: "تصحيح اتجاه النص العربي" }).click();
        await p.waitForTimeout(300);
        await p.screenshot({ path: path.join(OUT, `popup-${label}${scheme}.png`), fullPage: true });
        await p.close();
      }
    }
    await art.close();
  }

  // تحرير وتأكيد حذف
  {
    const p = await shoot("settings-edit-light", `chrome-extension://${id}/options.html#profile`, { width: 1280, height: 800 }, "light", async (pg) => {
      await pg.getByRole("button", { name: "تعديل الإيميل" }).click();
      await pg.getByRole("button", { name: "حذف الجوال" }).click();
    });
    await p.close();
  }

  // الملء
  for (const [w, h, tag] of [[1280, 800, "desktop"], [390, 844, "phone"]]) {
    for (const scheme of ["light", "dark"]) {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(base + "/demo.html");
      await sw.evaluate(async (t) => magicFill(t), await tabOf(base + "/demo.html"));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(OUT, `fill-${tag}-${scheme}.png`) });
      await page.close();
    }
  }

  // الالتقاط
  for (const scheme of ["light", "dark"]) {
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto(base + "/demo.html");
    await page.fill("#n", "خالد سعيد القحطاني");
    await page.fill("#e", "khalid@example.com");
    await page.fill("#p", "0551234567");
    await page.fill("#c", "الدمام");
    await page.fill("#d", "1990-07-02");
    await sw.evaluate(async (t) => magicCapture(t), await tabOf(base + "/demo.html"));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `capture-desktop-${scheme}.png`) });
    await page.close();
  }

  // شريط الإملاء
  for (const [state, name] of [["recording", "dictation-recording"], ["busy", "dictation-busy"]]) {
    const page = await ctx.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(base + "/demo.html");
    await page.fill("#b", "أقرأ كثيرًا في التاريخ والسير، وأبحث عن مجموعة أناقش معها");
    await page.focus("#b");
    const tab = await tabOf(base + "/demo.html");
    await sw.evaluate(async ({ t, state }) => {
      await chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["dictate.js"] });
      const send = (m) => chrome.tabs.sendMessage(t.id, { type: "crtl-dict", ...m }, { frameId: 0 });
      await send({ op: "begin", ui: true, target: true });
      await send({ op: "level", elapsed: 7000, level: 0.6 });
      if (state === "busy") await send({ op: "busy" });
    }, { t: tab, state });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, name + ".png") });
    await page.close();
  }

  await ctx.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(OUT);
})();
