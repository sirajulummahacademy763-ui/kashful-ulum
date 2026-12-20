import { h, db, $, guard, tabs, stat, certForm, certList, viewBtn, returnBtn, issueBtn, printBtn, revokeBtn, loadCertificates } from "./dash.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, getDocs, doc, setDoc, updateDoc, deleteDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { auth } from "./firebase.js";

// A second Firebase app lets the Founder create an account without being logged out.
const secondary = () => getAuth(getApps().find((a) => a.name === "secondary") || initializeApp(firebaseConfig, "secondary"));

guard(["founder"], (ctx) => {
  let tab = "overview", editing = null;
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const items = await loadCertificates(ctx);
    const n = (s) => items.filter((c) => c.status === s).length;
    const refresh = () => draw();
    const body = h("div");
    if (editing) {
      body.append(certForm(ctx, editing, () => { editing = null; tab = "certs"; draw(); }));
    } else if (tab === "overview") {
      const wait = items.filter((c) => c.status === "signed");
      const withDean = items.filter((c) => ["submitted", "reviewed"].includes(c.status)).length;
      body.append(h("div", { class: "stats" }, stat("Signed, ready to issue", wait.length), stat("With the Dean", withDean), stat("Issued", n("issued")), stat("Returned to staff", n("returned")), stat("Drafts", n("draft"))),
        h("h2", { style: "font-size:22px" }, "Signed by the Dean, waiting for you"),
        certList(wait, (c) => [viewBtn(c), issueBtn(ctx, c, refresh), returnBtn(c, refresh)]),
        h("p", { style: "margin-top:20px" }, h("a", { href: "admin.html" }, "Admission applications")));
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
      tabs([["overview", "Overview"], ["certs", "Certificates"], ["accounts", "Accounts"]], tab === "new" ? "certs" : tab, (t) => { tab = t; editing = null; draw(); }), body);
  }
  draw();
});

async function accountsPanel(ctx, refresh) {
  const snap = await getDocs(query(collection(db, "users"), where("role", "in", ["dean", "staff", "teacher"])));
  const users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const msg = h("div", { class: "msg ok hidden" });
  const say = (t, ok) => { msg.textContent = t; msg.className = "msg " + (ok ? "ok" : "err"); };
  const f = (id, label, attrs = {}) => h("div", { class: "field" }, h("label", { for: id }, label), h("input", { id, ...attrs }));
  const role = h("select", { id: "arole" }, h("option", { value: "staff" }, "Staff (teacher)"), h("option", { value: "dean" }, "Dean"));
  const form = h("form", { class: "panel", onsubmit: async (e) => {
    e.preventDefault();
    const g = (id) => form.querySelector("#" + id).value.trim();
    const name = g("aname"), email = g("aemail"), pass = form.querySelector("#apass").value;
    if (pass.length < 8) return say("The temporary password needs at least 8 characters.", false);
    btn.disabled = true;
    try {
      const sa = secondary();
      const cred = await createUserWithEmailAndPassword(sa, email, pass);
      await signOut(sa);
      await setDoc(doc(db, "users", cred.user.uid), { name, email, role: role.value, active: true, createdAt: serverTimestamp(), createdBy: ctx.uid });
      say(`Account created for ${name}. Give them the email and the temporary password; they can use "Forgot password" to choose their own.`, true);
      form.reset(); setTimeout(refresh, 1800);
    } catch (err) {
      say(err.code === "auth/email-already-in-use" ? "That email already has an account." : "Could not create the account: " + err.message, false);
    }
    btn.disabled = false;
  } },
    h("h2", { style: "font-size:22px;margin:0 0 6px" }, "Create an account"),
    h("p", { style: "color:#34476e;margin:0 0 14px" }, "Only you can create Dean and Staff accounts."),
    h("div", { class: "row2" }, f("aname", "Full name", { required: "" }), f("aemail", "Email", { type: "email", required: "", autocomplete: "off" })),
    h("div", { class: "row2" }, h("div", { class: "field" }, h("label", { for: "arole" }, "Role"), role),
      f("apass", "Temporary password (8+ characters)", { type: "text", required: "", autocomplete: "off" })));
  const btn = h("button", { class: "btn", type: "submit" }, "Create account");
  form.append(btn, msg);

  const list = h("div", { class: "list", style: "margin-top:20px" }, users.length ? users.map((u) => h("div", { class: "item" },
    h("div", {}, h("b", {}, u.name || u.email), h("small", {}, `${u.email || ""} · ${u.role === "dean" ? "Dean" : "Staff"}${u.active === false ? " · OFF" : ""}`)),
    h("div", { class: "acts" },
      h("button", { class: "btn line", onclick: async () => { await sendPasswordResetEmail(auth, u.email); say("Password reset email sent to " + u.email, true); } }, "Reset password"),
      h("button", { class: "btn line", onclick: async () => { await updateDoc(doc(db, "users", u.id), { active: u.active === false }); refresh(); } },
        u.active === false ? "Turn on" : "Turn off")))) : h("p", { class: "empty" }, "No Dean or Staff accounts yet."));
  return h("div", {}, form, list);
}
