// أنواع بيانات الملف الشخصي وتصنيف حقول النماذج محليًا.
// يُصنَّف الحقل أولًا بخاصية autocomplete، ثم بالكلمات المفتاحية في وصفه
// (label وname وid وplaceholder)، ثم بشكل القيمة إن وُجدت. ما يبقى غامضًا
// يُرسل وصفه وحده (بلا قيمة) إلى Gemini.

(() => {
  "use strict";

  // الترتيب هو ترتيب العرض في الإعدادات.
  const KINDS = [
    ["fullName", "الاسم الكامل"],
    ["givenName", "الاسم الأول"],
    ["fatherName", "اسم الأب"],
    ["familyName", "اسم العائلة"],
    ["fullNameEn", "الاسم بالإنجليزية"],
    ["email", "الإيميل"],
    ["phone", "الجوال"],
    ["birthDate", "تاريخ الميلاد"],
    ["gender", "الجنس"],
    ["nationality", "الجنسية"],
    ["nationalId", "رقم الهوية"],
    ["passportNumber", "رقم الجواز"],
    ["passportExpiry", "انتهاء الجواز"],
    ["address", "العنوان"],
    ["city", "المدينة"],
    ["region", "المنطقة"],
    ["postalCode", "الرمز البريدي"],
    ["country", "الدولة"],
    ["organization", "جهة العمل"],
    ["jobTitle", "المسمى الوظيفي"],
    ["website", "الموقع الإلكتروني"],
    ["other", "أخرى"],
  ];
  const KIND_LABELS = Object.fromEntries(KINDS);
  const KIND_IDS = KINDS.map(([k]) => k);

  // autocomplete القياسي إلى أنواعنا. ما ليس هنا (كلمات المرور، البطاقات،
  // رموز التحقق) لا يُلتقط ولا يُملأ أبدًا.
  const AUTOCOMPLETE = {
    name: "fullName",
    "given-name": "givenName",
    "additional-name": "fatherName",
    "family-name": "familyName",
    email: "email",
    tel: "phone",
    "tel-national": "phone",
    bday: "birthDate",
    sex: "gender",
    "street-address": "address",
    "address-line1": "address",
    "address-level2": "city",
    "address-level1": "region",
    "postal-code": "postalCode",
    country: "country",
    "country-name": "country",
    organization: "organization",
    "organization-title": "jobTitle",
    url: "website",
  };

  const NEVER_AUTOCOMPLETE = /^(cc-|new-password|current-password|one-time-code|username|transaction-)/;
  const NEVER_WORDS = /password|passwd|كلمة\s*(ال)?(سر|مرور)|رمز\s*التحقق|otp|cvv|cvc|card\s*number|رقم\s*البطاقة|iban|captcha/i;

  // الأكثر تحديدًا أولًا: «اسم الأب» قبل «الاسم»، و«انتهاء الجواز» قبل «الجواز».
  const WORDS = [
    ["passportExpiry", /passport.*(expir|valid)|(expir|valid).*passport|انتهاء\s*(صلاحية\s*)?الجواز|صلاحية\s*الجواز/i],
    ["passportNumber", /passport|جواز/i],
    ["nationalId", /national.?id|iqama|id.?number|civil.?id|هوية|إقامة|اقامة|السجل\s*المدني/i],
    ["fatherName", /father|middle.?name|second.?name|اسم\s*الأب|اسم\s*الاب|الاسم\s*الثاني/i],
    ["familyName", /family|last.?name|surname|lname|اسم\s*العائلة|العائلة|اللقب/i],
    ["givenName", /first.?name|given|fname|الاسم\s*الأول|الاسم\s*الاول/i],
    ["fullNameEn", /(name).*(english|en\b)|الاسم\s*(بالإنجليزي|بالانجليزي|باللغة\s*الإنجليزية)/i],
    ["email", /e-?mail|بريد|إيميل|ايميل/i],
    ["phone", /phone|mobile|tel\b|cell|whats|جوال|هاتف|الجوال|موبايل|رقم\s*التواصل/i],
    ["birthDate", /birth|dob|bday|ميلاد/i],
    ["gender", /gender|\bsex\b|الجنس/i],
    ["nationality", /nationality|citizenship|الجنسية/i],
    ["postalCode", /zip|postal|postcode|الرمز\s*البريدي/i],
    ["city", /city|town|المدينة/i],
    ["region", /region|state|province|المنطقة|المحافظة/i],
    ["country", /country|الدولة|البلد/i],
    ["address", /address|street|العنوان|الحي|الشارع/i],
    ["organization", /company|organi[sz]ation|employer|جهة\s*العمل|الشركة|المنشأة/i],
    ["jobTitle", /job|title|position|occupation|المسمى|الوظيفة|المهنة/i],
    ["website", /website|homepage|url|الموقع\s*الإلكتروني/i],
    ["fullName", /full.?name|^name$|your.?name|\bname\b|الاسم\s*(الكامل|الثلاثي|الرباعي)|^الاسم$|الاسم/i],
  ];

  // حقول نصها يُكتب ولا يُنقل من الملف (نبذة، سبب الطلب…).
  const GENERATE_WORDS = /about|bio|summary|cover|motivation|reason|why|describe|message|comment|نبذة|سبب|لماذا|وصف|رسالة|ملاحظات|تحدث\s*عن|اكتب\s*عن/i;

  function describe(f) {
    return [f.label, f.name, f.id, f.placeholder, f.aria].filter(Boolean).join(" | ");
  }

  function byValue(v) {
    const s = String(v || "").trim();
    if (!s) return null;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return "email";
    if (/^\+?[\d\s()-]{8,16}$/.test(s) && /^(\+|00|05|9665)/.test(s.replace(/\s/g, ""))) return "phone";
    if (/^https?:\/\//i.test(s)) return "website";
    return null;
  }

  // يعيد { kind, sure, generate, never }
  function classifyLocal(f) {
    const text = describe(f);
    const ac = String(f.autocomplete || "")
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => !/^(section-|shipping|billing|home|work|mobile|fax|pager|on|off)$/.test(t) && !t.startsWith("section-"))
      .pop();
    if ((ac && NEVER_AUTOCOMPLETE.test(ac)) || f.type === "password" || NEVER_WORDS.test(text)) return { never: true };
    if (ac && AUTOCOMPLETE[ac]) return { kind: AUTOCOMPLETE[ac], sure: true };
    if (f.type === "email") return { kind: "email", sure: true };
    if (f.type === "tel") return { kind: "phone", sure: true };
    if (f.type === "url") return { kind: "website", sure: true };
    for (const [kind, re] of WORDS) {
      if (re.test(text)) return { kind, sure: true };
    }
    if (f.type === "date" && /ميلاد|birth/i.test(text)) return { kind: "birthDate", sure: true };
    if ((f.tag === "textarea" || f.multiline) && GENERATE_WORDS.test(text)) return { generate: true, sure: true };
    const v = byValue(f.value);
    if (v) return { kind: v, sure: true };
    return { sure: false };
  }

  // يطابق نصًا بخيار من قائمة: الاسم أو القيمة، بلا فرق بين الأحرف والهمزات.
  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/[ً-ْ]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  }

  const SYNONYMS = [
    ["ذكر", "male", "m", "man"],
    ["انثى", "female", "f", "woman"],
    ["السعوديه", "saudi arabia", "sa", "ksa", "سعودي", "saudi", "المملكه العربيه السعوديه"],
  ];

  function matchOption(value, options) {
    const v = norm(value);
    if (!v || !options?.length) return -1;
    const group = SYNONYMS.find((g) => g.includes(v)) || [v];
    let best = -1;
    for (let i = 0; i < options.length; i++) {
      const t = norm(options[i].text);
      const ov = norm(options[i].value);
      if (group.includes(t) || group.includes(ov)) return i;
      if (best < 0 && t && (t.includes(v) || (v.includes(t) && t.length > 2))) best = i;
    }
    return best;
  }

  globalThis.MangoClassify = { KINDS, KIND_LABELS, KIND_IDS, classifyLocal, describe, matchOption, norm };
})();
