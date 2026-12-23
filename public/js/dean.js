import { h, db, $, guard, tabs, stat, certList, viewBtn, returnBtn, loadCertificates, previewModal } from "./dash.js";
import { cleanSignature } from "./sigclean.js";
import { loadResults, resultList, viewResultBtn, checkResultBtn } from "./results.js";
import { collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const WITH_DEAN = ["submitted", "reviewed"];

guard(["dean"], (ctx) => {
  let tab = "certs";
  async function draw() {
    const root = $("root");
    root.replaceChildren(h("p", { class: "empty" }, "Loading..."));
    const [items, us, sigSnap, results] = await Promise.all([
      loadCertificates(ctx),
      getDocs(query(collection(db, "users"), where("role", "in", ["staff", "teacher"]))),
      getDoc(doc(db, "signatures", ctx.uid)), loadResults(ctx).catch(() => [])]);
    const resWaiting = results.filter((r) => r.status === "submitted");
    const staff = us.docs.map((d) => ({ id: d.id, ...d.data() }));
    const mySig = sigSnap.exists() ? sigSnap.data().dataUrl : "";
    const n = (s) => items.filter((c) => c.status === s).length;
    const waiting = items.filter((c) => WITH_DEAN.includes(c.status));
    const refresh = () => { document.querySelectorAll(".modal").forEach((m) => m.remove()); draw(); };
    const body = h("div");

    if (tab === "overview") {
      body.append(h("div", { class: "stats" }, stat("Waiting for you", waiting.length), stat("Signed, with Founder", n("signed")),
        stat("Issued", n("issued")), stat("Teachers / staff", staff.filter((s) => s.active !== false).length)),
        h("p", { style: "color:#34476e" }, "Staff send you each certificate first. Check it, then sign it or send it back with a message. Signed certificates go to the Founder, who alone issues them."),
        mySig ? "" : h("p", { class: "msg err" }, "You have not added your signature yet. Open the My signature tab."));
    } else if (tab === "certs") {
      body.append(h("h2", { style: "font-size:22px;margin:0 0 10px" }, `Waiting for you (${waiting.length})`),
        certList(waiting, (c) => [h("button", { class: "btn gold", onclick: () => checkAndSign(c) }, "Check and sign"), returnBtn(c, refresh)]));
    } else if (tab === "results") {
      body.append(h("h2", { style: "font-size:22px;margin:0 0 10px" }, `Results waiting for you (${resWaiting.length})`),
        resultList(resWaiting, (r) => [checkResultBtn(ctx, r, refresh)]),
        h("h2", { style: "font-size:22px;margin:24px 0 10px" }, "All results"), resultList(results, (r) => [viewResultBtn(r)]));
    } else if (tab === "all") {
      body.append(certList(items, (c) => [viewBtn(c)]));
    } else if (tab === "signature") {
      body.append(signaturePanel(mySig));
    } else if (tab === "teachers") {
      body.append(h("div", { class: "list" }, staff.length ? staff.map((s) => {
        const mine = items.filter((c) => c.createdBy === s.id);
        return h("div", { class: "item" }, h("div", {}, h("b", {}, s.name || s.email), h("small", {}, s.email || ""), h("small", {}, (s.levels || []).length ? "Teaches: " + s.levels.join(", ") : "No level assigned")),
          h("div", {}, h("small", {}, `${mine.length} certificates · ${mine.filter((c) => c.status === "issued").length} issued`),
            s.active === false ? h("small", { class: "bad-t" }, "Account off") : ""));
      }) : h("p", { class: "empty" }, "No staff accounts yet. The Founder creates them.")));
    }

    // The Dean sees the certificate with his own signature on it, then signs or sends it back.
    function checkAndSign(c) {
      if (!mySig) { alert("First add your signature: open the My signature tab."); tab = "signature"; draw(); return; }
      const msg = h("div", { class: "msg err hidden" });
      const go = h("button", { class: "btn", onclick: async () => {
        if (!confirm(`Sign the certificate of ${c.nameEn} and send it to the Founder?`)) return;
        go.disabled = true;
        try {
          await updateDoc(doc(db, "certificates", c.id), { status: "signed", deanSignature: mySig, deanSignedBy: ctx.uid, deanSignedByName: ctx.name,
            deanSignedAt: serverTimestamp(), reviewedBy: ctx.uid, reviewedByName: ctx.name, reviewedAt: serverTimestamp(), updatedAt: serverTimestamp() });
          refresh();
        } catch (e) { msg.textContent = "Could not sign: " + e.message; msg.className = "msg err"; go.disabled = false; }
      } }, "Sign and send to the Founder");
      const panel = h("div", { class: "panel", style: "margin-top:16px" },
        h("h3", { style: "margin:0 0 8px" }, "Check this certificate"),
        h("p", { style: "margin:0 0 12px;color:#34476e" }, "Check every name, date, place, grade and batch, in English and in Arabic. If you find a mistake, press Return and write a message to the staff member. If everything is correct, sign it."),
        h("div", { class: "acts" }, go, returnBtn(c, refresh)), msg);
      previewModal(c, { extra: [panel], deanSig: mySig });
    }

    function signaturePanel(current) {
      const preview = h("div", { style: "min-height:120px;border:2px dashed #b9c6e4;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;padding:12px;margin:12px 0" },
        current ? h("img", { src: current, alt: "Your signature", style: "max-width:100%;max-height:150px" }) : h("span", { style: "color:#6b7aa0" }, "No signature saved yet"));
      const msg = h("div", { class: "msg ok hidden" });
      let fresh = null;
      const save = h("button", { class: "btn hidden", onclick: async () => {
        save.disabled = true;
        try {
          await setDoc(doc(db, "signatures", ctx.uid), { dataUrl: fresh, name: ctx.name, updatedAt: serverTimestamp() });
          msg.textContent = "Your signature is saved. It will be placed on every certificate you sign from now on."; msg.className = "msg ok";
          setTimeout(draw, 1500);
        } catch (e) { msg.textContent = "Could not save: " + e.message; msg.className = "msg err"; save.disabled = false; }
      } }, "Save this signature");
      const file = h("input", { type: "file", accept: "image/*", id: "sigfile", onchange: async () => {
        const f = file.files[0]; if (!f) return;
        msg.className = "msg ok hidden"; save.className = "btn hidden";
        preview.replaceChildren(h("span", { style: "color:#6b7aa0" }, "Removing the background..."));
        try {
          const r = await cleanSignature(f); fresh = r.dataUrl;
          preview.replaceChildren(h("img", { src: fresh, alt: "New signature", style: "max-width:100%;max-height:150px" }));
          save.className = "btn"; save.disabled = false;
        } catch (e) { preview.replaceChildren(h("span", { class: "msg err" }, e.message)); }
      } });
      return h("div", { class: "panel" },
        h("h2", { style: "font-size:22px;margin:0 0 6px" }, "My signature"),
        h("p", { style: "color:#34476e;margin:0 0 6px" }, "Sign on plain white paper with a dark pen, then take a clear photo in good light with the signature filling most of the picture. The website removes the paper and keeps only the signature."),
        h("p", { style: "color:#34476e;margin:0 0 12px" }, "Each certificate keeps the signature that was on it when you signed. If a new Dean takes over later, old certificates stay as they were."),
        h("div", { class: "field" }, h("label", { for: "sigfile" }, "Take or choose a photo of your signature"), file),
        preview, h("div", { class: "acts" }, save), msg);
    }

    const label = (id, t) => [id, id === "certs" ? `${t} (${waiting.length})` : t];
    root.replaceChildren(h("h1", { style: "margin:0 0 14px" }, "Dean dashboard"),
      tabs([label("certs", "To check and sign"), ["results", `Results (${resWaiting.length})`], ["signature", "My signature"], ["all", "All certificates"], ["teachers", "Teachers"], ["overview", "Overview"]], tab, (t) => { tab = t; draw(); }), body);
  }
  draw();
});
