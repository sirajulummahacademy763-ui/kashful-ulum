import { db } from "./firebase.js";
import { collection, addDoc, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const msg = (text, ok) => {
  const m = $("msg");
  m.textContent = text;
  m.className = "msg " + (ok ? "ok" : "err");
};

$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("submit");
  btn.disabled = true;
  try {
    await addDoc(collection(db, "applications"), {
      fullName: $("fullName").value.trim(),
      dob: $("dob").value,
      guardianName: $("guardianName").value.trim(),
      guardianPhone: $("guardianPhone").value.trim(),
      guardianEmail: $("guardianEmail").value.trim(),
      className: $("className").value.trim(),
      status: "new",
      createdAt: serverTimestamp()
    });
    $("form").reset();
    msg("Application received. The office will review it and contact you.", true);
  } catch {
    msg("Could not submit. Please check your details and try again.", false);
  } finally {
    btn.disabled = false;
  }
});
