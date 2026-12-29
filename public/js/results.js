// Result sheets: the teacher's form, the lists, and the Dean / Founder steps.
// Flow: teacher writes -> sends to the Dean -> Dean approves or returns -> Founder publishes (only the Founder can publish).
import { h, db, modal } from "./dash.js";
import { collection, query, where, orderBy, limit, getDocs, getDoc, doc, addDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { RESULT_LEVELS, SEMESTERS, freshSubjects, calc, sheetNode, statementNode, printSheet, MAX, PASS } from "./results-view.js";

export const RESULT_STATUS = { draft: "draft", submitted: "with the Dean", approved: "approved, with the Founder", returned: "returned", published: "published" };
const COLORS = { draft: "#eef2fa;color:#34476e", submitted: "#fff3cf;color:#5c4300", approved: "#e6e0ff;color:#3b2a8a", returned: "#fde2e2;color:#7f1d1d", published: "#dff5e6;color:#14213d" };
const rbadge = (s) => h("span", { class: "st", style: `background:${COLORS[s] || COLORS.draft}` }, RESULT_STATUS[s] || s);

export async function loadResults(ctx) {
  const col = collection(db, "results");
  const q = ctx.role === "staff" ? query(col, where("createdBy", "==", ctx.uid), limit(500))
                                 : query(col, orderBy("createdAt", "desc"), limit(500));
  const list = (await getDocs(q)).docs.map((d) => ({ id: d.id, ...d.data() }));
  return list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

export function viewResult(r, { extra = [], onPrint } = {}) {
  const holder = h("div"); holder.append(sheetNode(r));
  return modal(...extra, holder);
}

// ---------- the form ----------
const CONTENT = ["level", "nameEn", "nameAr", "className", "semester", "session", "studentsCount", "position", "holidayBegin", "nextSemester", "subjects"];

export function resultForm(ctx, existing, onDone) {
  const r = existing || {};
  const allowed = (ctx.role === "staff" ? (ctx.profile.levels || []) : Object.keys(RESULT_LEVELS)).filter((k) => RESULT_LEVELS[k]);
  let level = RESULT_LEVELS[r.level] && allowed.includes(r.level) ? r.level : allowed[0];
  let subjects = r.subjects ? r.subjects.map((s) => ({ en: s.en, ar: s.ar, test: s.test ?? "", exam: s.exam ?? "" })) : freshSubjects(level);
  const msg = h("div", { class: "msg err hidden" });
  const fail = (t) => { msg.textContent = t; msg.className = "msg err"; };

  const field = (id, label, attrs = {}) => h("div", { class: "field" }, h("label", { for: id }, label), h("input", { id, value: r[id] ?? "", ...attrs }));
  const lvl = h("select", { id: "rlevel", onchange: () => {
    const typed = subjects.some((s) => s.test !== "" || s.exam !== "");
    if (typed && !confirm("Changing the class level clears the scores you typed. Continue?")) { lvl.value = level; return; }
    level = lvl.value; subjects = freshSubjects(level); fillClasses(); drawRows();
  } }, allowed.map((k) => h("option", { value: k, ...(k === level ? { selected: "" } : {}) }, RESULT_LEVELS[k].label)));
  const cls = h("select", { id: "rclass" });
  const fillClasses = () => cls.replaceChildren(...RESULT_LEVELS[level].classes.map((c) => h("option", { value: c, ...(r.className === c ? { selected: "" } : {}) }, c)));
  fillClasses();
  const sem = h("select", { id: "rsemester" }, SEMESTERS.map((s) => h("option", { value: s, ...(r.semester === s ? { selected: "" } : {}) }, s)));

  // ----- subject rows: test + exam, the website adds them -----
  const rowsBox = h("div"), summary = h("div", { style: "font-weight:700;margin:12px 0;color:#0b3a94" });
  const num = (v) => (v === "" ? null : Number(v));
  const tot = (s) => (s.test === "" && s.exam === "" ? "" : Math.round(((num(s.test) || 0) + (num(s.exam) || 0)) * 100) / 100);
  function paintSummary() {
    const k = calc({ subjects }); const filled = subjects.filter((s) => s.test !== "" || s.exam !== "").length;
    summary.textContent = `${filled} of ${subjects.length} subjects filled · Total ${k.total} / ${k.max}` + (filled === subjects.length ? ` · ${k.pct}% · ${k.grade.en}` : "");
  }
  const scoreBox = (s, i, key, label, cell) => h("input", { type: "number", inputmode: "decimal", min: "0", max: String(MAX), step: "0.5", placeholder: label, "aria-label": `${s.en} ${label}`,
    value: s[key], style: "width:100%;box-sizing:border-box;padding:10px 6px;border:1px solid #9fb0d6;border-radius:8px;font-size:16px;text-align:center", oninput: (e) => {
      s[key] = e.target.value; const t = tot(s); cell.textContent = t === "" ? "—" : t;
      cell.style.color = t !== "" && (t > MAX || t < PASS) ? "#b3261e" : "#14213d"; paintSummary(); } });
  const editable = () => RESULT_LEVELS[level].editable;
  function drawRows() {
    rowsBox.replaceChildren(...[h("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) 72px 72px 60px" + (editable() ? " 40px" : "") + ";gap:6px;font-weight:700;font-size:12px;color:#34476e;padding:0 2px 6px" },
      h("span", {}, "Subject"), h("span", { style: "text-align:center" }, "Test"), h("span", { style: "text-align:center" }, "Exam"), h("span", { style: "text-align:center" }, "Score"), editable() ? h("span") : ""),
      subjects.map((s, i) => {
        const cell = h("div", { style: "text-align:center;font-weight:700" }, tot(s) === "" ? "—" : tot(s));
        return h("div", { style: "display:grid;grid-template-columns:minmax(0,1fr) 72px 72px 60px" + (editable() ? " 40px" : "") + ";gap:6px;align-items:center;padding:6px 2px;border-top:1px solid #eef2fa" },
          h("div", { style: "min-width:0" }, h("div", { style: "font-weight:600;font-size:14px" }, `${i + 1}. ${s.en}`), h("div", { lang: "ar", dir: "rtl", style: "font-size:15px;color:#0b3a94" }, s.ar)),
          scoreBox(s, i, "test", "Test", cell), scoreBox(s, i, "exam", "Exam", cell), cell,
          editable() ? h("button", { type: "button", class: "btn line", style: "padding:6px 0;min-height:40px;color:#b3261e;border-color:#b3261e", title: "Remove this subject for this student", "aria-label": `Remove ${s.en}`,
            onclick: () => { if (confirm(`Remove "${s.en}" from this student's result?`)) { subjects.splice(i, 1); drawRows(); } } }, "✕") : "");
      }),
      editable() ? addBox() : "", summary].flat(Infinity));
    paintSummary();
  }
  function addBox() {
    const en = h("input", { id: "addEn", placeholder: "Subject name (English)", style: "flex:1 1 200px;padding:11px;border:1px solid #9fb0d6;border-radius:8px;font-size:16px" });
    const ar = h("input", { id: "addAr", placeholder: "اسم المادة (Arabic)", dir: "rtl", lang: "ar", style: "flex:1 1 200px;padding:11px;border:1px solid #9fb0d6;border-radius:8px;font-size:18px" });
    return h("div", { style: "margin-top:12px;padding:12px;background:#f4f7fd;border-radius:10px" },
      h("div", { style: "font-weight:700;margin-bottom:8px" }, "Add an extra subject for this student"),
      h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center" }, en, ar,
        h("button", { type: "button", class: "btn", style: "padding:10px 18px", onclick: () => {
          if (!en.value.trim() || !ar.value.trim()) return alert("Write the subject name in English and in Arabic.");
          subjects.push({ en: en.value.trim().slice(0, 60), ar: ar.value.trim().slice(0, 60), test: "", exam: "" }); drawRows();
        } }, "Add subject")));
  }

  function read() {
    return { level, nameEn: v("rname"), nameAr: v("rnameAr"), className: cls.value, semester: sem.value, session: v("session"), studentsCount: v("studentsCount"),
      position: v("position"), holidayBegin: v("holidayBegin"), nextSemester: v("nextSemester"),
      subjects: subjects.map((s) => ({ en: s.en, ar: s.ar, test: s.test === "" ? null : Number(s.test), exam: s.exam === "" ? null : Number(s.exam) })) };
  }
  const v = (id) => form.querySelector("#" + id).value.trim();

  async function save(submit) {
    msg.className = "msg err hidden";
    const d = read();
    if (!d.nameEn) return fail("Write the student's name.");
    for (const s of d.subjects) {
      for (const [k, name] of [["test", "Test"], ["exam", "Exam"]]) if (s[k] !== null && (s[k] < 0 || s[k] > MAX)) return fail(`${s.en}: ${name} score must be between 0 and ${MAX}.`);
      if ((s.test || 0) + (s.exam || 0) > MAX) return fail(`${s.en}: test + exam is more than ${MAX}.`);
    }
    if (!d.subjects.length) return fail("There are no subjects. Add at least one.");
    if (submit) {
      const missing = [["session", "Session"], ["studentsCount", "Number of students"], ["position", "Position"]].filter(([k]) => !d[k]).map(([, n]) => n);
      const open = d.subjects.filter((s) => s.test === null || s.exam === null).map((s) => s.en);
      if (missing.length) return fail("Still empty: " + missing.join(", "));
      if (open.length) return fail(`Write both the test and the exam score (0 if absent) for: ${open.slice(0, 5).join(", ")}${open.length > 5 ? " and " + (open.length - 5) + " more" : ""}.`);
    }
    const status = submit ? "submitted" : (r.status === "returned" ? "returned" : "draft");
    buttons.forEach((b) => (b.disabled = true));
    try {
      let sg = null;
      try { const sd = await getDoc(doc(db, "signatures", ctx.uid)); if (sd.exists()) sg = sd.data().dataUrl; } catch (e) {}
      if (submit && !sg) { buttons.forEach((b) => (b.disabled = false)); return fail("Add your signature first: open the Signature tab, then come back and send this result."); }
      if (sg) d.teacherSignature = sg;
      if (existing) await updateDoc(doc(db, "results", existing.id), { ...d, status, updatedAt: serverTimestamp() });
      else await addDoc(collection(db, "results"), { ...d, status, createdBy: ctx.uid, createdByName: ctx.name, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      onDone();
    } catch (e) { fail("Could not save: " + e.message); buttons.forEach((b) => (b.disabled = false)); }
  }
  const b1 = h("button", { class: "btn line", type: "button", onclick: () => save(false) }, "Save draft");
  const b2 = h("button", { class: "btn", type: "button", onclick: () => save(true) }, "Save and send to the Dean");
  const b3 = h("button", { class: "btn line", type: "button", onclick: () => viewResult({ ...r, ...read(), status: "draft", createdByName: r.createdByName || ctx.name }) }, "Preview");
  const buttons = [b1, b2, b3];

  const form = h("div", { class: "panel" },
    h("h2", { style: "font-size:22px;margin:0 0 6px" }, existing ? "Edit result" : "New result"),
    h("p", { style: "color:#34476e;margin:0 0 16px" }, "Write each subject's test score and exam score. The website adds them together and writes the total in that subject. It also works out the total, percentage and grade."),
    r.status === "returned" && r.reviewNote ? h("p", { class: "msg err" }, "Returned: " + r.reviewNote) : "",
    allowed.length ? "" : h("p", { class: "msg err" }, "You have no class level that has result sheets (Primary, Junior or Senior)."),
    h("div", { class: "row2" }, h("div", { class: "field" }, h("label", { for: "rlevel" }, "Section"), lvl), h("div", { class: "field" }, h("label", { for: "rclass" }, "Class"), cls),
      h("div", { class: "field" }, h("label", { for: "rsemester" }, "Semester"), sem)),
    h("div", { class: "row2" }, field("rname", "Student name (English)", { autocomplete: "off", value: r.nameEn || "" }), field("rnameAr", "اسم الطالب (Arabic, optional)", { dir: "rtl", lang: "ar", value: r.nameAr || "" })),
    h("div", { class: "row2" }, field("session", "Session (e.g. 2025/2026)"), field("studentsCount", "Number of students in the class", { inputmode: "numeric" }), field("position", "Student's position (e.g. 3rd)")),
    h("div", { class: "row2" }, field("holidayBegin", "Holiday begins", { type: "date" }), field("nextSemester", "Next semester begins", { type: "date" })),
    h("h3", { style: "margin:8px 0 6px" }, "Scores"), rowsBox,
    h("div", { class: "acts", style: "margin-top:12px" }, buttons), msg);
  form.querySelector("#rname").value = r.nameEn || ""; form.querySelector("#rnameAr").value = r.nameAr || "";
  drawRows();
  return form;
}

// ---------- list ----------
export function resultList(items, actions, { showStaff = true } = {}) {
  const search = h("input", { type: "search", placeholder: "Search by student name", "aria-label": "Search results" });
  const out = h("div", { class: "list" });
  const draw = () => {
    const t = search.value.trim().toLowerCase();
    const rows = items.filter((r) => !t || [r.nameEn, r.nameAr, r.className].some((x) => String(x || "").toLowerCase().includes(t)));
    out.replaceChildren(...(rows.length ? rows.map((r) => { const k = calc(r); return h("div", { class: "item" },
      h("div", {}, h("b", {}, r.nameEn || "(no name)"), h("span", { lang: "ar", dir: "rtl", style: "margin-inline-start:10px" }, r.nameAr || ""),
        h("small", {}, `${r.className || ""} · ${r.semester || ""} · ${r.session || ""} · ${k.total}/${k.max} (${k.pct}%)`),
        showStaff ? h("small", {}, "By " + (r.createdByName || "?")) : "",
        r.status === "returned" && r.reviewNote ? h("small", { class: "bad-t" }, "Note: " + r.reviewNote) : ""),
      h("div", { class: "acts" }, rbadge(r.status), actions(r))); }) : [h("p", { class: "empty" }, "Nothing here yet.")]));
  };
  search.oninput = draw; draw();
  return h("div", {}, h("div", { class: "toolbar" }, h("div", { class: "field" }, search)), out);
}

export const viewResultBtn = (r) => h("button", { class: "btn line", onclick: () => viewResult(r) }, "View");

// ---------- Dean and Founder steps ----------
const askNote = (who) => { const n = prompt(`Write what ${who} must correct:`); return n && n.trim() ? n.trim().slice(0, 300) : null; };
export function returnResultBtn(r, refresh) {
  return h("button", { class: "btn line", onclick: async () => {
    const note = askNote("the teacher"); if (!note) return;
    await updateDoc(doc(db, "results", r.id), { status: "returned", reviewNote: note, updatedAt: serverTimestamp() }); refresh();
  } }, "Return");
}
// The Dean checks the whole sheet, then approves it (goes to the Founder) or returns it with a message.
export function checkResultBtn(ctx, r, refresh) {
  return h("button", { class: "btn gold", onclick: () => {
    const msg = h("div", { class: "msg err hidden" });
    const ok = h("button", { class: "btn", onclick: async () => {
      if (!confirm(`Approve the result of ${r.nameEn} and send it to the Founder?`)) return;
      ok.disabled = true;
      try { await updateDoc(doc(db, "results", r.id), { status: "approved", reviewedBy: ctx.uid, reviewedByName: ctx.name, reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() }); refresh(); }
      catch (e) { msg.textContent = "Could not approve: " + e.message; msg.className = "msg err"; ok.disabled = false; }
    } }, "Approve and send to the Founder");
    viewResult(r, { extra: [h("div", { class: "panel", style: "margin:0 0 16px" }, h("h3", { style: "margin:0 0 8px" }, "Check this result"),
      h("p", { style: "margin:0 0 12px;color:#34476e" }, "Check the name, class, every score, the total and the position. If something is wrong, press Return and write a message to the teacher."),
      h("div", { class: "acts" }, ok, returnResultBtn(r, refresh)), msg)] });
  } }, "Check");
}
export function publishResultBtn(ctx, r, refresh) {
  return h("button", { class: "btn gold", onclick: async () => {
    if (r.status !== "approved") return alert("The Dean must approve this result first.");
    if (!confirm(`Publish the result of ${r.nameEn}? It will carry your signature and the College stamp.`)) return;
    await updateDoc(doc(db, "results", r.id), { status: "published", publishedBy: ctx.uid, publishedAt: serverTimestamp(), updatedAt: serverTimestamp() }); refresh();
  } }, "Publish");
}
export const printResultBtn = (r) => h("button", { class: "btn", onclick: () => printSheet(r) }, "Print / PDF");
export function deleteResultBtn(r, refresh) {
  return h("button", { class: "btn line", style: "color:#b3261e;border-color:#b3261e", onclick: async () => {
    if (!confirm(`Delete the result of ${r.nameEn}? This cannot be undone.`)) return;
    await deleteDoc(doc(db, "results", r.id)); refresh();
  } }, "Delete");
}

// The Statement of Result (Primary, Junior and Senior only; Kindergarten has none).
export function statementBtn(r) {
  if (!RESULT_LEVELS[r.level] || !RESULT_LEVELS[r.level].statement) return "";
  return h("button", { class: "btn gold", onclick: () => {
    const holder = h("div", { style: "overflow:auto" });
    const node = statementNode(r);
    node.style.zoom = String(Math.min(1, (Math.min(innerWidth, 1000) - 64) / 794));
    holder.append(node);
    modal(h("div", { class: "acts", style: "margin-bottom:10px" }, h("button", { class: "btn", onclick: () => printSheet(r, "statement") }, "Print / PDF")), holder);
  } }, "Statement");
}
