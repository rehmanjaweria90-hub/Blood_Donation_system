# LifeFlow: Blood Donation Website

A multi-page blood donation platform built with plain HTML, CSS and JavaScript.
No build step, no backend, no cost. Data is stored in the browser (localStorage).

## Pages
| File | Purpose |
|------|---------|
| index.html | Landing page: interactive blood type picker, live stats, urgent requests, FAQ |
| register.html | Donor sign up (with validation) and log in |
| requests.html | Live hospital requests: filter by blood type, urgency, search, and "I can donate" |
| dashboard.html | Donor dashboard: alerts, eligibility countdown, commitments, history, badges |
| hospital.html | Hospital portal: post requests, alert matching donors, see who responded |
| learn.html | Compatibility chart, eligibility checker, myths and facts, FAQ |

## Run it
1. Unzip the folder.
2. Double-click `index.html`, or for the best experience run a tiny local server:
   - `npx serve .`  or  `python3 -m http.server 8000`  then open http://localhost:8000

## Try the full alert flow (2 minutes)
1. Open `register.html`, create a donor (for example blood type O+).
2. Open `hospital.html` in a SECOND tab. Sign in with code `HOSPITAL2026`.
3. Post a request for A+ (O+ donors can give to A+). Your donor tab shows a live alert toast and the bell badge updates.
4. In the donor tab open the request and press "I can donate". The hospital tab shows your name and phone instantly.
Or press "Simulate an emergency" on the dashboard.

## Deploy for free
- **Netlify Drop**: go to app.netlify.com/drop and drag the `lifeflow` folder in. Live in seconds.
- **GitHub Pages**: push the folder to a repo, then Settings > Pages > deploy from the main branch.
- **Cloudflare Pages / Vercel**: connect the repo, set build command to none and output directory to `/`.

## Customise
- Eligibility rules and sample hospitals: top of `js/store.js`.
- Colours and fonts: the `:root` variables at the top of `css/style.css`.
- Hospital demo code: `HOSPITAL_CODE` in `js/store.js`.

## Important limits of this demo
- Data lives in each visitor's own browser, so different devices do not share donors or requests.
  Cross-tab alerts work on the same browser only.
- Passwords are only lightly scrambled. Do not use real passwords. Use Supabase Auth or Firebase Auth for production.
- Hospitals, statistics and testimonials are sample content.

## Upgrade path to a real product
1. Create a free Supabase project with tables: donors, hospitals, requests, pledges, notifications.
2. Replace `read()` / `write()` in `js/store.js` with Supabase calls; Supabase Realtime delivers alerts across devices.
3. Add Supabase Auth for donors and verified hospital accounts.
4. Add email/SMS/web push alerts (Resend, Twilio, or Firebase Cloud Messaging) and distance-based matching.
"# Blood_Donation_system" 
