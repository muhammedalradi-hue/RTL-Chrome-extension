// اختبارات الإضافة في Chromium حقيقي (تحميل الإضافة يحتاج سياقًا دائمًا).
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  timeout: 60_000,
  workers: 1,
  reporter: "list",
});
