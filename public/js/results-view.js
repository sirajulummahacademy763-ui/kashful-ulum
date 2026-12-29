// Result sheets: subject lists, score maths and drawing. No Firebase in this file, so it can be tested on its own.
import { gregorian, hijri } from "./cert.js";

// Small DOM helper (text only, so names typed by users can never inject HTML).
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const k of kids.flat(Infinity)) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}

const S = (en, ar) => ({ en, ar });
const PRIMARY = [S("Q. Memorization", "تحفيظ القرآن"), S("Q. Explanation", "تفسير"), S("Q. Knowledge", "علوم القرآن"), S("Q. Tajweed (Melioration)", "التجويد"),
  S("Jurisprudence", "الفقه"), S("Hadith", "الحديث"), S("History", "التاريخ"), S("Theology", "التوحيد"), S("Arabic Syntax", "النحو"), S("Morphology", "الصرف"),
  S("Writing & Dictation", "الخط والإملاء"), S("Perusal", "المطالعة"), S("Poem", "المحفوظة"), S("Moral Science", "الأخلاق"), S("Mathematics", "الرياضيات"),
  S("Research", "البحث"), S("Sermonizing", "الوعظ والإرشاد"), S("Arabic Language", "اللغة العربية"), S("Arabic Reading", "القراءة"), S("Etiquette", "الأدب"),
  S("Arabic Practical", "التدريبات"), S("Translation", "الترجمة")];
const JUNIOR = [S("Q. Memorization", "تحفيظ القرآن"), S("Q. Science", "علوم القرآن"), S("Q. Explanation", "تفسير"), S("Q. Tajweed (Melioration)", "التجويد"),
  S("Jurisprudence", "الفقه"), S("Hadith", "الحديث"), S("Principle of Hadith", "علم المصطلح"), S("Theology", "التوحيد"), S("Principle of Q. Exp.", "أصول التفسير"),
  S("Islamic History", "التاريخ"), S("Islamic Civic", "الثقافة الإسلامية"), S("Moral Science", "الأخلاق"), S("Sermonizing", "وعظ والإرشاد"), S("Arabic Syntax", "النحو"),
  S("Morphology", "الصرف"), S("Arabic Composition", "الإنشاء"), S("Arabic Language", "اللغة العربية"), S("Geography", "الجغرافيا"), S("Expression", "النصوص"),
  S("Research", "البحث"), S("Translation", "الترجمة"), S("Element of Language", "قواعد اللغة"),
  S("Mathematics", "الرياضيات"), S("English Language", "اللغة الإنجليزية"), S("General Studies", "الدراسات العامة")];
const SENIOR = [S("Q. Memorization", "تحفيظ القرآن"), S("Q. Explanation", "تفسير"), S("Q. Knowledge", "علوم القرآن"), S("Sermonizing", "الدعوة"), S("Theology", "التوحيد"),
  S("Principle of Hadith", "علم المصطلح"), S("Jurisprudence", "الفقه"), S("Principle of Jurist", "أصول الفقه"), S("Principle of Q. Exp.", "أصول التفسير"),
  S("Q. Tajweed (Melioration)", "التجويد"), S("Government", "الحكومة"), S("Health Education", "الصحة والعلوم"), S("Arabic Syntax", "النحو"), S("Morphology", "الصرف"),
  S("Eloquence", "البلاغة"), S("Speech Logic", "المنطق"), S("Expression", "النصوص"), S("Literature", "الأدب"), S("Knowledge of Heritance", "علم الفرائض"),
  S("Music & Lyric", "العروض والقافية"), S("Research & Method", "البحث وأصوله"), S("History", "التاريخ"), S("Hadith", "الحديث"), S("Arabic Language", "اللغة العربية"),
  S("Translation", "الترجمة"), S("Literature (English)", "الأدب الإنجليزي"), S("English Language", "اللغة الإنجليزية"), S("Yoruba Language", "اللغة اليوربية"),
  S("Government", "الحكومة"), S("Economics", "الاقتصاد"), S("Computer", "الحاسوب"), S("Mathematics", "الرياضيات"), S("Civic Education", "التربية المدنية")];

const KG = [S("Qur'an Memorization", "تحفيظ القرآن"), S("Theology", "التوحيد"), S("Arabic Reading", "القراءة"), S("Composition", "الكتابة"), S("Jurisprudence", "الفقه"),
  S("Writing & Dictation", "الخط والإملاء"), S("Moral (Adab)", "الأدب"), S("Poem", "المحفوظة"), S("Language", "اللغة"), S("Hadith", "الحديث"),
  S("English Language", "اللغة الإنجليزية"), S("Mathematics", "الرياضيات"), S("Islamic Subject", "المواد الإسلامية"), S("General Subject", "المواد العامة"), S("Punctuality", "الحضور")];

