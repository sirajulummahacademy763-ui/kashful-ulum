import { auth, db, fmt, h } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, orderBy, getDocs, doc, getDoc, addDoc, setDoc, updateDoc, arrayUnion }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const out = $("out");
let allStudents = [];

function notify(id, text, ok = true) {
  const el = $(id);
  el.textContent = text;
  el.className = "msg " + (ok ? "ok" : "err");
  el.classList.remove("hidden");
}

onAuthStateChanged(auth, async (user) => {
  if (!user) { location.href = "portal.html"; return; }
  const p = await getDoc(doc(db, "users", user.uid));
  if (!p.exists() || p.data().role !== "admin") {
    out.replaceChildren(h("p", { class: "msg err" }, "This page is for admins only."));
    return;
  }
  await Promise.all([loadApplications(), loadStudents()]);
});

async function loadApplications() {
  const snap = await getDocs(query(collection(db, "applications"), orderBy("createdAt", "desc")));
  const list = h("div", { class: "list" });
  if (snap.empty) list.append(h("p", { class: "empty" }, "No applications yet."));
  snap.docs.forEach((d) => {
    const a = d.data();
    const status = h("b", {}, a.status);
    const set = (s) => async () => {
      await updateDoc(doc(db, "applications", d.id), { status: s });
      status.textContent = s;
      if (s === "approved") {
        $("stName").value = a.fullName || "";
        $("stClass").value = a.className || "";
        window.switchAdminTab("students");
        notify("stMsg", "Application approved! Complete the admission number below to enroll the student.", true);
      }
    };
    list.append(h("div", { class: "item" },
      h("div", {}, h("b", {}, a.fullName),
        h("small", {}, `Class: ${a.className} · Born: ${a.dob}`),
        h("small", {}, `Guardian: ${a.guardianName} · ${a.guardianPhone} ${a.guardianEmail || ""}`)),
      h("div", { style: "display:flex;gap:10px;align-items:center" }, status,
        h("button", { class: "btn", style: "padding:8px 14px", onclick: set("approved") }, "Approve"),
        h("button", { class: "btn line", style: "padding:8px 14px", onclick: set("rejected") }, "Reject"))));
  });
  out.replaceChildren(list);
}

async function loadStudents() {
  const snap = await getDocs(collection(db, "students"));
  allStudents = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const list = h("div", { class: "list" });
  if (!allStudents.length) list.append(h("p", { class: "empty" }, "No enrolled students yet."));
  allStudents.forEach((s) => {
    const linkBtn = h("button", { class: "btn line", style: "padding:8px 12px" }, "Link Parent UID");
    linkBtn.onclick = async () => {
      const uid = prompt(`Enter Parent User UID to link to ${s.name}:`);
      if (!uid || !uid.trim()) return;
      await updateDoc(doc(db, "students", s.id), { guardianUids: arrayUnion(uid.trim()) });
      alert("Parent linked successfully!");
      loadStudents();
    };
    list.append(h("div", { class: "item" },
      h("div", {}, h("b", {}, s.name),
        h("small", {}, `Class: ${s.className || "-"} · Adm No: ${s.admissionNo || "-"}`),
        h("small", {}, `Linked Parents: ${(s.guardianUids || []).length}`)),
      linkBtn));
  });
  $("studentsList").replaceChildren(list);

  ["feeStudent", "attStudent", "resStudent"].forEach((selId) => {
    const sel = $(selId);
    sel.replaceChildren(
      h("option", { value: "" }, "-- Choose student --"),
      ...allStudents.map((s) => h("option", { value: s.id }, `${s.name} (${s.admissionNo || s.className || ""})`))
    );
  });
}

$("studentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const uid = $("stGuardianUid").value.trim();
    await addDoc(collection(db, "students"), {
      name: $("stName").value.trim(),
      admissionNo: $("stAdm").value.trim(),
      className: $("stClass").value.trim(),
      guardianUids: uid ? [uid] : []
    });
    $("studentForm").reset();
    notify("stMsg", "Student enrolled successfully!", true);
    await loadStudents();
  } catch {
    notify("stMsg", "Could not enroll student. Check your permissions.", false);
  }
});

$("roleForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await setDoc(doc(db, "users", $("roleUid").value.trim()), {
      email: $("roleEmail").value.trim(),
      name: $("roleName").value.trim(),
      role: $("roleType").value
    }, { merge: true });
    $("roleForm").reset();
    notify("roleMsg", "User role saved successfully!", true);
  } catch {
    notify("roleMsg", "Could not save user role.", false);
  }
});

$("feeStudent").addEventListener("change", () => loadInvoices($("feeStudent").value));

async function loadInvoices(studentId) {
  if (!studentId) {
    $("invoicesList").replaceChildren(h("p", { class: "empty" }, "Select a student above to view or mark invoices paid."));
    return;
  }
  const snap = await getDocs(collection(db, "students", studentId, "invoices"));
  const list = h("div", { class: "list" });
  if (snap.empty) list.append(h("p", { class: "empty" }, "No invoices for this student yet."));
  snap.docs.forEach((d) => {
    const inv = d.data();
    const right = h("div", { style: "display:flex;gap:10px;align-items:center" }, h("b", {}, fmt(inv.amount)));
    if (inv.status === "paid") {
      right.append(h("span", { class: "badge" }, "Paid"));
    } else {
      const btn = h("button", { class: "btn", style: "padding:8px 12px" }, "Mark Paid");
      btn.onclick = async () => {
        await updateDoc(doc(db, "students", studentId, "invoices", d.id), { status: "paid" });
        loadInvoices(studentId);
      };
      right.append(btn);
    }
    list.append(h("div", { class: "item" }, h("div", {}, h("b", {}, inv.name), h("small", {}, inv.group || "")), right));
  });
  $("invoicesList").replaceChildren(list);
}

$("feeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const studentId = $("feeStudent").value;
  if (!studentId) return notify("feeMsg", "Please select a student first.", false);
  try {
    await addDoc(collection(db, "students", studentId, "invoices"), {
      name: $("feeName").value.trim(),
      group: $("feeGroup").value,
      amount: Number($("feeAmount").value),
      status: "unpaid"
    });
    $("feeName").value = "";
    $("feeAmount").value = "";
    notify("feeMsg", "Invoice created!", true);
    await loadInvoices(studentId);
  } catch {
    notify("feeMsg", "Could not create invoice.", false);
  }
});

$("attForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const studentId = $("attStudent").value;
  if (!studentId) return notify("attMsg", "Please select a student first.", false);
  try {
    await addDoc(collection(db, "students", studentId, "attendance"), {
      date: $("attDate").value,
      status: $("attStatus").value
    });
    notify("attMsg", "Attendance saved!", true);
  } catch {
    notify("attMsg", "Could not save attendance.", false);
  }
});

$("resForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const studentId = $("resStudent").value;
  if (!studentId) return notify("resMsg", "Please select a student first.", false);
  try {
    await addDoc(collection(db, "students", studentId, "results"), {
      subject: $("resSubject").value.trim(),
      term: $("resTerm").value.trim(),
      score: Number($("resScore").value),
      grade: $("resGrade").value.trim(),
      published: $("resPublished").value === "true"
    });
    $("resSubject").value = "";
    $("resScore").value = "";
    $("resGrade").value = "";
    notify("resMsg", "Result saved!", true);
  } catch {
    notify("resMsg", "Could not save result.", false);
  }
});
