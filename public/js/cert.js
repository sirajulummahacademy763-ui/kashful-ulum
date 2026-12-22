import { qrSvg } from "./qr.js";

// Certificate templates, field rules, date formatting and rendering. No libraries.

export const LEVELS = {
  senior:  { label: "Senior (SSCE)",  labelAr: "التوجيهية", code: "SSCE",  file: "certs/senior.html" },
  junior:  { label: "Junior (JSSCE)", labelAr: "الإعدادية", code: "JSSCE", file: "certs/junior.html" },
  primary: { label: "Primary",        labelAr: "الابتدائية", code: "PRI",   file: "certs/primary.html" },
  quran:   { label: "Qur'an Ijazah",  labelAr: "إجازة حفظ القرآن", code: "QUR", file: "certs/quran.html" },
};

export const GRADES = {
  distinction: { en: "Distinction", ar: "ممتاز" },
  verygood:    { en: "Very Good",   ar: "جيد جداً" },
  credit:      { en: "Credit",      ar: "جيد" },
  pass:        { en: "Pass",        ar: "مقبول" },
};

// Fields the staff fill in (the certificate number and dates are made when the founder issues).
export const CONTENT_KEYS = ["level", "nameEn", "nameAr", "dob", "pobEn", "pobAr", "session", "grade", "batch"];

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const toArabicDigits = (s) => String(s).replace(/[0-9]/g, (d) => ARABIC_DIGITS[d]);

const parts = (date, locale, opts) => Object.fromEntries(
  new Intl.DateTimeFormat(locale, opts).formatToParts(date).map((p) => [p.type, p.value]));

// "12 March 2010" and "١٢ مارس ٢٠١٠" from "2010-03-12" (noon UTC keeps the day steady in every time zone)
export function gregorian(iso) {
  const d = new Date(iso + "T12:00:00Z");
  const o = { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" };
  const en = parts(d, "en-GB-u-ca-gregory", o), ar = parts(d, "ar-EG-u-ca-gregory-nu-arab", o);
  return { en: `${en.day} ${en.month} ${en.year}`, ar: `${ar.day} ${ar.month} ${ar.year}` };
}

// Hijri (Umm al-Qura calendar). adjust = -1, 0 or +1 day, because moon sighting can differ by a day.
const HIJRI_EN = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal", "Jumada al-Thani", "Rajab",
  "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qi'dah", "Dhu al-Hijjah"];
export function hijri(iso, adjust = 0) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + Number(adjust || 0));
  const num = parts(d, "en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric" });
  const ar = parts(d, "ar-SA-u-ca-islamic-umalqura-nu-arab", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
  const yr = String(num.year).replace(/\D/g, "");
  return { en: `${num.day} ${HIJRI_EN[Number(num.month) - 1]} ${yr} AH`, ar: `${ar.day} ${ar.month} ${ar.year.replace(/[^٠-٩]/g, "")} هـ` };
}

export const todayISO = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};

export function missingFields(c) {
  const need = { nameEn: "English name", nameAr: "Arabic name", dob: "Date of birth", pobEn: "Place of birth (English)",
    pobAr: "Place of birth (Arabic)", session: "Academic session", grade: "Grade", batch: "Batch" };
  if (c.level === "quran") { delete need.dob; delete need.grade; }   // the Ijazah has no date of birth or grade
  return Object.entries(need).filter(([k]) => !String(c[k] || "").trim()).map(([, v]) => v);
}

const cache = {};
async function template(level) {
  if (!LEVELS[level]) throw new Error("Unknown certificate level");
  cache[level] ||= fetch(LEVELS[level].file).then((r) => { if (!r.ok) throw new Error("Template missing"); return r.text(); });
  return cache[level];
}