// Only these levels have result sheets. Senior sheets let the teacher add or remove a subject for one student.
export const RESULT_LEVELS = {
  kg:      { label: "Kindergarten (Rawdatul Atfal)", abbr: "R.A", titleEn: "Nursery (Rawdatul Atfal) Section", titleAr: "كشف درجات قسم روضة الأطفال",
    classes: ["Nursery 1", "Nursery 2", "Nursery 3"], subjects: KG, editable: false, statement: null },
  primary: { label: "Primary", abbr: "P.A.I.S", titleEn: "Primary Arabic & Islamic Studies Section", titleAr: "كشف درجات القسم الابتدائي",
    classes: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"], subjects: PRIMARY, editable: false,
    statement: { en: "PRIMARY LEVEL", ar: "كشف نتائج الامتحان للمرحلة الابتدائية" } },
  junior:  { label: "Junior (JSS)", abbr: "J.A.I.S", titleEn: "Junior Arabic & Islamic Studies Section", titleAr: "كشف درجات القسم الإعدادي",
    classes: ["JSS 1", "JSS 2", "JSS 3"], subjects: JUNIOR, editable: false,
    statement: { en: "JUNIOR SECONDARY LEVEL", ar: "كشف نتائج الامتحان للمرحلة الإعدادية" } },
  senior:  { label: "Senior (SSS)", abbr: "S.A.I.S", titleEn: "Senior Arabic & Islamic Studies Section", titleAr: "كشف درجات القسم التوجيهي",
    classes: ["SSS 1", "SSS 2", "SSS 3"], subjects: SENIOR, editable: true,
    statement: { en: "SENIOR SECONDARY LEVEL", ar: "كشف نتائج الامتحان للمرحلة الثانوية" } },
};
export const freshSubjects = (level) => RESULT_LEVELS[level].subjects.map((s) => ({ ...s, test: "", exam: "" }));
export const SEMESTERS = ["First Semester", "Second Semester"];
export const SEMESTERS_AR = { "First Semester": "الفصل الأول", "Second Semester": "الفصل الثاني" };

// Every subject is marked out of 100 (test + exam). Pass mark 50. Change here if the College changes them.
export const MAX = 100, PASS = 50;
// Overall grade from the percentage.
export const GRADE_SCALE = [[75, "Distinction", "ممتاز"], [65, "Very Good", "جيد جداً"], [50, "Good", "جيد"], [0, "Fail", "راسب"]];
const num = (v) => (v === "" || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));
const round = (n) => Math.round(n * 100) / 100;

// The website adds the test and exam scores to get each subject's score.
export function calc(r) {
  const rows = (r.subjects || []).map((s) => {
    const t = num(s.test), e = num(s.exam);
    return { ...s, t, e, got: t === null && e === null ? null : round((t || 0) + (e || 0)) };
  });
  const total = round(rows.reduce((a, x) => a + (x.got || 0), 0));
  const max = rows.length * MAX;
  const pct = max ? round((total / max) * 100) : 0;
  const g = GRADE_SCALE.find(([min]) => pct >= min);
  return { rows, total, max, passTotal: rows.length * PASS, pct, grade: { en: g[1], ar: g[2] }, passed: pct >= 50 };
}

