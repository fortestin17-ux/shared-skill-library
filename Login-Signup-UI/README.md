# Login-Signup-UI

Standalone Sign in / Create account screen (`index.html`, `#loginScreen`).
Plain HTML + CSS + JS, no dependencies, UI only (no Supabase, no i18n, no festival themes).

- `index.html` markup, `login.css` styles (CSS variables), `login.js` tab switching and events.
- Open `index.html` directly in a browser to preview.
- Wire auth by listening for `lv:signin`, `lv:signup`, `lv:google`, `lv:forgot` on `#loginScreen`; show errors with `LoginUI.setMsg(id, text, isOk)`.
- Not included: language dropdown, festival background scenes, password-recovery form.
