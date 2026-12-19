import { auth, db, functions, fmt, h } from "./firebase.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, sendPasswordResetEmail }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, orderBy, limit, getDocs, doc, getDoc }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js";

const $ = (id) => document.getElementById(id);
const state = { user: null, profile: null, students: [], student: null, tab: "overview" };
const TABS = [["overview", "Overview"], ["fees", "Fees"], ["attendance", "Attendance"], ["results", "Results"]];

function showMsg(text) { const m = $("loginMsg"); m.textContent = text; m.classList.remove("hidden"); }

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginMsg").classList.add("hidden");
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (err) {
    const bad = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"];
    showMsg(bad.includes(err.code) ? "Wrong email or password." : "Login problem: " + (err.code || err.message));
  }
});

$("forgot").addEventListener("click", async (e) => {
  e.preventDefault();
  const email = $("email").value.trim();
  if (!email) return showMsg("Type your email first, then press Forgot password.");
  try { await sendPasswordResetEmail(auth, email); showMsg("If that email has an account, a reset link is on its way."); }
  catch { showMsg("Could not send the reset email. Check the address."); }
});

$("logout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  state.user = user;
  if (!user) {
    $("app").classList.add("hidden");
    $("login").classList.remove("hidden");
    return;
  }
  $("login").classList.add("hidden");
  $("app").classList.remove("hidden");
  const p = await getDoc(doc(db, "users", user.uid));
  state.profile = p.exists() ? p.data() : { role: "parent", name: user.email };
  $("who").textContent = state.profile.name || user.email;

  const HOME = { founder: "founder.html", admin: "founder.html", dean: "dean.html", staff: "staff.html", teacher: "staff.html" };
  if (HOME[state.profile.role] && state.profile.active !== false) { location.href = HOME[state.profile.role]; return; }

  if (state.profile.role !== "parent") {
    $("side").replaceChildren();
    const kids = [h("h2", {}, "Staff account"), h("p", {}, "Staff tools are on the admin page.")];
    if (state.profile.role === "admin") kids.push(h("a", { class: "btn", href: "admin.html" }, "Open admin page"));
    $("content").replaceChildren(...kids);
    return;
  }

  const snap = await getDocs(query(collection(db, "students"), where("guardianUids", "array-contains", user.uid)));
  state.students = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  state.student = state.students[0] || null;
  render();
});

function render() {
  const side = $("side");
  side.replaceChildren(...TABS.map(([id, label]) =>
    h("button", { class: state.tab === id ? "on" : "", onclick: () => { state.tab = id; render(); } }, label)));
  const c = $("content");
  if (!state.student) {
    c.replaceChildren(h("h2", {}, "No student linked yet"),
      h("p", {}, "Your account is not linked to a student. Please contact the school office."));
    return;
  }
  const head = [];
  if (state.students.length > 1) {
    const sel = h("select", { "aria-label": "Choose child", onchange: (e) => {
      state.student = state.students.find((s) => s.id === e.target.value); render(); } },
      state.students.map((s) => h("option", { value: s.id }, s.name)));
    sel.value = state.student.id;
    head.push(h("div", { class: "field", style: "max-width:320px" }, sel));
  }
  c.replaceChildren(...head, h("div", { id: "tabBody" }, h("p", { class: "empty" }, "Loading...")));
  const body = { overview, fees, attendance, results }[state.tab];
  body().catch(() => $("tabBody").replaceChildren(h("p", { class: "msg err" }, "Could not load. Please try again.")));
}

const sub = (name) => collection(db, "students", state.student.id, name);

async function overview() {
  const [inv, att] = await Promise.all([
    getDocs(sub("invoices")),
    getDocs(query(sub("attendance"), orderBy("date", "desc"), limit(5)))
  ]);
  const owing = inv.docs.map((d) => d.data()).filter((i) => i.status !== "paid").reduce((t, i) => t + Number(i.amount), 0);
  const present = att.docs.filter((d) => d.data().status === "present").length;
  $("tabBody").replaceChildren(
    h("h2", {}, state.student.name),
    h("p", {}, `Class: ${state.student.className || "-"} · Admission no: ${state.student.admissionNo || "-"}`),
    h("div", { class: "stats" },
      h("div", { class: "stat" }, h("small", {}, "FEES BALANCE"), h("strong", {}, fmt(owing))),
      h("div", { class: "stat" }, h("small", {}, "LAST 5 SESSIONS"), h("strong", {}, `${present} of ${att.size} present`))));
}

async function fees() {
  const params = new URLSearchParams(location.search);
  const snap = await getDocs(sub("invoices"));
  const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const list = h("div", { class: "list" });
  if (!rows.length) list.append(h("p", { class: "empty" }, "No fees have been set for this student yet."));
  rows.forEach((r) => {
    const right = h("div", { style: "display:flex;gap:14px;align-items:center" }, h("b", {}, fmt(r.amount)));
    if (r.status === "paid") right.append(h("span", { class: "badge" }, "Paid"));
    else {
      const btn = h("button", { class: "btn" }, "Pay with Paystack");
      btn.addEventListener("click", async () => {
        btn.disabled = true; btn.textContent = "Opening...";
        try {
          const res = await httpsCallable(functions, "initPayment")({ studentId: state.student.id, invoiceId: r.id });
          location.href = res.data.url;
        } catch {
          btn.disabled = false; btn.textContent = "Pay with Paystack";
          alert("Could not start the payment. Please try again.");
        }
      });
      right.append(btn);
    }
    list.append(h("div", { class: "item" }, h("div", {}, h("b", {}, r.name), h("small", {}, r.group || "")), right));
  });
  const note = params.get("reference")
    ? [h("div", { class: "msg ok" }, "Thank you. Your payment is being confirmed; refresh in a moment to see it marked Paid.")] : [];
  $("tabBody").replaceChildren(h("h2", {}, "Fees"), ...note, list);
}

async function attendance() {
  const snap = await getDocs(query(sub("attendance"), orderBy("date", "desc"), limit(30)));
  const list = h("div", { class: "list" });
  if (snap.empty) list.append(h("p", { class: "empty" }, "No attendance recorded yet."));
  snap.docs.forEach((d) => {
    const a = d.data();
    list.append(h("div", { class: "item" }, h("b", {}, a.date),
      h("span", { class: a.status === "present" ? "ok-t" : "bad-t" }, a.status === "present" ? "Present" : "Absent")));
  });
  $("tabBody").replaceChildren(h("h2", {}, "Attendance"), list);
}

async function results() {
  // Must filter on published == true: the security rules only allow parents to read published results.
  const snap = await getDocs(query(sub("results"), where("published", "==", true)));
  const list = h("div", { class: "list" });
  if (snap.empty) list.append(h("p", { class: "empty" }, "No results have been published yet."));
  snap.docs.forEach((d) => {
    const r = d.data();
    list.append(h("div", { class: "item" }, h("div", {}, h("b", {}, r.subject), h("small", {}, r.term || "")),
      h("div", {}, h("b", {}, String(r.score)), ` · ${r.grade || ""}`)));
  });
  $("tabBody").replaceChildren(h("h2", {}, "Results"), list);
}
