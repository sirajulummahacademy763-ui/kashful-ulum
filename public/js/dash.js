// Shared parts of the Founder, Dean and Staff dashboards.
import { auth, db, h } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, orderBy, limit, getDocs, doc, getDoc, addDoc, updateDoc, setDoc, deleteField, runTransaction, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { LEVELS, GRADES, CONTENT_KEYS, missingFields, showScaled, printCertificate, todayISO, publicFields } from "./cert.js";

export { h, db, auth };
export const $ = (id) => document.getElementById(id);
export const ROLE_NAMES = { founder: "Founder", dean: "Dean", staff: "Staff" };

// Checks the login and the role, then calls start(ctx). Anyone else is sent away.
export function guard(roles, start) {
  onAuthStateChanged(auth, async (user) => {
    const root = $("root");
    if (!user) { location.href = "portal.html"; return; }
    const snap = await getDoc(doc(db, "users", user.uid));
    const p = snap.exists() ? snap.data() : null;
    const role = p && (p.role === "admin" ? "founder" : p.role === "teacher" ? "staff" : p.role);
    if (!p || p.active === false || !roles.includes(role)) {
      root.replaceChildren(h("div", { class: "center" }, h("div", { class: "panel" },
        h("p", { class: "msg err" }, "This account cannot open this page."),
        h("a", { class: "btn", href: "portal.html" }, "Back to login"))));
      return;
    }
    $("who").textContent = `${p.name || user.email} · ${ROLE_NAMES[role]}`;
    $("logout").onclick = async () => { await signOut(auth); location.href = "portal.html"; };
    start({ user, profile: { ...p, role }, uid: user.uid, name: p.name || user.email, role });
  });
}

const ICONS = {
  home: "M5 12l-2 0l9 -9l9 9l-2 0 M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7 M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6",
  award: "M12 9m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0 M12 15l3.4 5.89l1.598 -3.233l3.598 .232l-3.4 -5.889 M6.802 12l-3.4 5.89l3.598 -.233l1.598 3.232l3.4 -5.889",
  file: "M14 3v4a1 1 0 0 0 1 1h4 M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z M9 13h6 M9 17h6",
  users: "M9 7m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2 M16 3.13a4 4 0 0 1 0 7.75 M21 21v-2a4 4 0 0 0 -3 -3.85",
  pen: "M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4 M13.5 6.5l4 4",
  list: "M9 6l11 0 M9 12l11 0 M9 18l11 0 M5 6l0 .01 M5 12l0 .01 M5 18l0 .01",
  plus: "M12 5l0 14 M5 12l14 0"
};
const TAB_ICON = { overview: "home", certs: "award", results: "file", accounts: "users", signature: "pen", all: "list", teachers: "users", mine: "award", new: "plus", newresult: "plus" };
const SHORT = { "To check and sign": "To sign", "My signature": "Signature", "All certificates": "All certs", "My certificates": "Mine", "New certificate": "New cert", "My results": "Results", "New result": "New result" };
function icon(name) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
  for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) svg.setAttribute(k, v);
  const p = document.createElementNS(ns, "path"); p.setAttribute("d", ICONS[name] || ICONS.list); svg.append(p);
  return svg;
}
export function tabs(items, current, onPick) {
  return h("div", { class: "tabs" }, items.map(([id, label]) =>
    h("button", { class: id === current ? "on" : "", title: label, onclick: () => onPick(id) },
      icon(TAB_ICON[id]), h("span", {}, SHORT[label] || label))));
}

