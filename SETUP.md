# AFS Timesheet – ts-v5  (login by e-mail, no Google Client ID)

The app needs one shared online database so that every employee sees the same data.
It uses **Firebase (free "Spark" plan)**. This is set up **once by the developer** –
employees only use their e-mail + password.

## 1. Create the Firebase project (≈10 min, once)
1. https://console.firebase.google.com → **Add project** (Google Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Authentication → Settings → Authorized domains → Add domain** → your site, e.g. `USERNAME.github.io`.
4. **Build → Firestore Database → Create database** → *production mode* → location `europe-west3 (Frankfurt)`.
5. Firestore → **Rules** → replace everything with the content of `firestore.rules` → **Publish**.
6. **Project settings (⚙) → General → Your apps → Web `</>`** → register → copy the `firebaseConfig { … }` block.

## 2. Put the config into the app (choose one)
- **A (recommended):** open `index.html`, find `const FB_CONFIG=null;` and replace `null` with the config object.
- **B (no file editing):** open the app → *⚙️ Firebase config* → paste → Save. This saves it on your device;
  employees receive it automatically inside the invitation link.

## 3. Publish
Upload all files to GitHub Pages (or any HTTPS host). On iPhone: Safari → Share → *Add to Home Screen*.

## 4. First login (super admin)
Open the app → enter `ali.fadhil.alsarraf@gmail.com` + a password → **First time? Create password**
→ open the confirmation e-mail → **Confirmed – continue**. The shared database is created and you are super admin.
More super admins: edit an employee → Role = Super admin.

## 5. Employees
Settings → **Add employee** (full name, phone, e-mail – any provider) → after saving, **Send login invitation**
(WhatsApp / share). The employee opens the link → *First time? Create password* → confirms the e-mail → done.
Deleting the employee removes the access immediately.
The login stays active on the device (no daily login).

## Notifications
- Delivered in real time (about 1 second) while the app is open, with sound/vibration, badge and banner.
- Settings → *Enable system notifications* shows system pop-ups when the app is in the background
  (iPhone: only when installed on the home screen, iOS 16.4+).
- Push to a **fully closed** app would need Firebase Cloud Functions (paid Blaze plan) – not included.

## Notes
- ⟳ in the header = restart & update (clears the cache and reloads the newest version).
- Backup: data lives in Firestore; Settings → Export creates a JSON file you can save to Google Drive from the share sheet.
- Without the config the app runs in "this device only" mode for testing.
