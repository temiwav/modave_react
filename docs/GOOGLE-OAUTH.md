# Google Sign-In — setup guide

The frontend flow is already implemented (`supabase.auth.signInWithOAuth`,
redirect to `/account`). Enabling it requires OAuth credentials in both
Google Cloud Console and the Supabase dashboard — all manual, all free.

## 1. Create OAuth credentials in Google Cloud Console

1. Go to <https://console.cloud.google.com/apis/credentials>.
2. Select or create a project (any name — e.g. "Modave").
3. If prompted, configure the **OAuth consent screen** first:
   - User type: **External**.
   - App name: `Modave`, support email: yours.
   - Scopes: `email`, `profile` (the defaults — no sensitive scopes needed).
   - Add your email under **Test users** if you leave the app in "Testing"
     mode; publish the app to open sign-in to everyone.
4. **Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - Name: `Modave web`.
   - **Authorized redirect URIs** — add exactly this:
     ```
     https://pjdxynnznnvszaeqhiiw.supabase.co/auth/v1/callback
     ```
     (Supabase handles the Google callback and then redirects the user back
     to the site — do NOT add modave.shop here; that URL goes in Supabase.)
5. Copy the **Client ID** and **Client Secret**.

## 2. Enter the credentials in Supabase

Supabase Dashboard → **Authentication → Sign-in / Providers → Google**:

1. Toggle **Enable**.
2. Paste **Client ID** and **Client Secret** (service-side storage — never
   `VITE_*` env vars, never committed).
3. Save.

## 3. Configure allowed redirect URLs

Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL**: `https://www.modave.shop`
- **Redirect URLs** (add all):
  ```
  https://www.modave.shop/**
  https://modave.shop/**
  http://localhost:5173/**
  ```
  The `localhost` entry is needed for local development with `npm run dev`.

## 4. Test

1. Deploy/host the app with `VITE_SUPABASE_URL` +
   `VITE_SUPABASE_PUBLISHABLE_KEY` set.
2. Sign in page → **Continue with Google** → pick an account.
3. You should return to `/account` signed in; a row appears in
   `auth.users` and a matching row in `public.profiles`
   (`handle_new_user` trigger — verified).

## Notes

- The Google button also exists in demo mode without Supabase configured —
  there it signs in a mock account; production requires the provider enabled.
- If Google returns `redirect_uri_mismatch`, the URI in step 1.4 is wrong —
  it must be the `*.supabase.co/auth/v1/callback` URL exactly.
