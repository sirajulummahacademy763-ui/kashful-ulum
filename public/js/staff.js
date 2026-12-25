import { LEVELS } from "./cert.js";
import { h, $, guard, tabs, stat, certForm, certList, viewBtn, loadCertificates, previewModal } from "./dash.js";
import { RESULT_LEVELS } from "./results-view.js";
import { resultForm, resultList, viewResultBtn, loadResults } from "./results.js";

guard(["staff"], (ctx) => {
  let tab = "mine", editing = null;
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const [items, results] = await Promise.all([loadCertificates(ctx), loadResults(ctx).catch(() => [])]);
    const body = h("div");
    const go = (t) => { tab = t; editing = null; draw(); };
    const mine = ctx.profile.levels || [];
    const head = [h("h1", { style: "margin:0 0 14px" }, `Welcome, ${ctx.name}`),
      mine.length ? h("p", { style: "color:#34476e;margin:0 0 14px" }, "You teach: " + mine.map((k) => LEVELS[k]?.label || RESULT_LEVELS[k]?.label || k).join(", "))
                  : h("p", { class: "msg err" }, "The Founder has not given you a class level yet, so you cannot write certificates. Please ask the Founder."),
      tabs([["mine", "My certificates"], ["new", "New certificate"], ["results", "My results"], ["newresult", "New result"]], (editing && tab !== "newresult") ? "new" : tab, go)];
    const canResults = mine.some((k) => RESULT_LEVELS[k]);
    if (tab === "newresult") {
      body.append(canResults ? resultForm(ctx, editing, () => go("results"))
        : h("p", { class: "msg err" }, "Result sheets are for Primary, Junior and Senior classes. Your level has none."));
    } else if (tab === "results") {
      body.append(resultList(results, (r) => [viewResultBtn(r),
        ["draft", "returned"].includes(r.status) ? h("button", { class: "btn", onclick: () => { editing = r; tab = "newresult"; draw(); } }, "Edit") : ""], { showStaff: false }));
    } else if ((tab === "new" || editing) && mine.some((k) => LEVELS[k])) {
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
