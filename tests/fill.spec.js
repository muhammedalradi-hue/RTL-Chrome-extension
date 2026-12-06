// يحمّل الإضافة في Chromium ويجرّب التخزين المتزامن والالتقاط والملء
// على صفحات نماذج تجريبية: HTML عادي (مع iframe وقائمة مخصصة) وReact.
// Gemini مستبدل بدالة محلية تسجّل ما يُرسل إليها، للتأكد أن القيم لا تخرج.

const { test, expect, chromium } = require("@playwright/test");
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
let server, base, context, sw, extDir;

function serve() {
  return new Promise((resolve) => {
    server = http
      .createServer((req, res) => {
        const url = decodeURIComponent(req.url.split("?")[0]);
        const file = url.startsWith("/node_modules/") ? path.join(ROOT, url) : path.join(__dirname, "pages", url);
        if (!file.startsWith(ROOT) || !fs.existsSync(file)) return res.writeHead(404).end();
        const type = file.endsWith(".js") ? "text/javascript" : "text/html; charset=utf-8";
        res.writeHead(200, { "content-type": type }).end(fs.readFileSync(file));
      })
      .listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
}

// نسخة من الإضافة بإذن ثابت لموقع الاختبار: في الاستعمال الحقيقي يأتي
// الإذن من activeTab عند ضغط المستخدم، ولا يمكن محاكاة ذلك هنا.
function copyExtension() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mango-ext-"));
  for (const f of fs.readdirSync(ROOT)) {
    if (/\.(js|html|css|json)$/.test(f) && !/^(package|playwright)/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  fs.cpSync(path.join(ROOT, "icons"), path.join(dir, "icons"), { recursive: true });
  fs.cpSync(path.join(ROOT, "_locales"), path.join(dir, "_locales"), { recursive: true });
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  m.host_permissions = ["http://127.0.0.1/*"];
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m));
  return dir;
}

test.beforeAll(async () => {
  base = await serve();
  extDir = copyExtension();
  context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    args: [`--disable-extensions-except=${extDir}`, `--load-extension=${extDir}`],
  });
  sw = context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker"));
  await sw.evaluate(() => new Promise((r) => setTimeout(r, 300)));
});

test.afterAll(async () => {
  await context?.close();
  server?.close();
  fs.rmSync(extDir, { recursive: true, force: true });
});

const PROFILE = [
  { kind: "fullName", value: "محمد أحمد الراضي" },
  { kind: "givenName", value: "Mohammed" },
  { kind: "familyName", value: "Alradi" },
  { kind: "email", value: "test.user@example.com" },
  { kind: "phone", value: "+966500000001" },
  { kind: "country", value: "السعودية" },
  { kind: "nationality", value: "سعودي" },
  { kind: "gender", value: "ذكر" },
  { kind: "birthDate", value: "12/05/1990" },
  { kind: "passportNumber", value: "X1234567" },
  { kind: "region", value: "الرياض" },
  { kind: "city", value: "جدة" },
];

async function resetStores() {
  await sw.evaluate(async () => {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
    await chrome.storage.local.set({ syncMigrated: 1 });
    MangoStore.resetMigrationForTests();
  });
}

async function stubGemini() {
  await sw.evaluate(() => {
    globalThis.__sent = [];
    // يطابق الحقول الغامضة حسب كلمات في وصفها، ويسجّل نص الطلب كاملًا.
    askGeminiJson = async (prompt) => {
      __sent.push(prompt);
      const fields = JSON.parse(prompt.slice(prompt.lastIndexOf("الحقول: ") + 8));
      return fields.map((f) => ({ key: f.key, kind: /الوثيقة/.test(f.label) ? "passportNumber" : "skip" }));
    };
  });
}

async function tabFor(url) {
  return sw.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u), url);
}

