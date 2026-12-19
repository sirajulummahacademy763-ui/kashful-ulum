const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const admin = require("firebase-admin");
const crypto = require("crypto");

admin.initializeApp();
const PAYSTACK_SECRET = defineSecret("PAYSTACK_SECRET_KEY");
const SITE_URL = defineString("SITE_URL"); // e.g. https://your-project.web.app (set in functions/.env)

// Step 1: a signed-in parent asks to pay one invoice. We check they are the child's guardian,
// then ask Paystack for a checkout link. The amount comes from the database, never from the browser.
exports.initPayment = onCall({ secrets: [PAYSTACK_SECRET] }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Please log in.");
  const { studentId, invoiceId } = req.data || {};
  if (typeof studentId !== "string" || typeof invoiceId !== "string") {
    throw new HttpsError("invalid-argument", "Missing student or invoice.");
  }
  const db = admin.firestore();
  const sRef = db.doc(`students/${studentId}`);
  const sSnap = await sRef.get();
  if (!sSnap.exists || !(sSnap.data().guardianUids || []).includes(req.auth.uid)) {
    throw new HttpsError("permission-denied", "Not your student.");
  }
  const iSnap = await sRef.collection("invoices").doc(invoiceId).get();
  if (!iSnap.exists) throw new HttpsError("not-found", "Invoice not found.");
  const inv = iSnap.data();
  if (inv.status === "paid") throw new HttpsError("failed-precondition", "Already paid.");
  const email = req.auth.token.email;
  if (!email) throw new HttpsError("failed-precondition", "Your account needs an email address.");

  const reference = `KU-${invoiceId}-${Date.now()}`;
  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET.value()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      amount: Math.round(Number(inv.amount) * 100), // Paystack uses kobo
      reference,
      callback_url: `${SITE_URL.value()}/portal.html`,
      metadata: { studentId, invoiceId }
    })
  });
  const data = await res.json();
  if (!res.ok || !data.status) throw new HttpsError("internal", "Paystack could not start the payment.");
  return { url: data.data.authorization_url, reference };
});

// Step 2: Paystack tells us the payment succeeded. We trust only a correctly signed message,
// and only mark the invoice paid if the amount matches.
exports.paystackWebhook = onRequest({ secrets: [PAYSTACK_SECRET] }, async (req, res) => {
  const sig = req.get("x-paystack-signature") || "";
  const hash = crypto.createHmac("sha512", PAYSTACK_SECRET.value()).update(req.rawBody).digest("hex");
  const a = Buffer.from(hash), b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).send("bad signature");

  const ev = req.body;
  if (ev.event === "charge.success") {
    const { studentId, invoiceId } = (ev.data && ev.data.metadata) || {};
    if (studentId && invoiceId) {
      const ref = admin.firestore().doc(`students/${studentId}/invoices/${invoiceId}`);
      await admin.firestore().runTransaction(async (t) => {
        const snap = await t.get(ref);
        if (!snap.exists || snap.data().status === "paid") return;
        if (Math.round(Number(snap.data().amount) * 100) !== ev.data.amount) return; // wrong amount: ignore
        t.update(ref, {
          status: "paid",
          paidAt: admin.firestore.FieldValue.serverTimestamp(),
          reference: ev.data.reference,
          method: "paystack"
        });
      });
    }
  }
  res.sendStatus(200);
});
