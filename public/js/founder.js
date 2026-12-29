import { h, db, $, guard, tabs, stat, certForm, certList, viewBtn, returnBtn, issueBtn, printBtn, revokeBtn, loadCertificates } from "./dash.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { LEVELS } from "./cert.js";
import { auth } from "./firebase.js";
import { loadResults, resultForm, resultList, viewResultBtn, returnResultBtn, publishResultBtn, printResultBtn, deleteResultBtn, statementBtn } from "./results.js";

// A second Firebase app lets the Founder create an account without being logged out.
const secondary = () => getAuth(getApps().find((a) => a.name === "secondary") || initializeApp(firebaseConfig, "secondary"));

guard(["founder"], (ctx) => {
  let tab = "overview", editing = null;
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const [items, results] = await Promise.all([loadCertificates(ctx), loadResults(ctx).catch(() => [])]);
    const n = (s) => items.filter((c) => c.status === s).length;
    const refresh = () => draw();
    const body = h("div");
    if (editing && tab === "newresult") {
      body.append(resultForm(ctx, editing, () => { editing = null; tab = "results"; draw(); }));
    } else if (tab === "newresult") {
      body.append(resultForm(ctx, null, () => { tab = "results"; draw(); }));
    } else if (tab === "results") {
      const ready = results.filter((r) => r.status === "approved");
      body.append(h("div", { style: "margin-bottom:14px" }, h("button", { class: "btn", onclick: () => { editing = null; tab = "newresult"; draw(); } }, "New result")),
        h("h2", { style: "font-size:22px;margin:0 0 10px" }, `Approved by the Dean, ready to publish (${ready.length})`),
        resultList(ready, (r) => [viewResultBtn(r), publishResultBtn(ctx, r, refresh), returnResultBtn(r, refresh)]),
        h("h2", { style: "font-size:22px;margin:24px 0 10px" }, "All results"),
        resultList(results, (r) => [viewResultBtn(r),
          r.status === "published" ? [printResultBtn(r), statementBtn(r)] : [h("button", { class: "btn line", onclick: () => { editing = r; tab = "newresult"; draw(); } }, "Edit"),
            ["submitted", "approved"].includes(r.status) ? returnResultBtn(r, refresh) : "", deleteResultBtn(r, refresh)]]));
    } else if (editing) {
      body.append(certForm(ctx, editing, () => { editing = null; tab = "certs"; draw(); }));
    } else if (tab === "overview") {
      const wait = items.filter((c) => c.status === "signed");
      const withDean = items.filter((c) => ["submitted", "reviewed"].includes(c.status)).length;
      let nTeach = 0, nDean = 0;
      try { const us = await getDocs(query(collection(db, "users"), where("role", "in", ["dean", "staff", "teacher"]))); us.forEach((d) => { d.data().role === "dean" ? nDean++ : nTeach++; }); } catch (e) {}
      let nStud = 0, nApps = 0;
      try { nStud = (await getDocs(collection(db, "students"))).size; } catch (e) {}
      try { nApps = (await getDocs(query(collection(db, "applications"), where("status", "==", "new")))).size; } catch (e) {}
      const rs = (s) => results.filter((r) => r.status === s).length;
      const go = (t, nw) => () => { tab = t; editing = null; draw(); };
      body.append(h("div", { class: "stats" }, stat("Certificates ready to issue", wait.length), stat("Certificates with the Dean", withDean), stat("Certificates issued", n("issued")), stat("Results ready to publish", rs("approved")), stat("Results with the Dean", rs("submitted")), stat("Results published", rs("published")), stat("Students", nStud), stat("New applications", nApps), stat("Teachers", nTeach), stat("Deans", nDean)),
        h("div", { class: "acts", style: "margin:0 0 18px" },
          h("button", { class: "btn", onclick: () => { tab = "new"; editing = null; draw(); } }, "New certificate"),
          h("button", { class: "btn", onclick: () => { tab = "newresult"; editing = null; draw(); } }, "New result"),
          h("button", { class: "btn line", onclick: go("accounts") }, "Teachers and accounts"),
          h("a", { class: "btn line", href: "admin.html" }, "Admission applications")),
        h("h2", { style: "font-size:22px" }, "Signed by the Dean, waiting for you"),
        certList(wait, (c) => [viewBtn(c), issueBtn(ctx, c, refresh), returnBtn(c, refresh)]));
    } else if (tab === "certs") {
      body.append(h("div", { style: "margin-bottom:14px" }, h("button", { class: "btn", onclick: () => { editing = null; tab = "new"; draw(); } }, "New certificate")),
        certList(items, (c) => [viewBtn(c),
          c.status === "issued" ? [printBtn(c), revokeBtn(c, refresh)] : c.status === "revoked" ? "" : [
            c.status === "signed" ? issueBtn(ctx, c, refresh) : "",
            h("button", { class: "btn line", onclick: () => { editing = c; draw(); } }, "Edit"),
            ["submitted", "reviewed", "signed"].includes(c.status) ? returnBtn(c, refresh) : ""]]));
    } else if (tab === "new") {
      body.append(certForm(ctx, null, () => { tab = "certs"; draw(); }));
    } else if (tab === "accounts") {
      body.append(await accountsPanel(ctx, refresh));
    }
    root.replaceChildren(h("h1", { style: "margin:0 0 14px" }, "Founder dashboard"),
      tabs([["overview", "Overview"], ["certs", "Certificates"], ["results", "Results"], ["accounts", "Accounts"]], tab === "new" ? "certs" : tab === "newresult" ? "results" : tab, (t) => { tab = t; editing = null; draw(); }), body);
  }
  draw();
});

