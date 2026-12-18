import { auth, db, fmt, h } from "./firebase.js";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, arrayUnion }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const state = { tab: "overview", students: [], student: null, signup: false };

const tabs = [
  ["overview", "Overview"],
  ["fees", "Fees"],
  ["attendance", "Attendance"],
  ["results", "Results"]
];

$("toggleMode").addEventListener("click", (e) => {
  e.preventDefault();
  state.signup = !state.signup;
  $("loginMsg").classList.add("hidden");
  $("authTitle").textContent = state.signup ? "Create your password" : "College portal";
  $("authSub").textContent = state.signup
    ? "Enter the email registered with the school and choose a password (at least 6 characters)."
    : "For enrolled students, parents, teachers and staff.";
  $("passLabel").textContent = state.signup ? "Choose a password (min 6 characters)" : "Password";
  $("authBtn").textContent = state.signup ? "Create Password & Enter" : "Login";
  $("toggleMode").innerHTML = state.signup
    ? "<b>Already have a password? Login</b>"
    : "<b>First time here? Create your password</b>";
});

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginMsg").classList.add("hidden");
  $("loginMsg").className = "msg err hidden";
  const email = $("email").value.trim().toLowerCase();
  const pass = $("password").value;

  try {
    if (state.signup) {
      await createUserWithEmailAndPassword(auth, email, pass);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (err) {
    if (err.code === "auth/email-already-in-use") {
      $("loginMsg").textContent = "This email already has a password. Switch to Login above.";
    } else if (err.code === "auth/weak-password") {
      $("loginMsg").textContent = "Password must be at least 6 characters.";
    } else {
      $("loginMsg").textContent = "Wrong email or password.";
    }
    $("loginMsg").classList.remove("hidden");
  }
});

$("forgot").addEventListener("click", async (e) => {
  e.preventDefault();
  const email = $("email").value.trim();
  if (!email) {
    $("loginMsg").textContent = "Type your email above first, then click Forgot password.";
    $("loginMsg").classList.remove("hidden");
    return;
  }
  await sendPasswordResetEmail(auth, email);
  $("loginMsg").textContent = "Password reset link sent to your email.";
  $("loginMsg").className = "msg ok";
  $("loginMsg").classList.remove("hidden");
});

$("logout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  $("login").classList.toggle("hidden", !!user);
  $("app").classList.toggle("hidden", !user);
  if (!user) return;
  $("who").textContent = user.email;

  const email = (user.email || "").toLowerCase();
  const userRef = doc(db, "users", user.uid);
  let profile = await getDoc(userRef);

  if (!profile.exists() && email) {
    const inv = await getDoc(doc(db, "invites", email));
    const data = inv.exists()
      ? { email, name: inv.data().name || "", role: inv.data().role || "parent" }
      : { email, name: "", role: "parent" };
    await setDoc(userRef, data);
    profile = await getDoc(userRef);
  }

  const role = profile.exists() ? profile.data().role : "parent";
  if (role !== "parent") {
    $("side").innerHTML = "";
    $("content").replaceChildren(
      h("h1", {}, "Staff account"),
      h("p", {}, "Staff tools are on the admin page."),
      h("a", { class: "btn", href: "admin.html" }, "Open admin page")
    );
    return;
  }

  if (email) {
    const byEmail = await getDocs(query(collection(db, "students"), where("guardianEmails", "array-contains", email)));
    for (const s of byEmail.docs) {
      if (!(s.data().guardianUids || []).includes(user.uid)) {
        await updateDoc(doc(db, "students", s.id), { guardianUids: arrayUnion(user.uid) });
      }
    }
  }

  const snap = await getDocs(query(collection(db, "students"), where("guardianUids", "array-contains", user.uid)));
  state.students = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  state.student = state.students[0] || null;
  renderNav();
  render();
});

function renderNav() {
  $("side").replaceChildren(...tabs.map(([id, label]) => {
    const b = h("button", { class: id === state.tab ? "on" : "" }, label);
    b.onclick = () => { state.tab = id; renderNav(); render(); };
    return b;
  }));
}

async function render() {
  const out = $("content");
  if (!state.student) {
    out.replaceChildren(
      h("h1", {}, "No student linked yet"),
      h("p", {}, "Your account is not linked to a student. Please contact the school office.")
    );
    return;
  }
  const s = state.student;
  const head = h("div", { class: "panel", style: "max-width:100%;margin-bottom:20px" },
    h("h1", {}, s.name),
    h("p", { style: "color:#34476e;margin:0" }, `Class: ${s.className || "-"} · Admission number: ${s.admissionNo || "-"}`));

  if (state.students.length > 1) {
    const sel = h("select", { style: "margin-top:12px;max-width:300px" },
      ...state.students.map((x) => h("option", { value: x.id, selected: x.id === s.id }, x.name)));
    sel.onchange = () => { state.student = state.students.find((x) => x.id === sel.value); render(); };
    head.append(sel);
  }

  if (state.tab === "overview") {
    out.replaceChildren(head, h("p", {}, "Choose Fees, Attendance or Results on the left."));
    return;
  }
  if (state.tab === "fees") {
    const snap = await getDocs(collection(db, "students", s.id, "invoices"));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const groups = ["Development fees", "Exam fees", "Madrasah material fees"];
    const blocks = groups.map((g) => {
      const rows = items.filter((i) => i.group === g);
      const list = h("div", { class: "list" });
      if (!rows.length) list.append(h("p", { class: "empty" }, "Nothing billed here yet."));
      rows.forEach((i) => {
        const right = h("div", { style: "display:flex;gap:12px;align-items:center" }, h("b", {}, fmt(i.amount)));
        if (i.status === "paid") right.append(h("span", { class: "badge" }, "Paid"));
        else {
          const b = h("button", { class: "btn", style: "padding:9px 14px" }, "Pay now");
          b.onclick = () => pay(i);
          right.append(b);
        }
        list.append(h("div", { class: "item" }, h("div", {}, h("b", {}, i.name)), right));
      });
      return h("div", {}, h("h2", {}, g), list);
    });
    out.replaceChildren(head, ...blocks);
    return;
  }
  if (state.tab === "attendance") {
    const snap = await getDocs(collection(db, "students", s.id, "attendance"));
    const list = h("div", { class: "list" });
    if (snap.empty) list.append(h("p", { class: "empty" }, "No attendance recorded yet."));
    snap.docs.forEach((d) => {
      const a = d.data();
      list.append(h("div", { class: "item" }, h("b", {}, a.date), h("span", {}, a.status)));
    });
    out.replaceChildren(head, h("h2", {}, "Attendance"), list);
    return;
  }
  if (state.tab === "results") {
    const snap = await getDocs(query(collection(db, "students", s.id, "results"), where("published", "==", true)));
    const list = h("div", { class: "list" });
    if (snap.empty) list.append(h("p", { class: "empty" }, "No published results yet."));
    snap.docs.forEach((d) => {
      const r = d.data();
      list.append(h("div", { class: "item" },
        h("div", {}, h("b", {}, r.subject), h("small", {}, r.term)),
        h("b", {}, `${r.score} (${r.grade})`)));
    });
    out.replaceChildren(head, h("h2", {}, "Results"), list);
  }
}

function pay(invoice) {
  alert(`Payment for "${invoice.name}" (${fmt(invoice.amount)}) will open your payment provider once configured in js/portal.js.`);
}