const STM_CSS = `
.stm,.stm *{box-sizing:border-box}
.stm{position:relative;width:794px;height:1123px;background:#fff;color:#14213d;font-family:'EB Garamond','Cormorant Garamond',Georgia,serif;padding:26px 40px 28px;overflow:hidden;margin:0 auto}
.stm .frame{position:absolute;inset:12px;border:3px double #12294d;pointer-events:none}
.stm .frame2{position:absolute;inset:20px;border:1px solid #b08a2e;pointer-events:none}
.stm .ar{font-family:Amiri,serif}
.stm .hd{text-align:center}
.stm .nm{font-family:Cinzel,serif;font-weight:700;font-size:29px;letter-spacing:.04em;color:#12294d;line-height:1.1;margin-top:2px}
.stm .sub{font-size:12px;letter-spacing:.07em;font-weight:600;color:#34476e;margin-top:4px}
.stm .adr{font-size:11.5px;font-style:italic;color:#4b5b7c;margin-top:2px}
.stm .rule{height:0;border-top:1.5px solid #12294d;border-bottom:1px solid #b08a2e;margin:8px 0 6px;padding-top:2px}
.stm .t1{font-family:'Aref Ruqaa',serif;font-weight:700;font-size:22px;color:#12294d;line-height:1.4}
.stm .t2{font-family:Cinzel,serif;font-weight:700;font-size:17px;letter-spacing:.06em;color:#7a1f2b;margin-top:0}
.stm .info{display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 20px;margin:8px 0 7px;font-size:12.5px}.stm .info .w{grid-column:1/-1}
.stm .info div{display:flex;gap:6px;align-items:baseline;border-bottom:1px solid #9aa6bd;padding:2px 0;min-width:0}
.stm .info b{font-weight:700;color:#12294d;white-space:nowrap}
.stm .info span.v{flex:1;text-align:center;font-weight:600;min-width:0}
.stm .info .a{font-family:Amiri,serif;font-size:14px;color:#12294d;white-space:nowrap}
.stm table{width:100%;border-collapse:collapse;table-layout:fixed}
.stm th{background:#12294d;color:#fff;font-size:11px;letter-spacing:.04em;padding:3px 2px;border:1px solid #12294d;font-weight:600;line-height:1.15}
.stm td{border:1px solid #9aa6bd;padding:0 5px;text-align:center;height:var(--rh);line-height:1}
.stm td.sj{text-align:left;font-weight:600}.stm td.ja{text-align:right;font-family:Amiri,serif;color:#12294d}
.stm tr:nth-child(even) td{background:#f3f5fa}
.stm td.tt{font-weight:700}
.stm tr.tot td{background:#e8eefb!important;font-weight:700;border-top:2px solid #12294d}
.stm .sum{display:grid;grid-template-columns:repeat(5,1fr);border:1.5px solid #12294d;margin-top:8px}
.stm .sum div{padding:4px 6px;text-align:center;border-right:1px solid #9aa6bd}.stm .sum div:last-child{border-right:0}
.stm .sum small{display:block;font-size:10.5px;letter-spacing:.06em;color:#4b5b7c;font-weight:600}
.stm .sum b{font-size:15px;color:#12294d}
.stm .sg{display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px;gap:10px}
.stm .sg .s{width:200px;text-align:center;font-size:12px}
.stm .sg .ln{position:relative;height:38px;border-bottom:1.5px solid #12294d}
.stm .sg .ln img{position:absolute;left:50%;bottom:2px;transform:translateX(-50%);height:40px}
.stm .sg .ar{font-size:14px;color:#12294d;font-weight:700}
.stm .ft{display:flex;justify-content:space-between;font-size:11.5px;color:#34476e;position:absolute;left:40px;right:40px;bottom:36px}.stm .ft.n{bottom:23px}
`;
const CSS = `
.rs,.rs *{box-sizing:border-box}
.rs{width:100%;max-width:760px;margin:0 auto;background:#eef1f6;padding:22px 18px 26px;font-family:Cairo,'Segoe UI',system-ui,sans-serif;color:#14213d;border-radius:12px}
.rs .card{background:#fff;border-radius:16px;box-shadow:0 6px 22px rgba(20,40,90,.10);padding:24px 22px;margin-bottom:20px}
.rs .ar{font-family:Amiri,Cairo,serif}
.rs .head{display:grid;grid-template-columns:1fr 120px 1fr;align-items:center;gap:10px}
.rs .ir{display:grid;grid-template-columns:1fr 1.4fr 1fr;align-items:center;gap:8px;padding:9px 4px;border-bottom:1px solid #eef1f6;font-size:15px}
.rs .il{color:#4b5b7c;font-weight:600}.rs .il.ar{text-align:right;font-size:17px}.rs .iv{text-align:center;font-weight:700;font-size:16px;word-break:break-word}
.rs .h2{text-align:center;font-size:22px;font-weight:700;color:#0b3a94;margin-bottom:10px}
.rs .th,.rs .r{display:grid;grid-template-columns:30px minmax(0,1fr) 50px 50px 64px 48px 64px;align-items:center}
.rs .th{background:#0b3a94;color:#fff;font-weight:700;font-size:11.5px;text-align:center;border-radius:10px 10px 0 0}
.rs .th div{padding:8px 2px;line-height:1.25}
.rs .r{font-size:14px;border-bottom:1px solid #e3e7ef;break-inside:avoid}
.rs .r .n{text-align:center;color:#7a879f;font-size:12px}
.rs .r .s{display:flex;justify-content:space-between;gap:8px;padding:7px 8px;min-width:0}
.rs .r .s .ar{font-size:16px;color:#0b3a94;font-weight:700;text-align:right}
.rs .r .c{text-align:center;color:#4b5b7c}.rs .r .o{font-weight:700;font-size:15px}
.rs .two{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:20px}
.rs .box{border:1px solid #d9deea;border-radius:10px;padding:10px 14px;display:flex;justify-content:space-between;gap:8px;font-size:14px}
.rs .sigs{display:flex;justify-content:space-between;align-items:flex-end;margin-top:26px;gap:8px}
.rs .sig{display:flex;flex-direction:column;align-items:center;width:200px;text-align:center}
.rs .note{margin-top:22px;background:#f6f8fc;border-radius:10px;padding:12px 16px;text-align:center;font-size:13px;color:#34476e;line-height:1.55}
.rs .iw{display:block}
.rsp{max-width:none!important;padding:0!important;background:#fff!important;border-radius:0!important}
.rsp .card{box-shadow:none;border:1px solid #c9d1e3;border-radius:8px;padding:10px 14px;margin-bottom:8px}
.rsp .head{grid-template-columns:1fr 90px 1fr}.rsp .head img{width:90px!important;height:60px!important}
.rsp .head .nmen{font-size:14px!important}
.rsp .h2{display:none}
.rsp .iw{display:grid;grid-template-columns:1fr 1fr;gap:0 22px}.rsp .iw .w{grid-column:1/-1}
.rsp .ir{padding:2px 2px;font-size:12px;grid-template-columns:1fr 1.5fr 1fr}.rsp .iv{font-size:13px}.rsp .il.ar{font-size:14px}
.rsp .th{font-size:10.5px}.rsp .th div{padding:3px 2px}
.rsp .r{height:var(--rh);font-size:12px}.rsp .r .s{padding:0 8px;align-items:center;line-height:1}.rsp .r .s .ar{font-size:var(--af);line-height:1}.rsp .r .o{font-size:13px}
.rsp .two{margin-top:6px}.rsp .box{padding:5px 10px;font-size:12px}
.rsp .sigs{margin-top:2px}.rsp .sig{width:170px}.rsp .sig>div:first-child{height:36px!important}.rsp .sigs img{max-height:36px}.rsp .sigs>img{width:110px!important;height:56px!important}
.rsp .note{margin-top:4px;padding:4px 12px;font-size:10.5px;line-height:1.35}.rsp .note .ar{font-size:12.5px!important}
.rsfb{max-width:none!important;padding:0!important;background:#fff!important;border-radius:0!important}
.rsfb .pg{width:733px;height:1055px;overflow:hidden;break-after:page;display:flex;flex-direction:column;gap:8px}
.rsfb .pg:last-child{break-after:auto}
.rsfb .card{box-shadow:none;border:1px solid #c9d1e3;border-radius:12px;margin-bottom:0;padding:14px 18px}
.rsfb .ribbon{display:none}
.rsfb .iw{display:grid;grid-template-columns:1fr 1fr;gap:0 24px}.rsfb .iw .w{grid-column:1/-1}
.rsfb .ir{padding:5px 2px;font-size:13px;grid-template-columns:1fr 1.5fr 1fr}.rsfb .h2{font-size:19px;margin-bottom:6px}.rsfb .h2.sm{font-size:16px;margin-top:14px}
.rsfb .r{height:var(--rh);font-size:13.5px}.rsfb .r .s{align-items:center;line-height:1}.rsfb .r .s .ar{font-size:var(--af);line-height:1}.rsfb .r .o{font-size:14px}
.rsfb .sumgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.rsfb .tile{border:1px solid #d9deea;border-radius:14px;padding:12px 6px;text-align:center;background:#f6f8fc}.rsfb .tile small{display:block;font-size:11px;color:#4b5b7c;font-weight:600}.rsfb .tile b{font-size:21px}
.rsfb table.key{width:100%;border-collapse:collapse;font-size:13px}.rsfb table.key td{border:1px solid #d9deea;padding:5px 10px;text-align:center}.rsfb table.key td.ar{font-size:16px;color:#0b3a94}
.rsfb .runhead{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;font-size:13px}
.rsfb .sigs{margin-top:0}.rsfb .note{margin-top:8px;font-size:12px}.rsfb .tile{padding:8px 6px}.rsfb .h2.sm{margin-top:8px}
.rsp .vnote{display:none}.rsp .tcap2{margin-top:6px!important;font-size:14px!important}.rsp .hr{margin:6px 0 6px!important}
.rs .ribbon{background:#fff3cf;color:#5c4300;font-weight:700;text-align:center;border-radius:10px;padding:8px;margin-bottom:16px;font-size:14px}
@media (max-width:560px){.rs .head{grid-template-columns:1fr;text-align:center}.rs .head>div{text-align:center!important}.rs .head img{margin:0 auto}
 .rs .th,.rs .r{grid-template-columns:24px minmax(0,1fr) 38px 38px 50px 40px 50px;font-size:12px}.rs .r .s .ar{font-size:14px}.rs .r .s{flex-direction:column;gap:0}.rs .two{grid-template-columns:1fr}.rs .sigs{flex-wrap:wrap;justify-content:center}}
`;
export function ensureStyle() {
  if (document.getElementById("rsStyle")) return;
  const s = document.createElement("style"); s.id = "rsStyle"; s.textContent = CSS + STM_CSS; document.head.append(s);
  if (!document.getElementById("rsFont")) {
    const l = document.createElement("link"); l.id = "rsFont"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap"; document.head.append(l);
  }
}