test("ينقل البيانات القديمة من local إلى sync مرة واحدة ويُبقي المفتاح محليًا", async () => {
  await sw.evaluate(async () => {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
    await chrome.storage.local.set({ alwaysOnSites: ["https://a.example/*"], "pf.x1": { id: "x1", kind: "email", value: "a@example.com" }, dictKey: "k-123" });
    MangoStore.resetMigrationForTests();
  });
  const after = await sw.evaluate(async () => {
    await MangoStore.migrateToSync();
    return { sync: await chrome.storage.sync.get(null), local: await chrome.storage.local.get(null) };
  });
  expect(after.sync).toEqual({ alwaysOnSites: ["https://a.example/*"], "pf.x1": { id: "x1", kind: "email", value: "a@example.com" } });
  expect(after.local).toEqual({ dictKey: "k-123", syncMigrated: 1 });
  expect(await sw.evaluate(() => MangoStore.getGeminiKey())).toBe("k-123");

  // المرة الثانية لا تفعل شيئًا: قيمة جديدة في local لا تُنقل.
  const again = await sw.evaluate(async () => {
    await chrome.storage.local.set({ alwaysOnSites: ["https://b.example/*"] });
    MangoStore.resetMigrationForTests();
    await MangoStore.migrateToSync();
    return (await chrome.storage.sync.get("alwaysOnSites")).alwaysOnSites;
  });
  expect(again).toEqual(["https://a.example/*"]);
});

test("الملء السحري على نموذج HTML: كل الأنواع، ولا قيمة تخرج، ولا إرسال", async () => {
  await resetStores();
  await sw.evaluate(async (p) => {
    for (const e of p) await MangoStore.saveProfileEntry(e);
  }, PROFILE);
  await stubGemini();

  const page = await context.newPage();
  await page.goto(base + "/plain.html");
  const tab = await tabFor(base + "/plain.html");
  await sw.evaluate((t) => magicFill(t), tab);

  await expect(page.locator("#name")).toHaveValue("محمد أحمد الراضي");
  await expect(page.locator("#email")).toHaveValue("test.user@example.com");
  await expect(page.locator("#phone")).toHaveValue("+966500000001");
  await expect(page.locator("#country")).toHaveValue("SA");
  await expect(page.locator('input[name="g"][value="m"]')).toBeChecked();
  await expect(page.locator("#dob")).toHaveValue("1990-05-12");
  await expect(page.locator("#doc")).toHaveValue("X1234567");
  await expect(page.locator("#combo")).toHaveText("الرياض");
  await expect(page.frameLocator("#fr").locator("#city")).toHaveValue("جدة");
  // لا يُلمس: كلمة المرور، والموافقة على الشروط، والنبذة قبل أن يطلبها المستخدم.
  await expect(page.locator("#pw")).toHaveValue("");
  await expect(page.locator("#terms")).not.toBeChecked();
  await expect(page.locator("#bio")).toHaveValue("");
  expect(await page.evaluate(() => window.submitted || 0)).toBe(0);

  // الحقول المعبّأة ملوّنة مؤقتًا للمراجعة.
  await expect(page.locator("#name")).toHaveAttribute("data-mango-filled", "");

  // ما أُرسل إلى Gemini: وصف الحقول وحده، بلا أي قيمة من الملف.
  const sent = await sw.evaluate(() => __sent);
  expect(sent.length).toBe(1);
  for (const e of PROFILE) expect(sent[0]).not.toContain(e.value);
  expect(sent[0]).toContain("رقم الوثيقة");

  // اللوحة تعرض النتيجة وحقل النبذة الذي ينتظر طلب المستخدم.
  const panel = page.locator("mango-panel");
  await expect(panel.getByRole("status").first()).toContainText("مُلئ");
  await expect(panel.getByText("نبذة عنك")).toBeVisible();

  // النص يُكتب فقط حين يضغط المستخدم «اكتب»، ولا يُرسل معه شيء من الملف.
  await sw.evaluate(() => {
    askGeminiText = async (prompt) => (__sent.push(prompt), "مهندس برمجيات أحب السفر.");
  });
  await panel.getByRole("textbox", { name: /فكرة النص/ }).fill("عن عملي");
  await panel.getByRole("button", { name: "اكتب" }).click();
  await expect(page.locator("#bio")).toHaveValue("مهندس برمجيات أحب السفر.");
  const genPrompt = (await sw.evaluate(() => __sent)).at(-1);
  expect(genPrompt).toContain("عن عملي");
  for (const e of PROFILE) expect(genPrompt).not.toContain(e.value);
  expect(await page.evaluate(() => window.submitted || 0)).toBe(0);
  await page.close();
});

