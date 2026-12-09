# AFS Timesheet – ts-v3

## Run
Host the folder on any HTTPS static host (e.g. GitHub Pages). Open `index.html`.
On iPhone: Safari → Share → Add to Home Screen.

## Offline mode
Works immediately, data stays on the device (localStorage). Use Settings → Export/Import JSON for backup.

## Google Drive sync (shared data for all employees)
1. Google Cloud Console → new project → enable **Google Drive API**.
2. OAuth consent screen → External → add the scopes `drive` and `email`; add employees as *Test users* (or publish the app).
3. Credentials → OAuth client ID → *Web application* → Authorised JavaScript origins = your site URL (e.g. `https://USER.github.io`).
4. Paste the client ID in `index.html` → `const CLIENT_ID=''`.
5. The first person to sign in becomes the super admin and the shared file `afs-timesheet-data.json` is created in his Drive.
6. Super admin adds each employee with full name, phone and e‑mail → the file is shared with that e‑mail automatically. Deleting the employee removes the access.
7. Settings → Backup folder: choose the Drive folder where the data file is kept.

Notes: sync polls every 30 s and merges simultaneous edits per record. The Google part has not been tested against a live Google account yet.