const dateText = (iso) => { try { return iso ? gregorian(iso).en : "__ / __ / ____"; } catch { return "__ / __ / ____"; } };
const B = "#0b3a94", O = "#c77700";

// Draws result `r` as a page. published=true shows the Founder's signature and the stamp.
export function sheetNode(r, { assets = "", print = false } = {}) {
  ensureStyle();
  const meta = RESULT_LEVELS[r.level] || RESULT_LEVELS.primary, k = calc(r), published = r.status === "published";
  const info = (en, val, ar, w) => el("div", { class: "ir" + (w ? " w" : "") }, el("span", { class: "il" }, en), el("span", { class: "iv" }, val), el("span", { class: "il ar", lang: "ar", dir: "rtl" }, ar));
  const name = r.nameAr ? `${r.nameEn || ""}  ·  ${r.nameAr}` : (r.nameEn || "");
  const resultText = k.rows.some((x) => x.got === null) ? "—" : k.passed ? "Passed — ناجح" : "Not passed — لم ينجح";
  const rows = k.rows.map((x, i) => el("div", { class: "r", style: `background:${i % 2 ? "#f6f8fc" : "#fff"}` },
    el("div", { class: "n" }, i + 1),
    el("div", { class: "s" }, el("span", {}, x.en), el("span", { class: "ar", lang: "ar", dir: "rtl" }, x.ar)),
    el("div", { class: "c" }, x.t === null ? "—" : x.t), el("div", { class: "c" }, x.e === null ? "—" : x.e),
    el("div", { class: "c" }, MAX), el("div", { class: "c" }, PASS),
    el("div", { class: "c o", style: `color:${x.got !== null && x.got < PASS ? "#b3261e" : "#14213d"}` }, x.got === null ? "—" : x.got)));
  const two = (t, ar) => el("div", { class: "th" }, el("div", {}, "#"), el("div", { style: "text-align:left;padding-left:8px" }, "Subject · المادة"),
    el("div", {}, "Test", el("br"), el("span", { class: "ar", lang: "ar" }, "الاختبار")), el("div", {}, "Exam", el("br"), el("span", { class: "ar", lang: "ar" }, "الامتحان")),
    el("div", {}, "Obtainable", el("br"), el("span", { class: "ar", lang: "ar" }, "العظمى")), el("div", {}, "Pass", el("br"), el("span", { class: "ar", lang: "ar" }, "النجاح")),
    el("div", {}, "Obtained", el("br"), el("span", { class: "ar", lang: "ar" }, "المكتسب")));
  const sig = (img, ar, en, line) => el("div", { class: "sig" },
    el("div", { style: `position:relative;width:100%;height:54px;border-bottom:2px solid ${B}` }, img || ""),
    el("div", { class: "ar", lang: "ar", dir: "rtl", style: `font-weight:700;font-size:16px;margin-top:4px;color:${B}` }, ar),
    el("div", { style: "font-weight:700;font-size:13px" }, en), line ? el("div", { style: "font-size:12px;color:#4b5b7c" }, line) : "");
  const sigImg = el("img", { src: assets + "assets/sig-founder.png", alt: "Founder signature", style: `position:absolute;left:50%;bottom:2px;transform:translateX(-50%);height:44px;visibility:${published ? "visible" : "hidden"}` });
  const stamp = el("img", { src: assets + "assets/stamp.png", alt: "Official school stamp", style: `width:150px;height:76px;object-fit:contain;visibility:${published ? "visible" : "hidden"}` });
  const nrows = k.rows.length, rh = Math.max(13, Math.min(32, Math.floor(540 / (nrows + 1))));
  const sigsEl = el("div", { class: "sigs" }, sig(sigImg, "المؤسس والمالك", "Founder & Proprietor"), stamp, sig(r.teacherSignature ? el("img", { src: r.teacherSignature, alt: "Teacher signature", style: "position:absolute;left:50%;bottom:2px;transform:translateX(-50%);height:44px;max-width:90%;object-fit:contain" }) : null, "توقيع المعلم", "Class Teacher's Signature", r.createdByName || ""));
  const noteEl = el("div", { class: "note" }, "Parents and guardians are kindly asked to praise a child who does well, and to support one who needs more revision.",
    el("div", { class: "ar", lang: "ar", dir: "rtl", style: "font-size:15px;margin-top:2px" }, "يُرجى من أولياء الأمور تشجيع الابن المجتهد، وحثّ من يحتاج إلى مزيد من المراجعة."));
  const card1 = el("div", { class: "card" },
      el("div", { class: "head" },
        el("div", { style: "text-align:left" },
          el("div", { style: `font-family:Cinzel,serif;font-weight:700;font-size:16px;letter-spacing:.03em;color:${B};line-height:1.25` }, "KASHFUL-ULUM COLLEGE"),
          el("div", { style: "font-size:12px;color:#34476e;line-height:1.4;margin-top:4px" }, "For Qur'anic Memorization and Teaching of Arabic & Islamic Studies"),
          el("div", { style: `font-size:12px;color:${O};font-weight:600;margin-top:2px` }, "Offa, Kwara State, Nigeria.")),
        el("img", { src: assets + "assets/logo.jpg", alt: "Kashful Ulum College emblem", style: "width:120px;height:80px;object-fit:contain" }),
        el("div", { lang: "ar", dir: "rtl", style: "text-align:right" },
          el("div", { style: `font-family:'Aref Ruqaa',serif;font-weight:700;font-size:26px;color:${B};line-height:1.35` }, "كلية كشف العلوم"),
          el("div", { class: "ar", style: "font-size:14px;color:#34476e;line-height:1.5" }, "لتحفيظ القرآن ودراسات العربية والإسلامية"),
          el("div", { class: "ar", style: `font-size:14px;color:${O};font-weight:700` }, "أوفا، ولاية كوارا، نيجيريا"))),
      el("div", { class: "tcap2", style: "text-align:center;margin-top:18px;font-weight:700;font-size:17px" }, `Student Report Sheet · ${meta.titleEn}`),
      el("div", { class: "ar", lang: "ar", dir: "rtl", style: `text-align:center;font-size:21px;font-weight:700;color:${B};margin-top:2px` }, meta.titleAr),
      el("div", { class: "hr", style: "height:1px;background:#d9deea;margin:14px 0 16px" }),
      el("div", { class: "h2" }, "Student Information · ", el("span", { class: "ar", lang: "ar" }, "معلومات الطالب")),
      el("div", { class: "iw" }, info("Name", name, "الاسم", true), info("Class", r.className || "", "الصف"),
      info("Semester", r.semester || "", "الفصل الدراسي"), info("Session", r.session || "", "السنة الدراسية"),
      info("No. of students", r.studentsCount || "", "عدد الطلاب"), info("Position", r.position || "", "الترتيب"),
      info("Total score", `${k.total} / ${k.max}`, "المجموع الكلي"), info("Percentage", `${k.pct}%`, "النسبة"),
      info("Grade", k.rows.length ? k.grade.en : "", "التقدير"),
      info("Final result", el("b", { style: `color:${k.passed ? "#1b7a2f" : "#b3261e"}` }, resultText), "النتيجة النهائية", true)),
      el("div", { class: "vnote", style: "text-align:center;color:#8a94a8;font-size:12px;margin-top:12px" }, "This result is valid only with the College stamp and signatures. · هذه النتيجة معتمدة بختم الكلية وتوقيعاتها."));
  const card2 = el("div", { class: "card" },
      el("div", { class: "h2" }, "Result · ", el("span", { class: "ar", lang: "ar" }, "النتيجة")),
      two(), rows,
      el("div", { class: "r", style: "background:#e8eefb;font-weight:700;border-bottom:none;border-radius:0 0 10px 10px" },
        el("div", {}), el("div", { class: "s" }, el("span", {}, "TOTAL"), el("span", { class: "ar", lang: "ar", dir: "rtl" }, "المجموع")),
        el("div", {}), el("div", {}), el("div", { class: "c", style: "color:#14213d" }, k.max), el("div", { class: "c", style: "color:#14213d" }, k.passTotal),
        el("div", { class: "c o", style: `color:${B};font-size:16px` }, k.total)),
      el("div", { class: "two" },
        el("div", { class: "box" }, el("span", {}, el("b", {}, "Holiday begins"), el("br"), el("span", { style: "color:#4b5b7c" }, dateText(r.holidayBegin))), el("span", { class: "ar", lang: "ar", dir: "rtl", style: `font-size:16px;font-weight:700;color:${B}` }, "بداية العطلة")),
        el("div", { class: "box" }, el("span", {}, el("b", {}, "Next semester begins"), el("br"), el("span", { style: "color:#4b5b7c" }, dateText(r.nextSemester))), el("span", { class: "ar", lang: "ar", dir: "rtl", style: `font-size:16px;font-weight:700;color:${B}` }, "بداية الفصل الجديد"))),
      print ? "" : [sigsEl, noteEl]);
  const ribbon = published ? "" : el("div", { class: "ribbon" }, "DRAFT — not yet published");
  if (!print) return el("div", { class: "rs" }, ribbon, card1, card2);

  // Printing: two A4 pages. FRONT = college, student, summary, grading key, signatures. BACK = the subjects table and dates.
  const tile = (en, ar, v, c) => el("div", { class: "tile" }, el("small", {}, en, " · ", el("span", { class: "ar", lang: "ar" }, ar)), el("b", { style: c ? `color:${c}` : "" }, v));
  const keyRows = GRADE_SCALE.map(([min, en, ar], i) => {
    const hi = i === 0 ? 100 : GRADE_SCALE[i - 1][0] - 0.01;
    return el("tr", {}, el("td", {}, i === GRADE_SCALE.length - 1 ? `Below ${GRADE_SCALE[i - 1][0] > 50 ? 50 : 50}%` : `${min}% – ${hi === 100 ? 100 : Math.floor(hi)}%`), el("td", {}, en), el("td", { class: "ar", lang: "ar" }, ar));
  });
  const summary = el("div", { class: "card" },
    el("div", { class: "h2" }, "Result Summary · ", el("span", { class: "ar", lang: "ar" }, "ملخص النتيجة")),
    el("div", { class: "sumgrid" }, tile("Total obtained", "المجموع", `${k.total} / ${k.max}`), tile("Percentage", "النسبة", `${k.pct}%`),
      tile("Grade", "التقدير", k.rows.length ? k.grade.en : "—"), tile("Result", "النتيجة", resultText.split(" — ")[0], k.passed ? "#1b7a2f" : "#b3261e")),
    el("div", { class: "h2 sm" }, "Grading key · ", el("span", { class: "ar", lang: "ar" }, "مفتاح التقدير")),
    el("table", { class: "key" }, el("tbody", {}, keyRows)));
  const run = el("div", { class: "card runhead" }, el("b", { style: `font-family:Cinzel,serif;color:${B}` }, "KASHFUL-ULUM COLLEGE"),
    el("span", {}, `${r.nameEn || ""} · ${r.className || ""} · ${r.semester || ""} · ${r.session || ""}`), el("span", { class: "ar", lang: "ar", dir: "rtl", style: `font-weight:700;color:${B}` }, "كلية كشف العلوم"));
  const rhb = Math.max(15, Math.min(30, Math.floor(700 / (nrows + 1))));
  return el("div", { class: "rs rsfb", style: `--rh:${rhb}px;--af:${rhb >= 24 ? 16 : rhb >= 19 ? 14 : 12.5}px` },
    el("div", { class: "pg" }, card1, summary, el("div", { class: "card" }, sigsEl, noteEl)),
    el("div", { class: "pg" }, run, card2));
}