// Draws certificate `c` into `box` at its true size (1123 x 794 px, A4 landscape).
// issued=false shows a DRAFT mark and hides the signatures, stamp and QR slot.
export async function renderCertificate(box, c, opts = {}) {
  const { issued = false } = opts;
  box.innerHTML = await template(c.level);   // trusted same-site template
  const root = box.firstElementChild;
  const q = (k) => root.querySelector(`[data-f="${k}"]`);
  const set = (k, v) => { const e = q(k); if (e) e.textContent = v || ""; };

  const g = GRADES[c.grade] || { en: "", ar: "" };
  const dob = c.dob ? gregorian(c.dob) : { en: "", ar: "" };
  set("nameEn", c.nameEn); set("nameAr", c.nameAr);
  set("dob", dob.en); set("dobAr", dob.ar);
  set("pob", c.pobEn); set("pobAr", c.pobAr);
  set("session", c.session); set("sessionAr", toArabicDigits(c.session || ""));
  set("grade", g.en); set("gradeAr", g.ar);
  set("batch", c.batch);
  set("certNo", issued ? c.certNo : "");

  const two = (k, h, g2) => {
    const e = q(k); if (!e) return;
    e.replaceChildren(...[h, g2].map((t) => { const s = document.createElement("span"); s.textContent = t || ""; return s; }));
  };
  if (issued && c.issueDate) {
    const hj = hijri(c.issueDate, c.hijriAdjust), gr = gregorian(c.issueDate);
    two("dateEn", hj.en, gr.en); two("dateAr", hj.ar, gr.ar);
  }

  root.querySelectorAll("[data-seal]").forEach((i) => {
    if (i.alt === "Dean signature") return;     // the Dean's signature is handled below
    i.style.visibility = issued ? "visible" : "hidden";
  });
  // The Dean's signature is the one saved on this certificate when he signed it (or a preview while he is checking it).
  const dean = root.querySelector('img[alt="Dean signature"]');
  const deanSig = opts.deanSig || c.deanSignature;
  if (dean) {
    if (deanSig) { dean.src = deanSig; dean.style.visibility = "visible"; dean.style.maxWidth = "190px"; dean.style.objectFit = "contain"; }
    else { dean.removeAttribute("src"); dean.style.visibility = "hidden"; }
  }
  // The QR code opens verify.html for this certificate. Only issued certificates get one.
  const qr = root.querySelector("[data-qr]");
  if (qr) {
    if (issued && c.id) {
      const url = new URL("verify.html?c=" + encodeURIComponent(c.id), location.href).href;
      const dark = qr.querySelector("g[fill]")?.getAttribute("fill") || "#000000";
      const tmp = document.createElement("div");
      tmp.innerHTML = qrSvg(url, { size: 84, dark });   // our own SVG text, no user data inside
      const svg = tmp.firstElementChild;
      svg.setAttribute("style", "display:block;flex:none");
      qr.replaceWith(svg);
    } else qr.style.visibility = "hidden";
  }

  if (!issued) {
    const m = document.createElement("div");
    m.textContent = "DRAFT";
    m.setAttribute("style", "position:absolute;left:0;right:0;top:330px;text-align:center;font:700 150px/1 Cinzel,serif;color:rgba(160,20,20,.12);transform:rotate(-18deg);pointer-events:none;letter-spacing:.1em");
    root.append(m);
  }
  if (document.fonts?.ready) await document.fonts.ready;
  fit(root);
  return root;
}

// If long names or places push the body text into the date row, shrink the body text a little.
function fit(root) {
  // A long name is kept on one line by making it a little smaller.
  for (const k of ["nameEn", "nameAr"]) {
    const e = root.querySelector(`[data-f="${k}"]`);
    if (!e) continue;
    e.style.whiteSpace = "nowrap";
    let size = parseFloat(getComputedStyle(e).fontSize);
    for (let i = 0; i < 25 && e.scrollWidth > e.clientWidth + 1 && size > 12; i++) { size -= 1; e.style.fontSize = size + "px"; }
  }
  const row = root.querySelector('[data-f="dateEn"]')?.parentElement?.parentElement;
  if (!row || !row.getBoundingClientRect().height) return;   // not on screen yet: nothing to measure
  for (const k of ["nameEn", "nameAr"]) {
    const col = root.querySelector(`[data-f="${k}"]`)?.parentElement;
    if (!col) continue;
    const size = () => parseFloat(getComputedStyle(col).fontSize);
    for (let i = 0; i < 12; i++) {
      const last = col.lastElementChild.getBoundingClientRect().bottom;
      if (last <= row.getBoundingClientRect().top - 4) break;
      col.style.fontSize = size() * 0.96 + "px";
      col.querySelectorAll("p").forEach((p) => { if (p.style.fontSize) p.style.fontSize = parseFloat(p.style.fontSize) * 0.96 + "px"; });
    }
  }
}

// Shows a certificate scaled to the width of `holder` (for phones). Returns a function that redraws it.
export async function showScaled(holder, c, opts) {
  holder.replaceChildren();
  const wrap = document.createElement("div");
  const inner = document.createElement("div");
  wrap.style.cssText = "position:relative;overflow:hidden;width:100%;background:#fff;box-shadow:0 2px 12px rgba(0,0,0,.18)";
  inner.style.cssText = "position:absolute;left:0;top:0;width:1123px;height:794px;transform-origin:0 0";
  wrap.append(inner); holder.append(wrap);
  await renderCertificate(inner, c, opts);
  const apply = () => { const s = wrap.clientWidth / 1123; inner.style.transform = `scale(${s})`; wrap.style.height = 794 * s + "px"; };
  apply();
  addEventListener("resize", apply);
}

// Prints the certificate at true size: choose "Save as PDF" in the print window.
export async function printCertificate(c, opts) {
  let area = document.getElementById("printArea");
  if (!area) { area = document.createElement("div"); area.id = "printArea"; document.body.append(area); }
  // Draw it off-screen (visible to the browser, so sizes can be measured), then let the print CSS show it.
  area.style.cssText = "display:block;position:fixed;left:-10000px;top:0;width:1123px;height:794px";
  await renderCertificate(area, c, opts);
  area.style.cssText = "";
  const name = `Certificate ${c.certNo || ""} ${c.nameEn || ""}`.replace(/[^\p{L}\p{N} ._-]/gu, "").trim();
  const old = document.title; document.title = name;
  const done = () => { document.title = old; area.replaceChildren(); removeEventListener("afterprint", done); };
  addEventListener("afterprint", done);
  setTimeout(() => window.print(), 150);
}

// The few facts anyone may see when they scan the QR code (nothing else is public).
export function publicFields(c, extra = {}) {
  return { nameEn: c.nameEn || "", nameAr: c.nameAr || "", level: c.level, certNo: c.certNo || "", batch: c.batch || "",
    grade: c.grade || "", session: c.session || "", issueDate: c.issueDate || "", hijriAdjust: Number(c.hijriAdjust || 0), valid: true, ...extra };
}
