import { db, h } from "./firebase.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { LEVELS, GRADES, gregorian, hijri } from "./cert.js";

const out = document.getElementById("out");
const id = new URLSearchParams(location.search).get("c") || "";

const row = (label, value, ar) => h("div", { class: "item", style: "padding:12px 4px" },
  h("small", {}, label), h("b", ar ? { lang: "ar", dir: "rtl", style: "font-size:20px" } : {}, value || "-"));

async function main() {
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return bad("This link is not a valid certificate link.");
  let d;
  try { const s = await getDoc(doc(db, "verify", id)); d = s.exists() ? s.data() : null; }
  catch { return bad("Could not check right now. Please check your internet and try again."); }
  if (!d) return bad("No certificate was found for this code. Do not trust this certificate unless the College confirms it.");
  if (d.valid === false) return bad("This certificate has been WITHDRAWN by the College and is no longer valid.", d);
  const gr = d.issueDate ? gregorian(d.issueDate) : null, hj = d.issueDate ? hijri(d.issueDate, d.hijriAdjust) : null;
  out.replaceChildren(
    h("div", { class: "msg ok", style: "font-size:20px;text-align:center" }, "✔ Genuine certificate, issued by Kashful Ulum College"),
    h("div", { class: "panel", style: "margin-top:16px" },
      row("Student name", d.nameEn), row("اسم الطالب", d.nameAr, true),
      row("Certificate", LEVELS[d.level] ? (d.level === "quran" ? "Qur'anic Memorization (Ijazah)" : LEVELS[d.level].label + " certificate in Arabic and Islamic Studies") : d.level),
      row("Certificate number", d.certNo), row("Batch", d.batch), row("Academic session", d.session),
      d.level === "quran" ? "" : row("Overall grade", GRADES[d.grade] ? GRADES[d.grade].en : d.grade),
      row("Date of issue", gr ? `${gr.en}  ·  ${hj.en}` : "")),
    h("p", { style: "color:#34476e;font-size:14px;text-align:center" },
      "Compare these details with the printed certificate. If anything is different, the certificate is not genuine."));
}

function bad(text, d) {
  out.replaceChildren(h("div", { class: "msg err", style: "font-size:19px;text-align:center" }, "✖ " + text),
    d && d.certNo ? h("p", { style: "text-align:center;color:#34476e" }, "Certificate number: " + d.certNo) : "");
}
main();
