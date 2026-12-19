import { auth, db, h } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, orderBy, getDocs, doc, getDoc, updateDoc }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const out = document.getElementById("out");

onAuthStateChanged(auth, async (user) => {
  if (!user) { location.href = "portal.html"; return; }
  const p = await getDoc(doc(db, "users", user.uid));
  if (!p.exists() || !["admin", "founder"].includes(p.data().role)) {
    out.replaceChildren(h("p", { class: "msg err" }, "This page is for admins only."));
    return;
  }
  load();
});

async function load() {
  const snap = await getDocs(query(collection(db, "applications"), orderBy("createdAt", "desc")));
  const list = h("div", { class: "list" });
  if (snap.empty) list.append(h("p", { class: "empty" }, "No applications yet."));
  snap.docs.forEach((d) => {
    const a = d.data();
    const status = h("b", {}, a.status);
    const set = (s) => async () => { await updateDoc(doc(db, "applications", d.id), { status: s }); status.textContent = s; };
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
