# Kashful Ulum Foundation website

Static site on Firebase Hosting, with Firebase Authentication, Firestore and Cloud Functions (Paystack payments).

What is in it now: public home page, admission form (`apply.html`), parent portal (`portal.html`: overview, fees, attendance, results), a small admin page (`admin.html`: review applications), Firestore security rules, and the two Paystack functions. Da'wah and Zakat are "Coming soon" placeholders.

## 1. Firebase project (once)

1. Go to https://console.firebase.google.com and create a project.
2. Build > Authentication > Get started > enable **Email/Password**.
3. Build > Firestore Database > Create database (production mode; pick a region near Nigeria such as `europe-west1`).
4. Project settings > Your apps > add a **Web app**. Copy its config into `public/js/firebase-config.js`.
5. Upgrade to the **Blaze** (pay-as-you-go) plan. Cloud Functions require it; small schools usually pay close to nothing.
6. Replace `YOUR_PROJECT_ID` in `.firebaserc`, `.github/workflows/firebase-hosting.yml` and `functions/.env` (copy `functions/.env.example`).

## 2. Deploy from your computer

```
npm install -g firebase-tools
firebase login
cd functions && npm install && cd ..
firebase functions:secrets:set PAYSTACK_SECRET_KEY     # paste your Paystack secret key (use the test key first)
firebase deploy
```

Your site is live at `https://YOUR_PROJECT_ID.web.app`.

## 3. Paystack

1. Create a Paystack account and use the **test** keys first.
2. Paystack dashboard > Settings > API Keys & Webhooks > set the **Webhook URL** to the `paystackWebhook` function URL printed by `firebase deploy`.
3. Test with Paystack test cards before switching to live keys (live mode needs the Foundation's CAC documents and bank account).

## 4. Create the first admin

1. Firebase console > Authentication > Users > Add user (email and password).
2. Copy that user's UID.
3. Firestore > Start collection `users` > Document ID = that UID > fields: `role` (string) = `admin`, `name` (string) = the person's name.

Other roles: `bursar`, `teacher`. Parents need no `users` document.

## 5. Link a parent to a student (until an admin screen exists)

1. Authentication > Add user for the parent; copy the UID.
2. Firestore > `students` > Add document: `name`, `className`, `admissionNo` (strings) and `guardianUids` (array) containing the parent's UID.
3. Inside that student, add subcollections: `invoices` (`name`, `group`, `amount` as a number, `status` = `unpaid`), `attendance` (`date` = `2026-12-18`, `status` = `present` or `absent`), `results` (`subject`, `score`, `grade`, `term`, `published` = true).

## 6. GitHub and automatic deploys

```
git init
git add .
git commit -m "Kashful Ulum starter"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/kashful-ulum.git
git push -u origin main
```

For automatic website deploys on every push: first delete `.github/workflows/firebase-hosting.yml`, then run `firebase init hosting:github` once and follow the prompts. It writes its own workflow and creates the deploy secret in your repository, so the site updates on every push to `main`. (Keeping both would deploy twice.) Functions and rules are not covered by that workflow; deploy them with `firebase deploy --only functions,firestore:rules`.

## Not built yet (next phases)

Passport photo upload, certificates, notices, admin screens for students, fees and results, receipts by email or SMS, cash payment entry for the bursar, Da'wah and Zakat.