test("الملء السحري على React: الحالة الداخلية تتحدث", async () => {
  await resetStores();
  await sw.evaluate(async (p) => {
    for (const e of p) await MangoStore.saveProfileEntry(e);
  }, PROFILE);
  await stubGemini();

  const page = await context.newPage();
  await page.goto(base + "/react.html");
  await page.locator("#first").waitFor();
  const tab = await tabFor(base + "/react.html");
  await sw.evaluate((t) => magicFill(t), tab);

  await expect(page.locator("#state")).toContainText('"first":"Mohammed"');
  await expect(page.locator("#state")).toContainText('"last":"Alradi"');
  await expect(page.locator("#state")).toContainText('"email":"test.user@example.com"');
  await expect(page.locator("#state")).toContainText('"nat":"sa"');
  expect(await page.evaluate(() => window.submitted || false)).toBe(false);
  await page.close();
});

test("الالتقاط السحري: يقرأ الحقول المعبّأة، يراجعها المستخدم، ثم يحفظها في sync", async () => {
  await resetStores();
  await stubGemini();
  const page = await context.newPage();
  await page.goto(base + "/plain.html");
  await page.fill("#name", "سارة خالد العتيبي");
  await page.fill("#email", "sara@example.com");
  await page.fill("#doc", "P7654321");
  await page.fill("#pw", "secret-pass");
  await page.check('input[name="g"][value="f"]');
  await page.frameLocator("#fr").locator("#city").fill("الدمام");

  const tab = await tabFor(base + "/plain.html");
  await sw.evaluate((t) => magicCapture(t), tab);

  const panel = page.locator("mango-panel");
  const save = panel.getByRole("button", { name: /^حفظ/ });
  await expect(save).toHaveText("حفظ 5");
  // كلمة المرور لا تظهر في القائمة.
  await expect(panel.locator('input[type="text"]')).toHaveCount(5);
  for (const v of await panel.locator('input[type="text"]').evaluateAll((els) => els.map((e) => e.value))) {
    expect(v).not.toBe("secret-pass");
  }

  // ما أُرسل إلى Gemini بلا قيم.
  const sent = await sw.evaluate(() => __sent);
  for (const v of ["سارة", "sara@example.com", "P7654321", "secret-pass", "الدمام"]) for (const s of sent) expect(s).not.toContain(v);

  await save.click();
  await expect(panel.getByText("حُفظ 5")).toBeVisible();
  const profile = await sw.evaluate(() => MangoStore.getProfile());
  const byKind = Object.fromEntries(profile.map((e) => [e.kind, e.value]));
  expect(byKind).toEqual({ fullName: "سارة خالد العتيبي", email: "sara@example.com", gender: "أنثى", passportNumber: "P7654321", city: "الدمام" });
  const raw = await sw.evaluate(() => chrome.storage.local.get(null));
  expect(Object.keys(raw).some((k) => k.startsWith("pf."))).toBe(false);
  await page.close();
});