const isoOf = (t) => {
  const d = t && t.toDate ? t.toDate() : new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// The Statement of Result: a formal one-page record of the same scores, for Primary, Junior and Senior only.
export function statementNode(r, { assets = "" } = {}) {
  ensureStyle();
  const meta = RESULT_LEVELS[r.level], st = meta && meta.statement;
  if (!st) throw new Error("This level has no statement of result.");
  const k = calc(r), published = r.status === "published", n = k.rows.length;
  const rh = Math.max(15, Math.min(25, Math.floor(575 / (n + 1))));
  const fs = rh >= 23 ? 13.5 : rh >= 20 ? 12.5 : rh >= 17 ? 11.5 : 10.5;
  const iso = isoOf(r.publishedAt), hj = hijri(iso), gr = gregorian(iso);
  const tdv = (v) => (v === null ? "—" : v);
  const rows = k.rows.map((x, i) => el("tr", { style: `font-size:${fs}px` },
    el("td", {}, i + 1), el("td", { class: "sj" }, x.en), el("td", { class: "ja", lang: "ar", dir: "rtl" }, x.ar),
    el("td", {}, tdv(x.t)), el("td", {}, tdv(x.e)), el("td", { class: "tt", style: x.got !== null && x.got < PASS ? "color:#b3261e" : "" }, tdv(x.got)),
    el("td", { style: `font-size:${fs - 1}px` }, x.got === null ? "—" : x.got >= PASS ? "Pass" : "Fail")));
  const iv = (en, val, ar, w) => el("div", { class: w ? "w" : "" }, el("b", {}, en + ":"), el("span", { class: "v" }, val || "\u00a0"), el("span", { class: "a", lang: "ar", dir: "rtl" }, ar));
  const sig = (img, ar, en, who) => el("div", { class: "s" }, el("div", { class: "ln" }, img || ""),
    el("div", { class: "ar", lang: "ar", dir: "rtl" }, ar), el("div", { style: "font-weight:700" }, en), el("div", { style: "font-size:11px;color:#4b5b7c;min-height:13px" }, who || ""));
  const vis = published ? "visible" : "hidden";
  return el("div", { class: "stm", style: `--rh:${rh}px` }, el("div", { class: "frame" }), el("div", { class: "frame2" }),
    el("div", { class: "hd" },
      el("img", { src: assets + "assets/logo.jpg", alt: "Kashful Ulum College emblem", style: "height:54px;object-fit:contain" }),
      el("div", { class: "nm" }, "KASHFUL-ULUM COLLEGE"),
      el("div", { class: "sub" }, "FOR QUR'ANIC MEMORIZATION AND TEACHING OF ARABIC & ISLAMIC STUDIES"),
      el("div", { class: "adr" }, "Pan African College of Education Street, near Nomadic School, Jangbo Area, Offa, Kwara State, Nigeria."),
      el("div", { class: "ar", lang: "ar", dir: "rtl", style: "font-size:17px;margin-top:2px;color:#12294d" }, "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ"),
      el("div", { class: "rule" }),
      el("div", { class: "t1", lang: "ar", dir: "rtl" }, st.ar),
      el("div", { class: "t2" }, "STATEMENT OF RESULT — " + st.en)),
    el("div", { class: "info" },
      iv("Student's name", (r.nameEn || "") + (r.nameAr ? "  ·  " + r.nameAr : ""), "اسم الطالب", true), iv("Class", r.className, "الصف"),
      iv("Semester", r.semester, "الفصل"), iv("Session", r.session, "السنة"),
      iv("Students", r.studentsCount, "العدد"), iv("Position", r.position, "الترتيب")),
    el("table", {}, el("colgroup", {}, ...[34, 0, 0, 50, 50, 62, 62].map((w) => el("col", { style: w ? `width:${w}px` : "" }))),
      el("thead", {}, el("tr", {}, el("th", {}, "S/N"), el("th", { style: "text-align:left;padding-left:6px" }, "SUBJECT"), el("th", { class: "ar", style: "text-align:right;padding-right:6px;font-size:13px" }, "المادة"),
        el("th", {}, "TEST"), el("th", {}, "EXAM"), el("th", {}, "TOTAL /100"), el("th", {}, "REMARK"))),
      el("tbody", {}, rows, el("tr", { class: "tot", style: `font-size:${fs}px` }, el("td", { colspan: "3", style: "text-align:right;padding-right:10px" }, "TOTAL  ·  المجموع الكلي"),
        el("td", { colspan: "2" }, `of ${k.max}`), el("td", {}, k.total), el("td", {}, "")))),
    el("div", { class: "sum" },
      el("div", {}, el("small", {}, "TOTAL OBTAINABLE"), el("b", {}, k.max)), el("div", {}, el("small", {}, "TOTAL OBTAINED"), el("b", {}, k.total)),
      el("div", {}, el("small", {}, "PERCENTAGE"), el("b", {}, k.pct + "%")), el("div", {}, el("small", {}, "GRADE"), el("b", {}, k.grade.en + " · " + k.grade.ar)),
      el("div", {}, el("small", {}, "RESULT"), el("b", { style: `color:${k.passed ? "#1b7a2f" : "#b3261e"}` }, k.passed ? "PASSED · ناجح" : "NOT PASSED"))),
    el("div", { class: "sg" },
      sig(r.teacherSignature ? el("img", { src: r.teacherSignature, alt: "Teacher signature" }) : null, "توقيع المعلم", "Class Teacher", r.createdByName),
      sig(null, "عميد الكلية", "Dean", r.reviewedByName),
      el("img", { src: assets + "assets/stamp.png", alt: "Official school stamp", style: `width:120px;height:62px;object-fit:contain;visibility:${vis}` }),
      sig(el("img", { src: assets + "assets/sig-founder.png", alt: "Founder signature", style: `visibility:${vis}` }), "المؤسس والمالك", "Founder & Proprietor")),
    el("div", { class: "ft" }, el("span", {}, `Date of issue: ${hj.en} / ${gr.en}`), el("span", { class: "ar", lang: "ar", dir: "rtl" }, `تاريخ الإصدار: ${hj.ar} الموافق ${gr.ar}`)),
    el("div", { class: "ft n", style: "justify-content:center;font-size:10.5px;color:#7a879f" }, "Not valid without the College stamp and the Founder's signature."));
}

// Prints a result sheet (kind "sheet") or the statement (kind "statement") on A4 portrait. Choose "Save as PDF" in the print window.
export function printSheet(r, kind = "sheet") {
  ensureStyle();
  let area = document.getElementById("printResult");
  if (area) area.remove();
  const stm = kind === "statement";
  area = el("div", { id: "printResult" }, stm ? statementNode(r) : sheetNode(r, { print: true }));
  document.body.append(area);
  const st = el("style", { id: "printResultStyle" }, `
#printResult{display:none}
@media print{
  @page{size:A4 portrait;margin:${stm ? "0" : "8mm"}}
  html,body{margin:0;background:#fff!important}
  body>*:not(#printResult){display:none!important}
  body>#printResult{display:block!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #printResult *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #printResult .rs{width:733px}
  #printResult .ribbon{display:none}
}`);
  document.head.append(st);
  const old = document.title; document.title = `${stm ? "Statement of result" : "Result"} ${r.nameEn || ""} ${r.className || ""}`.replace(/[^\p{L}\p{N} ._-]/gu, "").trim();
  const done = () => { document.title = old; area.remove(); st.remove(); removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  setTimeout(() => window.print(), 250);
}