import { cleanSignature } from "./sigclean.js";
// Photo signature panel (used by teachers). Saves signatures/{uid}; results copy it when saved.
export function signaturePanel(ctx, current, redraw, note) {
  const preview = h("div", { style: "min-height:120px;border:2px dashed #b9c6e4;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;padding:12px;margin:12px 0" },
    current ? h("img", { src: current, alt: "Your signature", style: "max-width:100%;max-height:150px" }) : h("span", { style: "color:#6b7aa0" }, "No signature saved yet"));
  const msg = h("div", { class: "msg ok hidden" });
  let fresh = null;
  const save = h("button", { class: "btn hidden", onclick: async () => {
    save.disabled = true;
    try {
      await setDoc(doc(db, "signatures", ctx.uid), { dataUrl: fresh, name: ctx.name, updatedAt: serverTimestamp() });
      msg.textContent = "Your signature is saved."; msg.className = "msg ok";
      setTimeout(redraw, 1200);
    } catch (e) { msg.textContent = "Could not save: " + e.message; msg.className = "msg err"; save.disabled = false; }
  } }, "Save this signature");
  const file = h("input", { type: "file", accept: "image/*", id: "sigfile", onchange: async () => {
    const f = file.files[0]; if (!f) return;
    msg.className = "msg ok hidden"; save.className = "btn hidden";
    preview.replaceChildren(h("span", { style: "color:#6b7aa0" }, "Removing the background..."));
    try {
      const r = await cleanSignature(f); fresh = r.dataUrl;
      preview.replaceChildren(h("img", { src: fresh, alt: "New signature", style: "max-width:100%;max-height:150px" }));
      save.className = "btn"; save.disabled = false;
    } catch (e) { preview.replaceChildren(h("span", { class: "msg err" }, e.message)); }
  } });
  return h("div", { class: "panel" },
    h("h2", { style: "font-size:22px;margin:0 0 6px" }, "My signature"),
    h("p", { style: "color:#34476e;margin:0 0 6px" }, "Sign on plain white paper with a dark pen, then take a clear photo in good light with the signature filling most of the picture. The website removes the paper and keeps only the signature."),
    h("p", { style: "color:#34476e;margin:0 0 12px" }, note || ""),
    h("div", { class: "field" }, h("label", { for: "sigfile" }, "Take or choose a photo of your signature"), file),
    preview, h("div", { class: "acts" }, save), msg);
}

export const stat = (label, value) => h("div", { class: "stat" }, h("small", {}, label.toUpperCase()), h("strong", {}, value));
const STATUS_TEXT = { draft: "draft", submitted: "with the Dean", reviewed: "with the Dean", signed: "signed, with the Founder",
  returned: "returned", issued: "issued", revoked: "withdrawn" };
export const badge = (s) => h("span", { class: "st " + s }, STATUS_TEXT[s] || s);
// Fields added when the Dean signs. They are removed whenever a certificate goes back for correction.
export const CLEAR_SIGNATURE = () => ({ deanSignature: deleteField(), deanSignedBy: deleteField(), deanSignedByName: deleteField(), deanSignedAt: deleteField() });
const fmtDate = (t) => (t && t.toDate ? t.toDate().toLocaleDateString("en-GB") : "");

// ---------- modal ----------
export function modal(...content) {
  const m = h("div", { class: "modal", role: "dialog", "aria-modal": "true" },
    h("div", { class: "box" }, h("div", { style: "text-align:right;margin-bottom:8px" },
      h("button", { class: "btn line", style: "padding:8px 16px", onclick: () => m.remove() }, "Close")), content));
  document.body.append(m);
  return m;
}

export async function previewModal(c, { extra = [], deanSig } = {}) {
  const holder = h("div");
  const m = modal(h("h2", { style: "margin:0 0 12px;font-size:22px" }, c.nameEn || "Certificate preview"), holder, ...extra);
  try { await showScaled(holder, c, { issued: c.status === "issued", deanSig }); }
  catch (e) { holder.replaceChildren(h("p", { class: "msg err" }, "Could not draw the certificate: " + e.message)); }
  return m;
}

