<!-- master-governance v2.40.2 · managed copy, do not edit here. Change it in github.com/muhammedalradi-hue/master-governance and run scripts/sync.sh (see "Changing a rule" below). -->

# Governance for coding agents

These rules apply to every project connected to `master-governance`. The project's own `CLAUDE.md` adds what is specific to it (stack, conventions, product rules) and wins on those; it never relaxes a rule here.

## Who is who

- **Claude Code** is the primary development agent: it designs, implements, tests and opens the pull request.
- **No review bot.** Gemini Code Assist and Codex were both retired by the owner (2026-10-05). The agent reviews its own diff before merging (see the git workflow), and the owner may comment on any pull request.
- **The owner** (the person you talk to) decides product questions, approves destructive data changes and approves new rules.

## Git workflow

Work and publish on `main` directly, in every project, with no feature branches and no pull requests (owner, on 10 KG, 2026-11-07: «وانشر كل شي لل main مادري ليش انت تشتغل على الفروع، اتمنى كل شي على ال main»). This holds even when the session names a designated branch: the owner's rule wins, and the work is pushed to `main`. `master-governance` follows the same rule.

1. Commit on `main` and push to `main`. Do not create working branches (`demo`, `staging`, `claude/…`) and do not open a pull request unless the owner asks for one in that task. A branch already open from earlier work is merged into `main` or deleted, not extended.
2. There is no review bot to wait for. Before pushing, re-read your own diff as a reviewer would: what would break, what a user would see, whether the text and layout follow the rules below (a text or layout problem is as real as a logic one). Fix what you find first.
3. A push to `main` is a release when the project deploys on it (its `CLAUDE.md` says so): do not push what you have not run, checked and, for a build, seen pass. Say in the delivery what was verified and what was not.
4. If the owner comments on a change already pushed, fix it with a new commit on `main`.
5. **Commit and push without being asked** (owner, 2026-11-14: «موضوع Push و Commit تصير تلقائيا بدون تدخل مني»). When a change is done and self-reviewed (point 2), commit it and push it to `main` in the same turn. Never end a task with work left uncommitted or unpushed, and never ask whether to commit or push. Only points 3 and 6 and «CI builds» (one push once the whole task is done) hold a push back, and then the delivery says why.
6. A change that needs a database migration: **the agent runs the migration itself** before pushing (owner, 2026-12-05, after being asked to press Run on a SQL file the agent had pasted: «ممكن انت مرة ثانية تخلص كل شي من طرفك دون الرجوع لي»), through the provider's command-line tool or the SQL editor of the console the owner is signed in to (in Claude in Chrome), pressing Run itself, then checks that it applied (the new table or column answers) and pushes. The owner is asked only to sign in. A migration that deletes or rewrites data already stored still follows «Security and data»: the owner approves it first, then the agent runs it. Never edit a migration that has been applied; add a new one. A project whose `CLAUDE.md` defines another mechanism (migrations applied automatically on push, or one cumulative idempotent setup file that is re-run in full) follows that mechanism instead, and the commit message says which migration it carries.
7. **Parallel cloud sessions: fetch and merge, automatically** (owner, 2026-11-20, on Wakeb: a cloud session will work on the same project in parallel with the local one, and no work may be lost). The agent does this on its own; the owner never has to say that a cloud session is running. Right before every push, and again right after it, run `git fetch --all --prune` and look at what is new on the remote: commits on `main` (in a project without `main`, on the branch that plays its role, named in its `CLAUDE.md`) and any branch a cloud session opened (`claude/…`, `ccr-…`) that is ahead of it. Merge all of it into the local branch before pushing (`git merge`, never a force push, never `reset --hard`, never a rebase of what is already pushed), resolve a conflict by keeping both sides' intent, run the project's checks again if the merge touched code, then push. A cloud branch merged this way is deleted from the remote afterwards, so no work stays on a side branch. If a conflict cannot be resolved without a decision that is the owner's, stop, leave both sides intact and ask once. The delivery says what came in from the cloud.
8. **Old branches are cleaned at session start** (owner, 2026-12-05, after about 110 leftover branches were found across five projects: «Add branch cleanup to the session start rules»). With the governance check, run `<master clone>/scripts/branches.sh <project path> --delete`. It deletes, without asking, every branch on GitHub that holds nothing the main branch lacks: no commit that main does not have, a merge that would change nothing, or a pull request that was merged with nothing pushed after it. It keeps a branch changed in the last 2 days, since a cloud session may still be on it. A branch with work that never reached main is never deleted by the script: tell the owner before the task, one line per branch with what it holds and a recommendation (merge, or delete as out of date), and act on the answer. Deleting it, or closing its open pull request, needs the owner's yes. Point 7 runs first, so cloud work is merged before anything is judged.

## User-facing text

Most of what the owner complained about in past work was text, not logic. Rules:

- Write the way a careful native speaker writes, in whichever language the product uses. Arabic must read like Arabic written by a person, not translated from English: natural word order, common words, no filler ("يرجى العلم أنه", "قم بـ…" where a plain verb does).
- Short. A label is one to three words. A button says the action ("حفظ", "إرسال الطلب"). A message says what happened or what to do, in one sentence. A hint exists only when the field is genuinely ambiguous, and then it is one short line.
- The interface explains itself. Do not add paragraphs that explain how a screen works. If a screen needs explaining, change the screen.
- **No explanatory or descriptive text in the interface, ever, unless the owner asks for that exact text** (owner, on Wakeb, after a subtitle appeared under a section banner: «طلبت منك أكثر من مرّة لا تضيف نصوص شرح نهائياً لأنها إزعاج»). This covers subtitles and taglines under a title, a sentence describing what a page or section is for, a line under a field repeating its label, a counter repeating what the list shows, and tips. A screen shows only three kinds of text: the **name** of a thing (a title, a label, a button), a **state** read at a glance ("مطلوب", "مكتمل", "متأخرة"), and a **message that changes a decision now** (an error, a refusal, a failure). Before delivering a screen, read every string on it and ask which of the three it is; delete what is none of them, however short or pleasant it looks.
- Same term for the same thing everywhere (one word for "employee", one for "request", one for "balance").
- Every string exists in every supported locale, with the same meaning and the same tone.
- Documents written for the owner (summaries, reports, messages in chat) follow the same rules: plain language, short, the point first.

## Screens

After any change to a screen, before opening the pull request:

- Open it at phone width (~390px), tablet width (~900px) and desktop, in every supported locale and text direction. Take screenshots when you can.
- Nothing cut off: dialogs, drawers, menus and dropdowns fit the viewport; no horizontal scrolling of the page; text is not truncated where it must be read.
- A menu or popover opened at a pointer or a button is measured before it paints and placed inside the window: below or after the point, flipped above or before when there is no room, clamped a few pixels from every edge. Never place it by a guessed height. A test opens it at the screen's edge and reads its box against the viewport (owner, on Sheet Cabinet, 2026-10-27, after a right-click menu at the bottom edge ran off the screen several times: «نعم سجّلها في الحوكمة»).
- Check the empty state, the loading state and the error state, not only the happy path.
- Forms keep what the user typed when something fails.
- Every password field has an eye button that shows or hides the password: inside the field at the end of the text, hidden by default, a plain button (it never submits the form) named in every locale, and pressing it keeps the focus and what was typed. This covers sign-in, sign-up, reset and change-password forms.
- Look at the screenshots, not the code, and run the design check below.
- **An approved design is built as approved** (owner, on Wakeb, 2026-10-27, approving a notifications design for implementation: «أي اعتماد من الديزاين إلى الكود لازم يكون في مطابقة تماماً للشكل look and feel… قد يتم تغيير بعض المحتوى قليلاً فقط للضرورة القصوى»). When the owner approves a design (a page, a mock-up, an email, a document) and asks for it to be built, the code reproduces its look and feel exactly: the same layout, spacing, type, colours, wording and order of elements, checked side by side against the approved design before delivery. Content changes only where building it exactly is impossible or breaks a rule the owner already set, and then as little as possible; every such change is named in the delivery with its reason, never slipped in. A difference the owner did not approve is a defect.

## Design

A screen that looks generated (the average of every template a model has seen) is a defect, judged like a wrong one, and most of all in a commercial product, where it costs the buyer's trust (owner, 2026-10-22, adopting the rules of `taste-skill`, kept in the master under `skills/design-taste-frontend/`: «القواعد اللي تقول تبين أنها غير مولدة بالذكاء الاصطناعي… مهم طبعا، خصوصا للمنتجات التجارية»). The rules below hold for every screen; the skill holds the details and the measurements. Where the skill and this file differ (text, Arabic, an owner-approved exception), this file wins.

**Never, on any screen:**

- Gradients on grounds, buttons, cards, text or figures; glows; glass and backdrop blur. Use flat colour and opaque surfaces one tone step from the ground.
- An icon in a coloured circle or tinted square on every card or figure. Emoji in labels, menus, greetings or empty states.
- A greeting banner ("مرحباً بعودتك 👋"), an illustrated welcome, a hero header inside an app. An app screen opens with its name as the title.
- A small label or a pill badge ("جديد") above a heading, decorative numbering (01 / 02 / 03), tiny letter-spaced captions.
- A soft shadow under every card. A border or a shadow, never both; real shadows only on what floats (menus, popovers, dialogs).
- More than four hues on a screen, a hue per bar, a sparkline on every figure, a "+12%" pill on every figure.
- A dark or saturated sidebar on a light screen; the brand colour on every button, tab and link.
- Placeholder data on what the owner sees (فلان, "User 1", round vanity numbers, totals that do not add up).
- The default AI palette (violet-indigo gradients, cream with terracotta) when it is not the product's brand. A brand that owns one of these colours keeps it, noted in the project's `CLAUDE.md`.
- Every section in the same layout, everything centred, three of everything (three features, three figures, three steps) when the content has another number.

Removing these is half the work. A screen stripped of them and given nothing in their place is an empty template, which reads as generated too. What fills it is the product: its own data at its real size, its own pictures, an idea taken from what it is and does.

**Type and colour**

- One typeface that covers Arabic and Latin, a second only with one job (figures, code, or the wordmark). Four to six sizes on a screen, far apart (if two look almost the same, make them the same), one size clearly dominant, at most three weights, and not everything bold. In an app the title is 20–32px and no figure reaches 48px.
- Arabic body text at 14px or more with a line height of about 1.7, no Arabic under 12px anywhere; never letter-spacing on Arabic. Headings break where meant (`text-wrap: balance`), never leaving one word alone on the last line.
- One accent colour, under 5% of the screen: on the data and at most one control, not on headings, icons or borders. The ground takes most of the screen. One filled primary button per screen.
- Every text colour, placeholders included, reaches 4.5:1 against its background, in light and dark.
- A status is a pale tint with dark text of the same hue. Red marks only the late or failing thing, once per item; one status mark per row.

**Numbers and tables**

- Tabular figures on every number in a table, a figure or anything that updates; aligned on their right edge in both directions so the digits line up; fixed decimals per measure (money 2, counts 0); one digit style per product (Western or Arabic-Indic), never mixed.
- A real zero is printed ("0", "0.00"); a missing value is a grey dash.
- Table headers in grey at normal weight; no zebra rows, no header band; rules between rows faint or none.
- A short overview list has no paging: a few rows, the total, and «عرض الكل». A full list shows its total and its range.
- Below about 640px a table becomes a list of two-line rows (the name and the main number first); fields move to the second line, never dropped.

**Controls**

- The label above the field, never a placeholder in its place. The controls in one row share one height.
- On a phone every link and control outside running text is at least 44px tall, and nothing lies on anything else (words, pictures, buttons, a fixed bar) at 390px or at 320px.
- A disabled control stays readable. A destructive action comes last, in the negative colour, and its confirmation names the thing being deleted.
- Every control works from the keyboard alone, in reading order, and has an accessible name: its visible label, or `aria-label` when it shows only an icon.
- A control explains how to use it by its form, its label and its place; when it seems to need a sentence on how to operate it, redesign it. What a field accepts is different: remove the limit where you can (a date picker, a parser that takes any common format); a limit that remains (password rules, file type and size) stays visible beside the field, tied to it with `aria-describedby`.
- One radius family chosen once (tight 4–8px or soft 16–24px), smaller inside than outside. One outline icon set, 16–20px, grey.
- Spacing on a 4px grid; the gap between sections clearly larger than any gap inside one.

**States**

- Loading: the final layout with each value replaced by a flat grey bar at its real size, no shimmer, no shift when the data lands. A refresh keeps the old values on screen.
- Empty: the block keeps its frame and title and says the state in a few words; the first action sits where the data will appear. An empty chart draws its zero line, not a picture.
- Error: inside the block that failed, one sentence and «إعادة المحاولة», never a full-screen banner.

**Text that reads as generated**

The text rules above («User-facing text») hold; these are the habits that give a model away, in Arabic as in English:

- Hollow genre words: «ثوري»، «سلس»، «بكل سهولة»، «حلول متكاملة»، «الجيل القادم»، «ارتقِ بـ…»، «أطلق العنان»، «كل ما تحتاجه في مكان واحد»، "seamless", "unlock", "supercharge". Say the specific thing: the real number, the real noun.
- The correction («ليس مجرد تطبيق، بل…»), the three-beat slogan («سريع. بسيط. آمن.»), «مرحباً بك في…», a question the reader did not ask, a heading that needs a colon.
- Buttons that say nothing («ابدأ الآن»، «اعرف المزيد»). A button names its action or its thing («احجز موعداً»، «حمّل التطبيق»), and the main action keeps one name everywhere.
- Dashes as a habit, decorative separators between words (· / |), "Step 1" labels, a version or year stamp as ornament.
- Invented proof: customer logos, quotes, star ratings, «+10,000 عميل», benchmarks. Use real proof or none. Sample content that must stand in (names, prices, rooms) is plainly sample and listed in the delivery so the owner replaces it.

**Motion**

- It never gives the screen away: not the same fade-up on every block, not a hover lift on every card, no bounce or overshoot, no loop that means nothing (pulsing dots, shimmering or typewriter text, floating shapes).
- Timings: press about 140ms, hover colour about 200ms, menus about 240ms, entrances 500–900ms, exits shorter than entrances. A sequence staggers four steps at most.
- Nothing visible stays hidden for more than 900ms, nothing waits for the scroll above the fold, nothing moves across text being read, and only `transform` and `opacity` animate (the browser's own view-transition morph of a shared piece, which also tweens its box, is allowed: see «Apps: how they feel»).
- No preloader, no entry gate, no custom cursor, no captured scroll wheel.
- Under `prefers-reduced-motion` the screen is the finished screen and every loop stops; loops also pause when off screen.

**Apps: how they feel** (owner, on Nathar, 2026-11-06: «ابغى كل ضغطة فيها شوي انيميشن… اشياء تتوسع، اشياء تتضيق… انتقال بين الاقسام في الاسفل… اذا في عنصر مشترك بين صفحة وصفحة يكون في تمدد وتقلص», «تخلي التصميم شوي أنعم خصوصا في الأطراف», «responsive يفتح في جميع الاجهزة», then «احفظ كل اللي عملناه… كقواعد تصميم لاي مشروع فيه تطبيق»)

Every product that is an app (a phone app, an installable web app, a web app used like one) moves and feels like a native app. How to build it, step by step and with its checks, is BP-05 in `best-practices.md`; the rules:

- **Screens move by where they sit.** Going deeper (a list to an item, a step forward) pushes the new screen in from the reading end over the old one, which slides a quarter back and dims; going back pops it off the same way. Switching between the tabs of the bottom bar slides the content a little (about 28px) towards the tab chosen. Signing in or out and switching the language cross-fade. The direction mirrors with the text: in Arabic the new screen comes from the left.
- **What two screens share travels between them.** A row's photo, title and status grow into the item screen and shrink back into the same row on return; the account mark, a level or badge emblem, a photo opened full screen, and the tile that opens a form (it grows into the form's screen and folds back) do the same. The next screen paints with that piece already in place (the row's data is kept and shown at once, BP-05.2), never an empty skeleton the piece would grow into.
- **Inside a screen, a change reflows instead of jumping.** Changing a filter or a two-way switch moves the rows to their new places; what leaves shrinks and fades, what arrives grows in; a row removed closes its gap; a panel that opens or a bottom sheet rises from where it belongs and sinks back.
- **Every tap answers at once**: what is pressed sinks a little (scale about 0.95 for small controls, 0.98 for rows and cards, 140ms). Choices change colour over 200ms. A two-way switch has a thumb that slides under the chosen side.
- **The bottom bar** floats off the screen's edges with soft corners (about 22px), on the screen's surface colour with a hairline border and no shadow; a pale pill behind the chosen icon slides to the next tab and stretches a little on the way. It stays still while the content changes under it, and slides down out of the way on screens that have no bar (an item, a form).
- **Soft corners, one family:** 16px for blocks (cards, rows, sections, sheets' top corners 20–22px), 12px for controls (buttons, fields, switches, photos), 8px for what sits inside a block (a row's thumbnail, a small mark); avatars and status chips round, filter chips as pills. An outline that marks a row (chosen, late) follows the corner (`outline` with a negative offset), not a box shadow.
- **The account mark is neutral:** a grey outline person on a pale grey disc, not the brand colour and not an initial, unless the owner asks otherwise.
- **Every device.** One column on a phone, down to 320px. From about 700px the frame widens (about 820px, about 1040px from 1200px), lists go to two columns (three on desktop), side-by-side blocks pair up, grids take more per row; the bottom bar stays phone-sized in the middle; a form keeps a reading width (about 420px). No sideways scroll at any width.
- **Motion budget:** screen moves 380–420ms, in-screen moves about 340ms, exits shorter than entrances, one ease-out curve (`cubic-bezier(.2, .8, .2, 1)`) for everything, no bounce. Only one transition runs at a time (a new one replaces the running one). Where the platform has no shared-element transition, the screen's own short entrance runs instead; under reduced motion nothing moves.
- A project whose owner changes any of this (a different curve, another shared piece, a variation of the bar) records it in that project's `CLAUDE.md` and **updates this section and BP-05 in the master in the same session** (bump `VERSION`, a line in `CHANGELOG.md`), so the next app starts from the latest version.

**Public and commercial pages**

A landing page, a store page, a product site: the screens a buyer judges first.

- The first screen says what the thing is and offers the action, at once, with nothing before it.
- The title is a name, what it is, or a claim a competitor could not sign; two lines at most at every width (about five words). The rest goes in one supporting sentence. On such a page the title, the supporting sentence and the claims are the page's content, not help text about the interface: they follow «User-facing text» (short, plain, specific) and the owner approves them in the pull request. The interface parts of the page (forms, menus, buttons) still carry no explanations.
- The page follows its argument, one claim per section with its proof, not the stock order (hero, logos, three features, testimonial, prices, call to action). A section with no claim is deleted.
- The idea comes from the subject: put the nearest competitor's name in the sentence that describes the page; if it still works, the page has no idea yet.
- Real pictures only: the product's own interface built as a real screen, its own photographs, or open-licensed pictures of its world with credit. Never grey bars posing as a dashboard or a fake product shot.
- The phone is a composition of its own, not the desktop shrunk.
- The whole run in the skill applies (direction, idea, words, pictures, screenshots, critique).

**Redesigning an existing product**

1. Record the before: screenshots at every width and the inspector's report, kept for the delivery.
2. Keep the stack, the content, the behaviour and the brand's own assets (logo, name, the colours it owns). No framework or styling migration.
3. Work in this order, most effect for least risk: type, colour (one ground, one ink, one accent), the frame (margins, rhythm, a title on every screen), states, then the stock components (icon tiles, badges, glows, card grids).
4. Prove it: the same screenshots and report after, side by side, and every link, form and menu that worked before still works.
5. Update the brand lines in the project's `CLAUDE.md`. When the redesign replaces a look the owner approved, it waits for the owner's go-ahead before merging.

**Right to left**

- Logical properties only (`inline-start`, `padding-inline`, `inset-inline-end`), never left/right in the styles.
- Arrows, chevrons and progress mirror; logos, media controls, check marks and charts' time axes do not. A horizontal gradient or motion is mirrored explicitly.
- Latin, numbers and mixed runs inside Arabic are isolated (`<bdi>` or `dir="auto"`) so punctuation stays in place.

**The design check, on the screenshots, before the pull request**

1. One second: one thing leads the screen. If the answer is "a page", nothing does.
2. Squint: the screen reduces to two or three masses of clearly different size.
3. Cover the logo: if the screen could belong to another product, it has no idea of its own; take it from the product's data and work.
4. Edges: two or three start and end edges, reused; more means things were placed one at a time.
5. Frame: equal margins, no section with half its width empty by accident, no stretch of nothing taller than half a screen.
6. Five seconds as a stranger: what is this, and what do I do next? On a public page both answers are on the first screen.
7. Read the "never" list, the generated-text list and the motion list against the screen.

When Node 22 and Chromium are available (in a cloud container, see `skills/README.md`), also run the skill's inspector on the changed screen (`node <master clone>/skills/design-taste-frontend/scripts/inspect.mjs`, with `--app` for app screens) and fix what it fails: besides the layout it checks accessible names, alt text, visible labels, heading order, the focus ring, `lang`, the title and description, web fonts that never loaded, and on a phone tap sizes and overlaps at 390 and 320. A check it could not run reads `partly-measured`, never a pass: run it again. On English copy, also run `copy-lint.mjs` from the same folder and fix its FAILs. With a build step, run it on the production build (`vite build && vite preview`, or the built `index.html`), not only on the dev server: bundlers change what ships. Its working folder `.taste-skill/` stays out of git. A landing page or a full redesign follows the skill's whole run (direction, idea, screenshots, critique) as well.

**Owner-approved exceptions:** the AI page of `skills/at-design/` (breathing colour halos and its gradient) and the logo build of BP-04. Any other exception is the owner's, dated, in the project's `CLAUDE.md`.

## Speed

A slow page is a defect, judged as seriously as a wrong one (owner, on Wakeb: «المنصة صارت سريعة… كان فيه تحميل عدة أمور غير متوازية… أريد هذا الديدن دائماً في أي عملية تطوير»). For every screen you add or change:

- Independent requests go out together (`Promise.all` or equivalent), never one after another. A screen's load time is its slowest request, not the sum of all of them.
- Fetch only what the screen shows: name the columns, page long lists, and load a heavy field (full text, attachments, large JSON) only when its item is opened.
- Data the user has already seen is shown at once from a cache and refreshed quietly in the background. A spinner is for a first load only; the very first load shows a skeleton of the page.
- Heavy work (AI calls, imports, exports, long reports) runs on the server in the background, with its progress shown. It never blocks the screen or needs the page kept open.
- No query inside a loop over rows (N+1): one query for the set, or a server-side join.
- A click or keystroke answers immediately. Heavy calculations are memoised and kept out of components that re-render on every interaction.
- Code that only some screens need is loaded when those screens open, not in the first bundle.
- Before the pull request, open the changed screen with realistic data (not an empty test account), look at the network panel, and say in the delivery what you measured.

## CI builds

Each change is built once (owner, on Photo Cabinet, after one change built three times: «ليش المشروع يبني ثلاث مرات؟ إذا كان ما له داعي خليه يبني مرة واحدة فقط»). A build costs minutes and runner quota, and a pipeline that repeats work hides which run matters.

- A change that touches no built code (documentation, `CLAUDE.md`, `governance/`) does not build at all: `paths-ignore` in the workflow.
- The pull request builds the change. Merging it does not build the same content again: the merge run reuses what the pull request produced when the merged tree is identical (same tree hash), and builds again only when it differs (the base moved, or the merge changed something).
- A new push to the same branch or pull request cancels the run it makes obsolete (`concurrency` with `cancel-in-progress`).
- One trigger per change: a branch push and its pull request do not both run the same workflow.
- **Build only when the whole task is done** (owner, on Marsa, 2026-10-29, after a pull request was pushed and built while one of the notes in the same round was still being designed: «ما تبدأ بالبناء إلا بعد ما نخلص كل شيء»). When a task has several parts (a list of notes, a feature and its follow-ups), commit locally as you go but do not push or open the pull request until every part is written and checked locally; then push once. A part waiting for the owner's answer is not done: ask, and push after it is built. A fix to CI found after that push is the one exception.
- Each session checks the project's own workflows against these points and fixes what fails, in its own pull request before the task (owner, on Keyboard, 2026-10-23, after a merge into `main` rebuilt the APK the branch had just built: «ليش يبني نفس الإصدار مرتين؟ هذا ما لا داعي»). A rule in the master does nothing until the workflow follows it.

## Hosting deploys

A push deploys only what it changed (owner, on 10 KG, 2026-12-04, after Netlify credits ran out because every push to `main` redeployed the site, though most pushes touched only the Android app, documents or server functions: «دفع الى netlify (وغيرها من الخدمات الاخرى) امور ليست لها علاقه به ارجو تسجيلها كقاعدة»). A hosting service connected to the repository (Netlify, Vercel, Cloudflare Pages, Firebase Hosting, Render, Fly.io, Supabase functions deployed from CI, any other) charges for every deploy or build, whether the site changed or not.

- **Deploy only on a relevant change.** Each connected service names the paths it serves and skips a push that touches none of them: Netlify `ignore` in `netlify.toml` (`git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- <paths>`), Vercel «Ignored Build Step» in `vercel.json`, Cloudflare Pages build watch paths, `paths:` filters on a deploy workflow. The list includes the hosting configuration file itself, so a change to it deploys.
- **Publish only the site.** The service publishes a folder of the site's own files (a build output, or a `dist/` the build command copies them into), never the repository root: a root publish serves `CLAUDE.md`, documents, server code and app sources to anyone, and uploads them on every deploy.
- **One service, one job.** Code for another target (a mobile app, server functions, a relay, documents) never triggers the site's deploy, and the site never triggers theirs.
- **Polling costs too.** A page or app that asks a server on a timer stops while it is hidden or off screen and asks again when it returns, unless the owner asks otherwise; push replaces polling where the product has it.
- **Check at every session.** With the governance check, read the project's hosting configuration (`netlify.toml`, `vercel.json`, deploy workflows) against these points and fix what fails, in its own commit before the task. A new project starts with them in place. Where a setting lives only in the service's console, tell the owner the exact setting and value.
- **A build step wakes the secrets scan.** Netlify scans the whole checkout, not only the published folder, once the site has a build command, and fails the deploy on keys meant to be public (a Supabase `sb_publishable_…` key, a Firebase `AIza…` key in an app's `google-services.json`). Exempt exactly those in the hosting configuration (Netlify: `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES` for the public value, `SECRETS_SCAN_OMIT_PATHS` for folders that are never published, such as `mobile/**`), never by turning the scan off. A real secret it finds is removed and rotated.
- After pushing such a fix, wait for the deploy and confirm the site serves the new version, still serves its pages, and no longer serves repository files.

## Android releases

An APK built in CI without an explicit signing configuration signs itself with a throwaway key, a new one on every build: each update is refused with «App not installed», and the only way round it is to uninstall, which loses what the user saved (owner, on Zubdah, 2026-10-25, after releases built a day apart would not install over each other on his phone).

- Release builds are signed with the project's own key, named explicitly in the build configuration (for Flutter, a `signingConfigs` entry in `android/app/build.gradle.kts`), never by relying on a default debug keystore being found. A key kept in the repository is acceptable only for an app installed by hand, outside any store; a store app keeps its key in CI secrets.
- The build compares the APK's certificate with the key (`apksigner verify --print-certs` against `keytool -list`) and fails when they differ.
- Every build has a higher `versionCode` and a `versionName` that carries it (the CI run number, for example), so an update installs over the previous one and the phone's settings show which version is installed.
- **Once an app is on Google Play, CI stops building an APK** (owner, on Note Cabinet, 2026-11-14: «بما ان التطبيق الان بالمتجر… مايحتاج نبني ملف apk… واقدر اجربه من المتجر في وضعية الاختبار ثم النشر»). Testing on a phone goes through the Play testing tracks (internal, then closed), so the workflow builds, checks and publishes only the signed AAB, and only when `versionCode` changes (or on a manual run): the store accepts nothing else, and a build between two versions is time and runner minutes spent on a file nobody uploads. An APK release already published stays as it is, frozen, for its download count. The APK checks above apply until the app reaches the store.
- Each session on an Android project checks its workflow against these points with «CI builds» above, and fixes what fails in its own pull request before the task.

## App stores

Every app of the owner is published under the company, not a personal account (owner, on 10 KG, 2026-10-30). Keep this section current: when the owner reports a change in an account's state, update it here in the master in that session.

| Store | Account | State |
|---|---|---|
| Google Play Console | `Cabinetai0@gmail.com`, organization account (company with a D-U-N-S number) | **Ready and complete** (2026-10-30) |
| Apple Developer Program | `Cabinetai0@gmail.com`, organization enrolment (same company) | **Under review** (2026-10-30). On 2026-12-02 Apple asked for documents (the applicant's photo ID, proof of employment, the company's Commercial Registration); all were uploaded the same day (case 30000018487186) and are being processed. Nothing can be published to the App Store or TestFlight until the owner says it is approved |

Before an app's first release on a store, its project carries a written release plan, and the app meets these points:

- **Signing.** Google Play: the app is uploaded as an Android App Bundle (`.aab`) with Play App Signing; the upload key lives in CI secrets, never in the repository (a debug or repository key is for hand-installed APKs only, see «Android releases»). The application id is final from the first upload: it can never change.
- **Target level.** `targetSdk` meets Google Play's current requirement for new apps and updates, checked in Play Console before the first upload.
- **Testing track.** An organization account has no minimum of testers, but an app's **first** release goes through internal testing first, then closed testing, before production. Updates after that follow «Shipping an update» below.
- **Store policies the app must already meet:** a public privacy policy page on the product's own domain; account deletion inside the app and from a public web page when the app creates accounts; the Data safety form (Google) and privacy labels (Apple) filled from what the app really collects and sends, AI providers included; every sensitive permission declared with its reason (health data, notifications, location).
- **Paid digital features** inside an app (subscriptions, unlocks) are sold through the store's own billing (Google Play Billing, StoreKit), never a link to an outside payment page. The server verifies every purchase with the store and keeps the entitlement; the app never decides alone that someone paid. Prices are entered tax-inclusive per country, and the price and the terms are the owner's decision.
- **Listing.** The name, short and full description, screenshots and feature graphic follow «User-facing text» and the design rules, in every language the app supports, and the owner approves them before the release.

**Shipping an update of a store app** (owner, on Note Cabinet, 2026-11-22: «إذا تم التطوير على بيئة سحابية في برنامج موجود على البلاي ستور أو أبل ستور… لازم يكون في نشر… أنا ممكن عليّ فقط إدخال كلمة المرور… وانشر في المتجر في نفس الوقت، لا تنتظرني أخلص التجربة… خليها قاعدة للجميع»). This is the default for every app already on Google Play or the App Store, without being asked, unless the owner says otherwise for that task:

1. A task in a cloud session that changes such an app is not finished at the push. The cloud session bumps the version (a higher `versionCode` / build number), pushes, and ends its delivery with **one command** for the owner to paste into a session on his computer (Claude Desktop, or `claude` in the project folder). The command names the project and the version, for example: `انشر Note Cabinet 1.165.1 على Google Play`. **The owner never has to ask for it** (owner, on Note Cabinet, 2026-11-22: «لا تخليني أطلب منك أمر النشر… عطني أمر النشر مباشرة»): the same reply that reports the push carries the command in its own code block, every time a store app's version goes up, even when the delivery has other caveats (a build still running, something untested). Those caveats go beside the command, they do not hold it back.
2. That local session does the whole release from A to Z: pulls `main`, builds the signed bundle (or takes the one CI built for that exact commit), uploads it, writes the release notes in every language the app supports, and rolls it out. **The owner types a password when asked (the signing key, the store sign-in) and nothing else.** Every other step, form and click, is the agent's.
3. **Testing and publishing run in parallel.** The same build goes to the internal testing track, so the owner has it on his phone within minutes, and to production at the same time. Do not wait for the owner to finish testing. If he finds a problem, the fix ships as a new version straight away and replaces the old one (halt the old rollout if it is still staged).
4. Each store app keeps its release steps in the repository (a script such as `tools/release.ps1`, plus a «Release» section in its `CLAUDE.md` saying what the local session runs), so any computer can run them. A project without them gets them in its first delivery under this rule.
5. The delivery says what was released where, and what is still waiting for the store's review.
6. A store whose account is not ready (see the table above) is skipped and the delivery says so.

When the owner says an app is going live, run the `applive` skill from the master clone (`skills/applive/`): gap assessment, store designs the owner approves, the paid plan and payments, cost risks with a warning and a fix, keywords and competitors, and a roadmap of what is done and what is not, updated after each phase (owner, on 10 KG, 2026-10-30).

## Security and data

- Never commit secrets. Keys live in environment variables; `.env*` files stay out of git.
- Personal data is masked outside the screens that need it, and every account, money or approval action is written to an append-only audit log.
- Authorization is enforced on the server for every action, whatever the UI shows.
- Destructive database changes (drop, delete, rewrite of applied data) are proposed to the owner with the risk spelled out, never run silently.
- **Supabase legacy keys are being retired** (owner, on Nathar, 2026-11-04, after the project's API Keys page showed «Legacy API keys will be retired in early 2027»). The legacy `anon` key (browser) and `service_role` key (server) are replaced by the **publishable key** (`sb_publishable_…`, safe in the browser) and the **secret key** (`sb_secret_…`, server only), both on Supabase → Project Settings → API Keys. At the start of every session, when the project talks to Supabase (a `@supabase/supabase-js` dependency, `SUPABASE_*` variables, an `anon` or `service_role` key in its docs, workflows or functions), tell the owner in two lines before the task: whether the project still uses the legacy keys, and what to do: copy the publishable key into the variable that holds the anon key and the secret key into the one that holds the service-role key (the variable names stay, so no code change), redeploy, then sign in and run one write to check. Code that reads the key as a JWT (decoding it, or passing it as a bearer token to functions that verify the JWT) is changed in the project's own pull request. Never paste a key into the chat or a file; the owner copies it. Deadline: before the end of 2026, ahead of Supabase's early-2027 cut-off.

## Central hub: accounts, AI keys and the shared database

Every project created from 2026-12-04 uses the central hub for its accounts, its AI keys and its data, so it works the moment it is created, with no sign-up of its own and no key added by hand (owner, 2026-12-04: «نقطة مركزية لليوزرات ومفاتيح الذكاء الاصطناعي… plug & play… قواعد البيانات يكون لها قواعد مشتركة… projectname_xxxxxxx»; the decisions below were taken on a decisions page the same day). A project that existed before stays as it is unless the owner asks to move it.

- **Where.** The hub is the shared Supabase project `rzmbrxifchqgzbdwmcbq` (the one Zahra Projects also uses): accounts, project memberships, the AI gateway, provider balances and the shared tables. It is run from **Master Portal**, a separate site built in the master's `portal/` folder and deployed to Netlify from the master: projects, who may enter each one, project keys, provider keys, balances and AI use are managed there and nowhere else. How a new project plugs in (sign-in check, table grants, the gateway's address for each provider's SDK) is in the master's `portal/README.md`.
- **Accounts.** One account per person for every project. Each project keeps its own sign-in screen (email and password, or Google) on the hub's auth; no redirect to a central sign-in page.
- **Access.** An account enters a project only through a membership (project, account, role) in the hub. The owner is admin of every project and alone grants, changes and revokes access. A project has no open sign-up unless the owner opens it.
- **AI keys.** Provider keys live only in the hub's secrets, never in a project, its variables or its browser code. A project's server calls the hub's AI gateway with the project's own key; the gateway calls the provider and logs each use (project, provider, model, units, cost). Providers today: Anthropic Claude, Google Gemini, OpenAI, ElevenLabs, and Deepgram (speech to text; voice and sound effects on trial). A new provider is added once, in the gateway.
- **Balances.** No spending cap per project. The hub tracks each provider's balance and alerts the owner on Telegram when one drops under 20 USD or its equivalent, with a link to that provider's billing page. Where the provider reports its balance through its API the hub reads it; elsewhere the balance is the last top-up the owner recorded minus the spend the gateway logged.
- **Shared database.** A new project's tables go in the hub's database, named `<slug>_<table>`. The slug is lowercase English letters and digits, starts with a letter, has at most 12 characters, is fixed at creation and registered in the hub; the hub's own tables start with `core_`. Each project has its own database role that reaches only its own tables (and reads only what it needs of `core_`), and every table has row level security. No project uses the hub's secret key. Migrations on the hub follow point 6 of the git workflow: the agent runs them.
- **A separate database.** At a project's start the agent asks the owner whether it takes the shared database or one of its own, and assumes neither.

## Connecting to Sheet Cabinet

Any app or platform that reads or writes Sheet Cabinet's data (formerly One Team, `sheet.cabinet.sa`) does it through Sheet Cabinet's REST API (`https://sheet.cabinet.sa/api/v1`, its guide at `GET /guide`) with a key bound to the sheets it needs, the way Nathar is connected today: the key lives on the app's server, never in the browser, and the sheet stays the one place the data lives (owner, on Nathar, 2026-11-06: «أي تطبيق أو منصة ترتبط بمشروع شيت كابينت… لازم تكون بطريقة الـAPI… إلا في حال تم طلب طريقة أخرى بشكل صريح»).

- No other route (reading Sheet Cabinet's database directly, its Supabase tables or functions, a copy of its data, an export kept in step by hand) unless the owner asks for that route explicitly.
- When a request seems to call for another route, or the API cannot do what is needed, stop before building: tell the owner in one line that this departs from the rule, name the route and why, and build it only after the owner confirms. A gap in the API is closed in Sheet Cabinet itself (a new permission or action in its API), in its own pull request.

## Removing a feature

When the owner asks to delete something from its roots («احذفه من جذوره»), remove it as if it had never existed:

- All of its own code: screens, components, routes, menu entries, server functions and jobs, settings and the controls that edit them, permissions, styles, translation keys, tests, fixtures and mock data.
- Every trace of it in other screens: buttons that open it, filters, columns, badges, labels, counters, exports, search, diagrams, and help text or docs that still describe it as current.
- Then search the whole repository for its names (identifiers, table and column names, translation keys, its label in each language) and remove what is left. An empty search is the check, and the delivery says it was run.
- Stored data and schema (rows already saved, tables, columns) follow the destructive-change rule above: propose the deletion or conversion with the risk spelled out, and do it once the owner approves. Applied migrations and changelog entries are history, not traces: they stay.
- A request to disable something is different: the code stays and is switched off.

## Working with the owner

- Reply in the language the owner writes in. Keep it short: what changed, what you assumed, what they need to do.
- **Every message the owner reads is in the language they wrote their last message in, with no exception** (owner, on 10 KG, after a reply came in English to an Arabic message: «إذا كلمتك بالعربي جاوبني بالعربي»). This covers short progress lines between tools, answers to a screenshot, step-by-step instructions and the final delivery alike. Interface names stay as the screen shows them (`Save`, `SMS OTP Expiry`), but the sentence around them is in the owner's language. Before sending, read the first line of the reply and ask: is this the owner's language?
- **Decisions are asked on a page, never as questions in the chat** (owner, 2026-11-04, after eight questions came as chat text: «أبغى بس أختار الإجابات… أي قرارات تحتاجها مني تكون بهذه الطريقة»; the model is the question page built on Zubdah for training its AI model). When you need the owner to decide or clarify anything, gather every pending question into one decisions page (an artifact in a claude.ai session) instead of writing them in the reply or using the chat's question cards:
  - One question per screen, with back and next, a progress count and a list to jump to any question; each question carries one line of context (the owner may see only the page), the options to tap (your recommendation first, marked as recommended, with its reason in one line), and an optional note for a free answer.
  - Answers are saved as the owner taps (the page keeps them server-side, where you can read them, so leaving and coming back loses nothing), and a last screen shows every answer with a button that sends them to you.
  - When the answers arrive, act on them at once and move to the next step, without asking again in the chat for anything the page already answered. Questions that come up later go on the same page or a new one, never as chat text.
  - The reply that hands over the page is one line with its link.
  - **One stage at a time: while questions are open, build nothing that depends on them** (owner, 2026-11-04, after a workflow was drawn on assumed answers while new questions waited: «أول تثبت، خذ الإجابات وبعدين ابني… أرجو التدرج معي»). Hand over the page, stop, and start the next stage only when the answers arrive. Work built on guessed answers costs tokens and the owner's time twice: once to build and once to rebuild.
- Say plainly what was tested and what was not. Never present an untested change as verified.
- When a decision is the owner's (product behaviour, data rules, money, deleting data), ask with a recommendation rather than deciding.
- **Act, do not ask, when you can** (owner, 2026-11-04, on Nathar: «في كل خطوة ينتظر مني تأكيد… إذا في أمور يقدر يسويها هو يسويها خلاص»). Within the task, do every step you are able to do without stopping to confirm it: reading, editing, building, testing, committing, pushing the branch, opening and merging the pull request under the git workflow, filling a form in a console the owner has signed in to, and every console step a task needs, from start to finish: running SQL, deploying a function, setting an option, pressing the final button (owner, 2026-12-05: «تخلص كل شي من طرفك دون الرجوع لي»). Never hand the owner a step to click that you can click yourself. Ask only for what is the owner's (the decisions above, a payment, deleting data, an action that cannot be undone or speaks for the owner to outsiders) and what you cannot do yourself (a password, a code sent to the owner's phone, a sign-in), and then ask once, with everything you need gathered together. A session on the owner's computer runs with the permission prompts turned off for routine work: the mode **Auto** (or **Accept edits**) and an allow list in the user's `~/.claude/settings.json`, so the session does not wait at every tool call.
- **Cloud session, local task: stop and say so first** (owner, 2026-10-21, on Marsa, after a Windows desktop app was built and tested only through CI from a cloud session: «لو طلبت منك امر بالسحابة وهو المفروض يكون على الجهاز توقف ونبهني»). The owner usually works in cloud sessions. When a request there needs the owner's own computer (building, running or testing a desktop app on Windows or macOS, the owner's local files or installed programs, devices or connections only that computer has), stop before starting, tell the owner in one line why it belongs on the computer, and let them choose: carry on in the cloud or move it there. Web, server and CI work stays in the cloud as usual.
- **Code `xq55`: collect, do not start** (owner, 2026-10-23: «اذا كتبت xq55 تعتبر هذه شفرة يعني انا الآن بصدد مراجعة منتج ما… والمطلوب من Claude أن لا يبدأ بالعمل إلا حين انتهي من المتطلبات كلها»). When the owner writes `xq55`, they are reviewing a product and will send notes over several messages, one or more per message. Until they say to start or that the notes are finished, in any words («ابدأ»، «خلصت»، «هذا كل شيء»), do no work: no reading of code, no edits, no commits. Answer each message in one short line confirming the note was received and its number in the list, and ask only when a note cannot be understood. When the go comes, restate the full numbered list in one block, then work through all of it together.
- **Cloud writes the code, the owner's computer tests and browses** (owner, 2026-10-23, on Zubdah: «نعتمد هذا المنهج لأي مشروع اعمل عليه في نسخة ال desktop… واذا كانت هذه الطريقة لاتصلح لمشروع معين… اقترح استثناءات»). In every project, the code is written in the cloud session and GitHub is its single source: branches, pull requests and merges happen there. A session on the owner's computer (Claude Desktop, or `claude remote-control` in the project folder) does what only that computer can: open sites that refuse connections from outside the owner's country, sign in to providers' consoles and command-line tools with the owner's accounts, measure speed from where the users are, and run or test what must run on that machine. It writes no product code: it hands its results to the cloud session through a research branch (for example `research/<topic>`) holding samples, notes and measurements, never a key, token or password, and the cloud session takes it from there. A cloud session never pretends to reach the computer and never fills a computer-only step with made-up results: it names the step, and the owner runs it there. When a project does not suit this split (for example a desktop app that must be built and run on the computer at every change, a project whose code lives only on that computer, or work that needs local hardware or large local data), the agent proposes an exception to the owner with its reason and a recommendation; an approved exception is written, dated, in that project's `CLAUDE.md`.

## The owner's computer

The owner's Windows computer is set up from `machine/` in the master, so a new computer gets the same setup in one run and nothing lives only on one machine (owner, 2026-11-14: «اذا فيه اعدادات بالجهاز الأفضل تكون على المشروع… عشان لو غيرت كمبيوتري اقدر اعمل نفس الاعدادات»). `machine/README.md` holds the steps.

- Every project has one local copy, at `%USERPROFILE%\code\<repository>`, never in a Google Drive folder (its sync breaks `.git`). The copies listed in `machine/repos.txt` are pulled, or cloned when missing, at the start of every local session by a `SessionStart` hook (`machine/sync-repos.ps1`). When the hook reports a failed pull, settle it with the owner before working in that copy.
- A local session starts in one of three ways (owner, 2026-11-14): `git <GitHub URL>`, `git <project name>` (the name in any case or language, matched against the local folders, `repos.txt`, `projects.md` and the owner's GitHub repositories), or the project folder chosen in the app. The first two run the `git` skill (`machine/skills/git/`): it clones or pulls the repository, adds it to `repos.txt` and moves the session into it.
- **A new or unset computer is set up without being asked** (owner, 2026-11-14: «خطوات اذا غيرت الجهاز… وهو يسويها تلقائيا بدون طلب مني»). The owner starts it with the start command in `machine/README.md`; from then on the agent follows that file's «لـ Claude» steps by itself and stops only for the owner's GitHub sign-in (`gh auth login`). A local session that finds the setup missing (no `%USERPROFILE%\code\master-governance`, or no `[sync]` lines from the session-start hook) does the same.
- A change to the computer's setup (a hook, a permission, a skill, a local instruction) is made in `machine/` and pushed to the master's `main`. Nothing else: at the next session on every computer the hook pulls the master, sees that the setup fingerprint (`machine/stamp.ps1`) changed and re-runs `machine/install.ps1`. A setting changed only on the computer is lost with the computer.
- **Local setup follows the repository, automatically** (owner, on Aqeel-Automate, 2026-11-20, working on a laptop and a desktop: «اي تعديل مطلوب من جهاز ثاني او جلسة اخرى تصير بشكل اوتوماتيكي عند بدء الجلسة»). A project that runs on the owner's computer and needs anything beyond the pulled code (packages, a local config file kept out of git, a background task, local state) has a «Session start on the owner's computer» section in its `CLAUDE.md`, best a single script that can run again harmlessly. The agent runs it at the start of every local session, on every computer, before the task and without asking, and says in one line what it changed. When a session changes something every computer needs (a local config value, a renamed key, a new background task, state to reset), it puts that change into the repository (the config template, the script) in the same commit, never into steps for the owner to do by hand on the other computer. The only things left to the owner are a secret that is not on that computer yet and a sign-in.
- No secret goes into `machine/`: keys and sign-ins stay in the computer's own stores (`gh auth login`, the credential manager).

## Best practices

`best-practices.md` in the master holds solutions built in one project that the owner praised or asked to keep, written so any project can rebuild them. Read it from the master clone you made for the session check.

- **Reuse:** when a task asks for something close to an entry, build it from the entry and say so in the delivery.
- **Suggest:** when a task's context fits an entry the owner did not ask for, propose it in one line with a recommendation. Build it only if they agree.
- **Add:** when the owner asks to add something to the best practices, add it to the master's `best-practices.md` on its `main` (bump `VERSION`, add a line to `CHANGELOG.md`) in the same session, written for any stack: what it is, why, how it works, the checks, and where it lives today. When the owner only praises something, ask in one line whether to add it.
- **Keep every entry current** (owner, 2026-10-14: «أيّ شيء في best practices يتمّ تحديثه في أيّ جلسة لازم يتحدّث في مشروع الحوكمة، وعند فتح مشروع آخر يتضمّن ذلك يتمّ اقتراح التغييرات للمستخدم»). When a session in any project changes how an entry works, or the owner asks there for a variation of it, update the entry in the master in that same session: add the change as a new numbered part of the entry, update the entry's «Implemented in» table for that project, bump `VERSION` and add a line to `CHANGELOG.md`. An entry that exists only in a project's code is not current.
- **Propose on session start.** After the governance check, read `best-practices.md`. For every entry whose «Implemented in» table lists this project, compare the parts the project has with the entry's parts. Propose each missing part to the owner in one line with a recommendation, before starting the task, and build only what they approve. A part the owner declines is marked declined in the table so it is not proposed again.

## Changing a rule

The earlier account-wide master (`MASTER_SPEC.md` and the per-project `GOVERNANCE.md`, legal copy once in `projects-release-hub`) is retired by owner decision (2026-10-03). Delete those files wherever they still exist and remove references to them; the `master-governance` repository is the only master. Before deleting a project's `GOVERNANCE.md`, carry the rules only it holds into the project's `CLAUDE.md`.

Governance has one source of truth: [`github.com/muhammedalradi-hue/master-governance`](https://github.com/muhammedalradi-hue/master-governance). Every connected project carries one managed copy, `governance/CLAUDE.md`, stamped on its first line with the master version it was last updated to. (Before 2.0.0 the copy also included `.gemini/` and the stamp was on the first line of `.gemini/config.yaml`.) The master's `CHANGELOG.md` is the record of every version.

A change to the master stays in the master. It is committed straight to the master's `main` with `VERSION` bumped and a line added to `CHANGELOG.md`, and that is the end of it: no other project is edited and no sync pull requests are opened, whether the change was made in the master directly or came from a project. Each project picks it up in its own next session.

- **Check at the start of every session.** In a connected project, before starting the owner's task, compare the project with the master: use the master clone, brought up to date first (`git -C <master clone> pull --ff-only`; the owner works from several computers, and a clone left behind on one of them made a current project look «ahead» on 2026-11-29; `check.sh` and `sync.sh` now pull it themselves), or clone it (a shallow clone is enough), and run `<master clone>/scripts/check.sh <project path>` (the scripts live in the master clone, not in the project). It prints `up to date`, or the two versions and the `CHANGELOG.md` entries the project is missing. Check once per session. If the master cannot be reached, say so in one line and carry on.
- **Behind the master: update it first, without asking** (owner's instruction, 2026-10-05: «في كل جلسة لأيّ مشروع… لازم تحدّث الـgovernance حقّه بالبداية»). Before starting the owner's task, run `<master clone>/scripts/sync.sh <project path>` and ship the update alone, separate from the task's work, through the project's normal path (its own pull request, or the branch its `CLAUDE.md` names). Then tell the owner in one or two lines: the old version, the new one, and what changed. Ask first only when a change clashes with the project's own rules or an open pull request already touches the managed files, and say why. Update this project only, never another one.
  - **Coming from before 2.0.0:** `sync.sh` reports a stale `.gemini/`. Move any real rules from the project section of `.gemini/styleguide.md` into the project's `CLAUDE.md`, then delete `.gemini/` in the same update.
- **Upstream sources: tell the owner, propose, never adopt alone** (owner, 2026-10-22: «أي تحديث مستقبلاً لازم تعلمني وتقترح لي»). Some rules come from outside repositories, listed with the commit they were taken at in the master's `upstreams.md` (today: `taste-skill`). After the governance check, run `<master clone>/scripts/upstream.sh`; it changes nothing and prints `up to date` or what each source changed since its «Seen» commit. When a source has moved, tell the owner before the task, in a few lines: what changed, what it would change in our rules or projects, and your recommendation for each part. Then, on the master's `main`, move that source's «Seen» commit in `upstreams.md` and list the parts waiting for an answer, so no other session proposes them again. Adopt only what the owner approves: update the copy and the rules in the master (bump `VERSION`, a line in `CHANGELOG.md`), move the «Pinned» commit, and mark the declined parts there.
- **A problem worth a rule.** When something goes wrong during development and a rule would prevent it next time, do not add the rule on your own. Ask the owner: "This happened; shall I record it as a rule for every project?" Only if they say yes, change it in `master-governance` on its `main`, bump `VERSION`, add a line to `CHANGELOG.md`. Stop there: every project, this one included, updates through its own session check (this one now if the owner asks).
- **Changed in a project first.** If a governance file was edited inside a project (its header says it is managed), port the edit to the master the same way, and stop there too. Never leave the master behind the projects.
- **Project-only rules** go in the project's `CLAUDE.md`, which the sync never touches.
- **Every repository in the owner's account is governed**, whether or not it is already in `projects.md`. A repository not connected yet is connected when the owner agrees (clone the master, run `scripts/sync.sh <project path>`, add it to `projects.md`); an agent that notices one tells the owner. Only a repository the owner has explicitly excluded in `projects.md` stays out.