test("صفحة الإعدادات: إضافة وتعديل وحذف عنصر في الملف الشخصي", async () => {
  await resetStores();
  const id = sw.url().split("/")[2];
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/options.html`);
  // الرئيسية: صف بسهم يفتح الصفحة الفرعية، وزر الرجوع يعيد إليها.
  await expect(page.locator("#profile-state")).toHaveText("فارغ");
  await page.getByRole("link", { name: /الملف الشخصي/ }).click();
  await expect(page.locator("h1")).toHaveText("الملف الشخصي");
  await expect(page.getByText("لا بيانات بعد.")).toBeVisible();

  await page.selectOption("#add-kind", "email");
  await page.fill("#add-value", "a@example.com");
  await page.getByRole("button", { name: "إضافة" }).click();
  await expect(page.locator("#entries li")).toHaveCount(1);
  await expect(page.locator("#entries li")).toContainText("a@example.com");

  await page.getByRole("button", { name: "تعديل الإيميل" }).click();
  await page.locator("#entries input[aria-label='القيمة']").fill("b@example.com");
  await page.locator("#entries").getByRole("button", { name: "حفظ" }).click();
  await expect(page.locator("#entries li")).toContainText("b@example.com");

  await page.getByRole("button", { name: "حذف الإيميل" }).click();
  await expect(page.locator("#entries")).toContainText("حذف «الإيميل»؟");
  await page.locator("#entries").getByRole("button", { name: "حذف", exact: true }).click();
  await expect(page.getByText("لا بيانات بعد.")).toBeVisible();
  expect(await sw.evaluate(() => MangoStore.getProfile())).toEqual([]);
  await page.getByRole("link", { name: "رجوع" }).click();
  await expect(page.locator("h1")).toHaveText("Mango Tools");
  await expect(page.locator("#gemini-key")).toBeVisible();
  await page.close();
});

test("لوحة الأيقونة: الأدوات ظاهرة مباشرة، والتصحيح والتشغيل الدائم يعملان", async () => {
  await resetStores();
  const article = await context.newPage();
  await article.goto(`${base}/article.html`);
  const target = await sw.evaluate(async (url) => {
    const [t] = await chrome.tabs.query({ url });
    return { id: t.id, url: t.url };
  }, `${base}/article.html`);

  const id = sw.url().split("/")[2];
  // اللوحة الحقيقية تسأل عن التبويب النشط؛ هنا نوجّهها إلى صفحة المقال.
  const openPopup = async () => {
    const p = await context.newPage();
    await p.addInitScript((t) => {
      chrome.tabs.query = async () => [t];
    }, target);
    await p.goto(`chrome-extension://${id}/popup.html`);
    return p;
  };
  let popup = await openPopup();

  for (const name of ["الملء السحري", "الالتقاط السحري", "تصحيح اتجاه النص العربي", "تشغيل دائمًا على هذا الموقع", "حفظ الصفحة PDF", "الإعدادات"]) {
    await expect(popup.getByRole(name.startsWith("تشغيل") ? "switch" : "button", { name })).toBeEnabled();
  }
  await expect(popup.locator("#blocked")).toBeHidden();
  await expect(popup.getByText("إملاء")).toHaveCount(0);

  // الضغط على الاسم يصحّح هذه الصفحة مرة واحدة، دون تثبيت الموقع.
  await popup.getByRole("button", { name: "تصحيح اتجاه النص العربي" }).click();
  await expect.poll(() => sw.evaluate((tabId) => getTabState(tabId), target.id)).toBe(true);
  expect(await sw.evaluate(() => MangoStore.getSites())).toEqual([]);

  // اللوحة تُغلق بعد التصحيح؛ نفتحها مرة ثانية للمفتاح.
  popup = await openPopup();
  await popup.getByRole("switch", { name: "تشغيل دائمًا على هذا الموقع" }).click();
  await expect(popup.getByRole("switch", { name: "تشغيل دائمًا على هذا الموقع" })).toHaveAttribute("aria-checked", "true");
  expect(await sw.evaluate(() => MangoStore.getSites())).toEqual(["http://127.0.0.1/*"]);

  await popup.getByRole("switch", { name: "تشغيل دائمًا على هذا الموقع" }).click();
  await expect(popup.getByRole("switch", { name: "تشغيل دائمًا على هذا الموقع" })).toHaveAttribute("aria-checked", "false");
  expect(await sw.evaluate(() => MangoStore.getSites())).toEqual([]);
  await popup.close();
  await article.close();
});
