# سياسة الخصوصية: Mango Tools

<div dir="rtl">

آخر تحديث: 6 ديسمبر 2026

Mango Tools إضافة لمتصفح Chrome، وهي لا تجمع أي بيانات عنك. ليس لها خادم، ولا يصلنا منها شيء.

## ما يُحفظ في متصفحك

- **في مزامنة Chrome** (`chrome.storage.sync`): المواقع التي تختار تشغيل إصلاح RTL عليها دائمًا، ولغة الإملاء، وبيانات ملفك الشخصي للملء (الاسم، الإيميل، الجوال، العنوان… ما تحفظه أنت فقط). تنتقل هذه بين أجهزتك عبر حساب Google المسجّل في Chrome إن كانت المزامنة مفعّلة، كما تنتقل إشاراتك المرجعية، ولا تصل إلينا.
- **على هذا الجهاز فقط** (`chrome.storage.local`): مفتاح Gemini. لا يتزامن.

لا يُحفظ شيء في الملف الشخصي إلا بعد أن تراجعه وتضغط «حفظ»، أو تضيفه بنفسك من الإعدادات، وتستطيع تعديله وحذفه في أي وقت. وتُحذف البيانات كلها عند إزالة الإضافة.

## الإملاء

حين تبدأ الإملاء بنفسك، تسجّل الإضافة صوتك حتى توقفه. بعدها يُرسل التسجيل من متصفحك مباشرة إلى Google Gemini (`generativelanguage.googleapis.com`) بمفتاحك أنت، ويعود منه النص المكتوب.

- لا يمر التسجيل بأي خادم لنا.
- لا يُحفظ التسجيل بعد عودة النص.
- لا يُسجَّل شيء إلا حين تبدأ الإملاء.
- تعامل Google مع التسجيل تحكمه [شروط Gemini API](https://ai.google.dev/gemini-api/terms) و[سياسة خصوصية Google](https://policies.google.com/privacy).

## الالتقاط السحري والملء السحري

يعملان على الصفحة التي تطلبهما فيها فقط، وبمفتاح Gemini الخاص بك.

- **الالتقاط:** تقرأ الإضافة الحقول المعبّأة في الصفحة وتصنّفها على جهازك. الحقل الذي لا يتضح نوعه يُرسل **وصفه فقط** (اسمه وعنوانه ونصه الإرشادي) إلى Google Gemini، **بلا قيمته**. لا تُقرأ حقول كلمات المرور ولا البطاقات ولا رموز التحقق.
- **الملء:** يُرسل إلى Gemini وصف الحقول الفارغة وأسماء أنواع بياناتك (مثل «الإيميل»)، **بلا أي قيمة**. القيم تُكتب في الصفحة من جهازك ولا تخرج منه في هذه الخطوة. ولا تضغط الإضافة زر الإرسال أبدًا.
- **كتابة نص لحقل** (نبذة، سبب الطلب): لا تحدث إلا حين تضغط «اكتب» بنفسك، ويُرسل معها عنوان الصفحة ووصف الحقل والفكرة التي تكتبها، ولا شيء من ملفك الشخصي.

## إصلاح RTL وحفظ PDF

يعملان داخل متصفحك بالكامل، على الصفحة التي تطلب ذلك فيها فقط. ولا يُرسل شيء من الصفحة إلى أي جهة.

## ما لا نفعله

- لا نجمع سجل التصفح، ولا محتوى الصفحات، ولا أي بيانات شخصية، وليس لنا خادم تصل إليه بياناتك.
- لا نبيع البيانات ولا نشاركها، ولا نستعملها للإعلانات.

## التواصل

للأسئلة: [github.com/muhammedalradi-hue/RTL-Chrome-extension/issues](https://github.com/muhammedalradi-hue/RTL-Chrome-extension/issues)

</div>

---

# Privacy policy: Mango Tools

Last updated: December 6, 2026

Mango Tools is a Chrome extension that collects no data about you. It has no server, and nothing from it reaches us.

## Stored in your browser

- **In Chrome sync** (`chrome.storage.sync`): the sites you choose to always run the RTL fix on, your dictation language, and your form-fill profile (name, email, phone, address… only what you save). If Chrome sync is on, these follow you across your devices through the Google account signed in to Chrome, like your bookmarks. They never reach us.
- **On this device only** (`chrome.storage.local`): your Gemini API key. It does not sync.

Nothing is saved to the profile until you review it and press Save, or add it yourself in the settings, and you can edit or delete it at any time. All of it is deleted when you remove the extension.

## Dictation

When you start dictation yourself, the extension records your voice until you stop it. The recording is then sent directly from your browser to Google Gemini (`generativelanguage.googleapis.com`) with your own API key, and the transcribed text comes back.

- The recording never passes through any server of ours.
- The recording is not kept after the text comes back.
- Nothing is recorded unless you start dictation.
- Google's handling of the recording is governed by the [Gemini API terms](https://ai.google.dev/gemini-api/terms) and the [Google Privacy Policy](https://policies.google.com/privacy).

## Magic capture and magic fill

Both run only on the page you use them on, with your own Gemini API key.

- **Capture:** the extension reads the filled fields on the page and classifies them on your device. A field whose type is unclear has **only its description** (name, label, placeholder) sent to Google Gemini, **never its value**. Password, card and verification-code fields are never read.
- **Fill:** the descriptions of the empty fields and the names of your data types (such as "email") are sent to Gemini, **with no values**. The values are written into the page from your device and do not leave it in this step. The extension never presses a submit button.
- **Writing text for a field** (a bio, a reason for applying) happens only when you press "Write" yourself; the page title, the field's description and the idea you type are sent, and nothing from your profile.

## RTL fix and PDF export

Both run entirely inside your browser, only on the page you use them on. Nothing from the page is sent anywhere.

## What we do not do

- We do not collect browsing history, page content or any personal data.
- We do not sell or share data, or use it for advertising.

## Contact

Questions: [github.com/muhammedalradi-hue/RTL-Chrome-extension/issues](https://github.com/muhammedalradi-hue/RTL-Chrome-extension/issues)