// Which class levels a teacher may write certificates for.
const levelBoxes = (selected = []) => h("div", { class: "lvls", style: "display:flex;flex-wrap:wrap;gap:8px 18px" },
  [...Object.entries(LEVELS), ["kg", { label: "Kindergarten (results only)" }]].map(([k, v]) => h("label", { style: "display:flex;gap:8px;align-items:center;font-weight:600" },
    h("input", { type: "checkbox", value: k, ...(selected.includes(k) ? { checked: "" } : {}), style: "width:22px;height:22px" }), v.label)));
const pickedLevels = (box) => [...box.querySelectorAll("input:checked")].map((i) => i.value);

async function accountsPanel(ctx, refresh) {
  const snap = await getDocs(query(collection(db, "users"), where("role", "in", ["dean", "staff", "teacher"])));
  const users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const msg = h("div", { class: "msg ok hidden" });
  const say = (t, ok) => { msg.textContent = t; msg.className = "msg " + (ok ? "ok" : "err"); };
  const f = (id, label, attrs = {}) => h("div", { class: "field" }, h("label", { for: id }, label), h("input", { id, ...attrs }));
  const role = h("select", { id: "arole", onchange: () => { lvlField.style.display = role.value === "staff" ? "" : "none"; } },
    h("option", { value: "staff" }, "Staff (teacher)"), h("option", { value: "dean" }, "Dean"));
  const lvlBox = levelBoxes();
  const lvlField = h("div", { class: "field" }, h("label", {}, "Teaches (choose one or more)"), lvlBox);
  const form = h("form", { class: "panel", onsubmit: async (e) => {
    e.preventDefault();
    const g = (id) => form.querySelector("#" + id).value.trim();
    const name = g("aname"), email = g("aemail"), pass = form.querySelector("#apass").value;
    if (pass.length < 8) return say("The temporary password needs at least 8 characters.", false);
    const levels = role.value === "staff" ? pickedLevels(lvlBox) : [];
    if (role.value === "staff" && !levels.length) return say("Choose at least one level this teacher teaches: Primary, Junior, Senior, Qur'an Ijazah or Kindergarten.", false);
    btn.disabled = true;
    try {
      const sa = secondary();
      const cred = await createUserWithEmailAndPassword(sa, email, pass);
      await signOut(sa);
      await setDoc(doc(db, "users", cred.user.uid), { name, email, role: role.value, ...(role.value === "staff" ? { levels } : {}), active: true, createdAt: serverTimestamp(), createdBy: ctx.uid });
      say(`Account created for ${name}. Give them the email and the temporary password; they can use "Forgot password" to choose their own.`, true);
      form.reset(); lvlBox.querySelectorAll("input").forEach((i) => (i.checked = false)); setTimeout(refresh, 1800);
    } catch (err) {
      say(err.code === "auth/email-already-in-use" ? "That email already has an account." : "Could not create the account: " + err.message, false);
    }
    btn.disabled = false;
  } },
    h("h2", { style: "font-size:22px;margin:0 0 6px" }, "Create an account"),
    h("p", { style: "color:#34476e;margin:0 0 14px" }, "Only you can create Dean and Staff accounts."),
    h("div", { class: "row2" }, f("aname", "Full name", { required: "" }), f("aemail", "Email", { type: "email", required: "", autocomplete: "off" })),
    h("div", { class: "row2" }, h("div", { class: "field" }, h("label", { for: "arole" }, "Role"), role),
      f("apass", "Temporary password (8+ characters)", { type: "text", required: "", autocomplete: "off" })), lvlField);
  const btn = h("button", { class: "btn", type: "submit" }, "Create account");
  form.append(btn, msg);

  const list = h("div", { class: "list", style: "margin-top:20px" }, users.length ? users.map((u) => h("div", { class: "item" },
    h("div", {}, h("b", {}, u.name || u.email), h("small", {}, `${u.email || ""} · ${u.role === "dean" ? "Dean" : "Staff"}${u.active === false ? " · OFF" : ""}`),
      u.role === "dean" ? "" : h("small", { class: (u.levels || []).length ? "" : "bad-t" },
        (u.levels || []).length ? "Teaches: " + u.levels.map((k) => LEVELS[k]?.label || (k === "kg" ? "Kindergarten" : k)).join(", ") : "No level assigned yet")),
    h("div", { class: "acts" },
      u.role === "dean" ? "" : h("button", { class: "btn line", onclick: () => changeLevels(u) }, "Change level"),
      h("button", { class: "btn line", onclick: async () => { await sendPasswordResetEmail(auth, u.email); say("Password reset email sent to " + u.email, true); } }, "Reset password"),
      h("button", { class: "btn line", onclick: async () => { await updateDoc(doc(db, "users", u.id), { active: u.active === false }); refresh(); } },
        u.active === false ? "Turn on" : "Turn off")))) : h("p", { class: "empty" }, "No Dean or Staff accounts yet."));
  function changeLevels(u) {
    const box = levelBoxes(u.levels || []), note = h("div", { class: "msg err hidden" });
    const m = h("div", { class: "modal" }, h("div", { class: "box", style: "max-width:520px" },
      h("h2", { style: "margin:0 0 6px;font-size:22px" }, u.name || u.email),
      h("p", { style: "color:#34476e" }, "Choose the levels this teacher may write certificates for."), box,
      h("div", { class: "acts", style: "margin-top:16px" },
        h("button", { class: "btn", onclick: async () => {
          const levels = pickedLevels(box);
          if (!levels.length) { note.textContent = "Choose at least one level."; note.className = "msg err"; return; }
          await updateDoc(doc(db, "users", u.id), { levels }); m.remove(); refresh();
        } }, "Save"), h("button", { class: "btn line", onclick: () => m.remove() }, "Cancel")), note));
    document.body.append(m);
  }
  return h("div", {}, form, list);
}