// ---------- certificate form (staff and founder) ----------
export function certForm(ctx, existing, onDone) {
  const c = existing || {};
  const inp = (id, label, attrs = {}) => h("div", { class: "field" }, h("label", { for: id }, label),
    h("input", { id, value: c[id] || "", ...attrs }));
  // Staff can only write certificates for the level(s) the Founder gave them.
  const allowed = ctx.role === "staff" ? (ctx.profile.levels || []) : Object.keys(LEVELS);
  const lvl = h("select", { id: "level", onchange: () => adapt() }, Object.entries(LEVELS).filter(([k]) => allowed.includes(k)).map(([k, v]) =>
    h("option", { value: k, ...(c.level === k ? { selected: "" } : {}) }, v.label)));
  const gr = h("select", { id: "grade" }, h("option", { value: "" }, "Choose..."),
    Object.entries(GRADES).map(([k, v]) => h("option", { value: k, ...(c.grade === k ? { selected: "" } : {}) }, `${v.en} - ${v.ar}`)));
  const msg = h("div", { class: "msg err hidden" });
  // The Qur'an Ijazah has no grade or date of birth, and its "session" is the year of completion.
  const adapt = () => {
    const q = lvl.value === "quran";
    form.querySelector("#gradeBox").style.display = q ? "none" : "";
    form.querySelector("#dobBox").style.display = q ? "none" : "";
    form.querySelector('label[for="session"]').textContent = q ? "Academic year of completion (e.g. 2025/2026)" : "Academic session (e.g. 2025/2026)";
    form.querySelector('label[for="pobEn"]').textContent = q ? "Place and state of birth (English), e.g. Offa, Kwara State" : "Place of birth (English)";
    form.querySelector('label[for="pobAr"]').textContent = q ? "مكان وولاية الميلاد (Arabic)" : "مكان الميلاد (Arabic)";
  };
  const v = (id) => form.querySelector("#" + id).value.trim();
  const read = () => Object.fromEntries(CONTENT_KEYS.map((k) => [k, v(k)]));
  const fail = (t) => { msg.textContent = t; msg.className = "msg err"; };

  async function save(submit) {
    msg.className = "msg err hidden";
    const data = read();
    if (!data.nameEn || !data.nameAr) return fail("Write the student's name in English and in Arabic.");
    if (submit) { const miss = missingFields(data); if (miss.length) return fail("Still empty: " + miss.join(", ")); }
    const status = submit ? "submitted" : (c.status === "returned" ? "returned" : "draft");
    buttons.forEach((b) => (b.disabled = true));
    try {
      if (existing) await updateDoc(doc(db, "certificates", existing.id), { ...data, status, ...(existing.deanSignature ? CLEAR_SIGNATURE() : {}), updatedAt: serverTimestamp() });
      else await addDoc(collection(db, "certificates"), { ...data, status, createdBy: ctx.uid, createdByName: ctx.name,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      onDone();
    } catch (e) { fail("Could not save: " + e.message); buttons.forEach((b) => (b.disabled = false)); }
  }
  const b1 = h("button", { class: "btn line", type: "button", onclick: () => save(false) }, "Save draft");
  const b2 = h("button", { class: "btn", type: "button", onclick: () => save(true) }, "Save and send to the Dean");
  const b3 = h("button", { class: "btn line", type: "button", onclick: () => {
    const d = { ...c, ...read(), status: "draft" }; previewModal(d); } }, "Preview");
  const buttons = [b1, b2, b3];

  const form = h("div", { class: "panel" },
    h("h2", { style: "font-size:22px;margin:0 0 6px" }, existing ? "Edit certificate" : "New certificate"),
    h("p", { style: "color:#34476e;margin:0 0 16px" }, "Fill every box in English and in Arabic. The website places it on the certificate. The date and number are added when the Founder issues it."),
    c.status === "returned" && c.reviewNote ? h("p", { class: "msg err" }, "Returned: " + c.reviewNote) : "",
    h("div", { class: "field" }, h("label", { for: "level" }, "Certificate type"), lvl),
    h("div", { class: "row2" }, inp("nameEn", "Student name (English)", { autocomplete: "off" }),
      inp("nameAr", "اسم الطالب (Arabic)", { dir: "rtl", lang: "ar", autocomplete: "off" })),
    h("div", { class: "row2" }, h("div", { id: "dobBox" }, inp("dob", "Date of birth", { type: "date" })), inp("session", "Academic session (e.g. 2025/2026)"), inp("batch", "Batch / الفوج")),
    h("div", { class: "row2" }, inp("pobEn", "Place of birth (English)"), inp("pobAr", "مكان الميلاد (Arabic)", { dir: "rtl", lang: "ar" })),
    h("div", { class: "field", id: "gradeBox" }, h("label", { for: "grade" }, "Overall grade"), gr),
    h("div", { class: "acts" }, buttons), msg);
  adapt();
  return form;
}

// ---------- certificate list ----------
// actions(c) returns the buttons for one certificate.
export async function loadCertificates(ctx) {
  const col = collection(db, "certificates");
  const q = ctx.role === "staff" ? query(col, where("createdBy", "==", ctx.uid), limit(500))
                                 : query(col, orderBy("createdAt", "desc"), limit(500));
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return list;
}

export function certList(items, actions, { showStaff = true } = {}) {
  const status = h("select", { "aria-label": "Filter by status" }, h("option", { value: "" }, "All statuses"),
    ["draft", "submitted", "signed", "returned", "issued", "revoked"].map((s) => h("option", { value: s }, STATUS_TEXT[s])));
  const search = h("input", { type: "search", placeholder: "Search by name or number", "aria-label": "Search" });
  const out = h("div", { class: "list" });
  const draw = () => {
    const t = search.value.trim().toLowerCase(), s = status.value;
    const rows = items.filter((c) => (!s || c.status === s)
      && (!t || [c.nameEn, c.nameAr, c.certNo, c.batch].some((x) => String(x || "").toLowerCase().includes(t))));
    out.replaceChildren(...(rows.length ? rows.map((c) => h("div", { class: "item" },
      h("div", {}, h("b", {}, c.nameEn || "(no name)"), h("span", { lang: "ar", dir: "rtl", style: "margin-inline-start:10px" }, c.nameAr || ""),
        h("small", {}, `${LEVELS[c.level]?.label || c.level} · Batch ${c.batch || "-"} · ${GRADES[c.grade]?.en || "-"}${c.certNo ? " · " + c.certNo : ""}`),
        h("small", {}, `${showStaff ? "By " + (c.createdByName || "?") + " · " : ""}${fmtDate(c.createdAt)}`),
        c.status === "returned" && c.reviewNote ? h("small", { class: "bad-t" }, "Note: " + c.reviewNote) : ""),
      h("div", { class: "acts" }, badge(c.status), actions(c)))) : [h("p", { class: "empty" }, "Nothing here yet.")]));
  };
  status.onchange = draw; search.oninput = draw; draw();
  return h("div", {}, h("div", { class: "toolbar" }, h("div", { class: "field" }, search), h("div", { class: "field" }, status)), out);
}

export const viewBtn = (c) => h("button", { class: "btn line", onclick: () => previewModal(c) }, "View");

// Dean and Founder can send a certificate back to the staff member with a note.
export function returnBtn(c, refresh) {
  return h("button", { class: "btn line", onclick: async () => {
    const note = prompt("Write what the staff member must correct:");
    if (!note || !note.trim()) return;
    await updateDoc(doc(db, "certificates", c.id), { status: "returned", reviewNote: note.trim().slice(0, 300), ...(c.deanSignature ? CLEAR_SIGNATURE() : {}), updatedAt: serverTimestamp() });
    refresh();
  } }, "Return");
}

// ---------- issuing (Founder only; the security rules enforce this too) ----------
export function issueBtn(ctx, c, refresh) {
  return h("button", { class: "btn gold", onclick: () => openIssue(ctx, c, refresh) }, "Review and issue");
}

async function openIssue(ctx, c, refresh) {
  const date = h("input", { type: "date", id: "idate", value: todayISO() });
  const adj = h("select", { id: "iadj" }, [["0", "Hijri date as calculated"], ["-1", "Hijri minus 1 day"], ["1", "Hijri plus 1 day"]].map(([v, l]) => h("option", { value: v }, l)));
  const msg = h("div", { class: "msg err hidden" });
  const go = h("button", { class: "btn", onclick: async () => {
    const miss = missingFields(c);
    if (miss.length) { msg.textContent = "Still empty: " + miss.join(", "); msg.className = "msg err"; return; }
    if (c.status !== "signed" || !c.deanSignature) { msg.textContent = "The Dean must check and sign this certificate first."; msg.className = "msg err"; return; }
    if (!confirm(`Issue the certificate for ${c.nameEn}? After this the number is fixed.`)) return;
    go.disabled = true;
    try {
      const year = date.value.slice(0, 4), code = LEVELS[c.level].code;
      const counter = doc(db, "counters", `${c.level}-${year}`), ref = doc(db, "certificates", c.id);
      await runTransaction(db, async (tx) => {
        const cur = await tx.get(ref);
        if (cur.data().status !== "signed") throw new Error("This certificate is not waiting to be issued.");
        const n = ((await tx.get(counter)).data()?.n || 0) + 1;
        tx.set(counter, { n });
        const certNo = `KUC/${code}/${year}/${String(n).padStart(4, "0")}`;
        tx.update(ref, { status: "issued", certNo,
          issueDate: date.value, hijriAdjust: Number(adj.value), issuedAt: serverTimestamp(), issuedBy: ctx.uid,
          issuedByName: ctx.name, updatedAt: serverTimestamp() });
        // The public record that the QR code opens.
        tx.set(doc(db, "verify", c.id), publicFields({ ...c, certNo, issueDate: date.value, hijriAdjust: Number(adj.value) }));
      });
      document.querySelectorAll(".modal").forEach((m) => m.remove());
      refresh();
    } catch (e) { msg.textContent = "Could not issue: " + e.message; msg.className = "msg err"; go.disabled = false; }
  } }, "Issue certificate");
  const panel = h("div", { class: "panel", style: "margin-top:16px" },
    h("h3", { style: "margin:0 0 10px" }, "Issue this certificate"),
    h("p", { style: "margin:0 0 12px;color:#34476e" }, "Check the preview above. The certificate number is made now. The signatures and the stamp appear on the issued certificate."),
    h("div", { class: "row2" }, h("div", { class: "field" }, h("label", { for: "idate" }, "Date of issue"), date),
      h("div", { class: "field" }, h("label", { for: "iadj" }, "Hijri adjustment"), adj)), go, msg);
  previewModal({ ...c, status: "signed" }, { extra: [panel] });
}

export function printBtn(c) {
  return h("button", { class: "btn", onclick: async () => {
    // Make sure the public record behind the QR code exists (also fixes certificates issued earlier).
    try { await setDoc(doc(db, "verify", c.id), publicFields(c)); } catch (e) { alert("Could not save the QR record: " + e.message); return; }
    printCertificate(c, { issued: true });
  } }, "Print / PDF");
}

// Withdraws an issued certificate: scanning its QR then says it is no longer valid.
export function revokeBtn(c, refresh) {
  return h("button", { class: "btn line", onclick: async () => {
    if (!confirm(`Withdraw the certificate of ${c.nameEn}? Its QR code will say it is no longer valid.`)) return;
    await updateDoc(doc(db, "certificates", c.id), { status: "revoked", updatedAt: serverTimestamp() });
    await setDoc(doc(db, "verify", c.id), { valid: false }, { merge: true });
    refresh();
  } }, "Withdraw");
}

export const refreshable = (box, draw) => async () => { box.replaceChildren(h("p", { class: "empty" }, "Loading...")); await draw(); };
