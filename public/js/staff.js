import { h, $, guard, tabs, stat, certForm, certList, viewBtn, loadCertificates, previewModal } from "./dash.js";

guard(["staff"], (ctx) => {
  let tab = "mine", editing = null;
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const items = await loadCertificates(ctx);
    const body = h("div");
    const go = (t) => { tab = t; editing = null; draw(); };
    const head = [h("h1", { style: "margin:0 0 14px" }, `Welcome, ${ctx.name}`),
      tabs([["mine", "My certificates"], ["new", "New certificate"]], editing ? "new" : tab, go)];
    if (tab === "new" || editing) {
      body.append(certForm(ctx, editing, () => go("mine")));
    } else {
      const n = (s) => items.filter((c) => c.status === s).length;
      body.append(h("div", { class: "stats" }, stat("Drafts", n("draft") + n("returned")), stat("With the Dean or Founder", n("submitted") + n("reviewed") + n("signed")), stat("Issued", n("issued"))),
        certList(items, (c) => [viewBtn(c),
          ["draft", "returned"].includes(c.status) ? h("button", { class: "btn", onclick: () => { editing = c; draw(); } }, "Edit") : ""], { showStaff: false }));
    }
    root.replaceChildren(...head, body);
  }
  draw();
});
