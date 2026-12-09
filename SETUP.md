# AFS Timesheet – ts-v6  (no Firebase, no Client ID)

The server is a small Google Apps Script that runs under **your own Google account**
(ali.fadhil.alsarraf@gmail.com). Data and daily backups are stored in **your Google Drive**.
Employees log in with any e-mail + password.

## 1. Install the server (once, ≈5 min)
1. Open https://script.google.com while signed in as ali.fadhil.alsarraf@gmail.com → **New project**.
2. Delete the sample code, paste the whole content of `Code.gs`, **Save** (name it e.g. "AFS Timesheet Server").
3. **Deploy → New deployment →** ⚙ type **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   → **Deploy** → **Authorize access** → choose your account → *Advanced → Go to … (unsafe)* → **Allow**
   (it is your own script; Google asks for Drive + sending e-mail).
4. Copy the **Web app URL** (ends with `/exec`).

## 2. Connect the app (choose one)
- Open the app → paste the URL in the first screen → Save. Employees get it automatically through the invitation link.
- Or edit `index.html`: `const API_URL='';` → put the URL between the quotes.

## 3. First login
App → **First time? Create password** → your Gmail + a password → **Send confirmation code** →
enter the 6-digit code from your inbox → you are super admin.

## 4. Employees
Settings → **Add employee** (full name, phone, any e-mail) → **Send login invitation** (WhatsApp).
The employee opens the link → First time → receives a code by e-mail → done. Login stays on the device.
Deleting an employee blocks access on the next sync.

## Good to know
- Drive: folder **AFS Timesheet** (data file) and **AFS Timesheet/Backups** (one copy per day, last 30 kept).
  You may move the folder anywhere in your Drive.
- Notifications/updates: the app checks every 4 s while open → arrive within a few seconds.
  System pop-ups in the background: Settings → enable (iPhone: app on home screen, iOS 16.4+).
- Updating the server code later: Deploy → **Manage deployments** → ✏️ → Version: *New version* → Deploy (URL stays the same).
- Google limit for a free Gmail account: about 100 code e-mails per day.
- ⟳ in the header = restart & update.
