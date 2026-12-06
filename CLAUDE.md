@governance/CLAUDE.md

# Mango Tools (Chrome extension, formerly RTL Toggle): notes for coding agents

The line above imports the shared governance (git workflow, reviews, user-facing text, screens, security, how rules change). Everything below is specific to this project and must not relax it.

## What this repo is

أدوات Chrome للعربية: تصلح اتجاه ومحاذاة النصوص العربية في الصفحات التي تعرضها من اليسار إلى اليمين دون تحديث الصفحة، وتملأ النماذج من ملف المستخدم، وتحفظ الصفحة PDF. اسمها السابق RTL Toggle، والشعار في `icons/logo.svg`.

## Stack and deployment

- Chrome extension, Manifest V3, plain JavaScript, no build step and no dependencies.
- `popup.html/js/css`: the panel the toolbar icon opens, every tool listed directly in two sections (forms, page tools) plus settings; the icon's right-click menu is left to Chrome.
- `background.js` (service worker): the panel's actions and the in-page context menu, pinned sites in `chrome.storage`, PDF export through the `debugger` and `downloads` permissions.
- `content.js` + `content.css`: detect Arabic text and apply the RTL fixes on the page.
- `options.html/js/css`: settings in the panel's sections: forms (profile, fill shortcut, Gemini key) and page tools (pinned sites, fix shortcut).
- `storage.js`, `classify.js`, `fill.js`, `magic.js`, `panel.js`: magic fill and capture; Gemini matches fields by meaning with the user's own key.
- Deployment: load unpacked from `chrome://extensions` (developer mode) or publish to the Chrome Web Store; bump `version` in `manifest.json` with every release.

## Sources of truth, in priority order

1. `manifest.json`: permissions, entry points and version.
2. `README.md`: features as the user sees them.

## Product rules

- The icon opens the tools panel (owner, 2026-12-06: left click shows every tool directly, no submenus; right click stays Chrome's own menu). Pressing «تصحيح اتجاه النص العربي» there fixes Arabic text direction and alignment on the current page once, without reloading it; the switch beside it pins the fix to the site (owner, 2026-12-06).
- A pinned site gets the fix automatically on every visit.
- PDF export saves the page as one page matching the viewport width and the full page height, keeping its styles (dark mode included).
- Dictation was removed (owner, 2026-12-06); the Gemini key stays for magic fill and capture.
- No data collection: settings, pinned sites and the profile stay in Chrome storage (sync), the Gemini key in `chrome.storage.local`; host access is optional and requested only when needed. The one exception is fill and capture, which send field descriptions (never values) straight to Google Gemini with the user's own key.
