import { h, db, $, guard, tabs, stat, certList, viewBtn, returnBtn, loadCertificates } from "./dash.js";
import { collection, query, where, getDocs, doc, updateDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

guard(["dean"], (ctx) => {
  let tab = "overview";
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const [items, us] = await Promise.all([loadCertificates(ctx), getDocs(query(collection(db, "users"), where("role", "in", ["staff", "teacher"])))]);
    const staff = us.docs.map((d) => ({ id: d.id, ...d.data() }));
    const n = (s) => items.filter((c) => c.status === s).length;
    const body = h("div");
    if (tab === "overview") {
      body.append(h("div", { class: "stats" }, stat("Teachers / staff", staff.filter((s) => s.active !== false).length), stat("Waiting for review", n("submitted")),
        stat("Reviewed, waiting for Founder", n("reviewed")), stat("Issued", n("issued"))),
        h("p", { style: "color:#34476e" }, "Review what your teachers send. Reviewed certificates go to the Founder, who alone issues them. You can also send one back with a note."));
    } else if (tab === "teachers") {
      body.append(h("div", { class: "list" }, staff.length ? staff.map((s) => {
        const mine = items.filter((c) => c.createdBy === s.id);
        return h("div", { class: "item" }, h("div", {}, h("b", {}, s.name || s.email), h("small", {}, s.email || "")),
          h("div", {}, h("small", {}, `${mine.length} certificates · ${mine.filter((c) => c.status === "issued").length} issued`),
            s.active === false ? h("small", { class: "bad-t" }, "Account off") : ""));
      }) : h("p", { class: "empty" }, "No staff accounts yet. The Founder creates them.")));
    } else {
      const refresh = () => draw();
      body.append(certList(items, (c) => [viewBtn(c),
        c.status === "submitted" ? h("button", { class: "btn", onclick: async () => {
          await updateDoc(doc(db, "certificates", c.id), { status: "reviewed", reviewedBy: ctx.uid, reviewedByName: ctx.name, reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() });
          refresh(); } }, "Mark reviewed") : "",
        c.status === "submitted" ? returnBtn(c, refresh) : ""]));
    }
    root.replaceChildren(h("h1", { style: "margin:0 0 14px" }, "Dean dashboard"),
      tabs([["overview", "Overview"], ["teachers", "Teachers"], ["certs", "All certificates"]], tab, (t) => { tab = t; draw(); }), body);
  }
  draw();
});
