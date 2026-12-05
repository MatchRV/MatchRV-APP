# MatchRV Desktop

Electron shell around the Expo web export in `mobile/`. MCP calls go through IPC so the renderer never hits CORS. Google sign-in uses a loopback at `http://localhost:41740/oauth-callback`.

## Run

```powershell
cd mobile
npm install
npx tsc --noEmit

cd ..\desktop
npm install
npm run build:web
npm start
```

`npm run build:web` exports Expo web into `mobile/dist` and copies it to `desktop/web`. `npm start` serves that folder and opens the window. `npm test` covers MCP allowlists, Google loopback on port 41740, and SPA fallback.

## Windows installer

Do not run `npm run dist:win` until `npx tsc --noEmit` in `mobile/` is clean. Output:

`desktop\dist\MatchRV Setup 1.0.0.exe`

## Google OAuth (owner)

In Google Cloud Console → APIs & Services → Credentials → the Web OAuth client, add:

`http://localhost:41740/oauth-callback`

as an Authorized redirect URI.

## Website (Firebase Hosting + Cloud Functions)

The Expo web export is served by Firebase Hosting. `/api/mcp` is a Cloud Function (2nd gen, Cloud Run) in `functions/` so browsers do not hit CORS on `https://matchrv.com/mcp`.

```powershell
cd mobile
npm run export:web
cd ..
copy .firebaserc.example .firebaserc   # set YOUR_FIREBASE_PROJECT_ID
firebase deploy --only hosting,functions
```

Do not run `firebase deploy` without the owner's go. Add the Hosting domain under Firebase Authentication → Settings → Authorized domains.
