# Wishly

React greeting card maker with 30 editable templates, seven occasions, PNG downloads and a Node.js CMS.

## Run locally

Use Node.js 24 or newer. Copy .env.example to .env and set OWNER_EMAIL. Run:

    npm ci
    npm run build
    npm start

Open http://127.0.0.1:4194 or the address printed at startup. For frontend development use npm run dev with the server on port 4194. Rebuild and restart after changes.

## Administration

The footer's Account section links to the admin dashboard. Public Sign up creates a customer login only. Customer accounts use a local SQLite database in data/customers.sqlite, even with Supabase enabled. Favorites and saved cards are specific to each browser and account. Use a persistent data directory for hosting.

Visit /admin with OWNER_EMAIL and ADMIN_PASSWORD. On localhost, if no password is set, the server generates a private password in data/owner.txt. The email identifies the account. Authentication uses a password, with no email delivery. Only the owner can add or revoke other administrators under Administrators. Give each admin their own generated password privately. Revocation blocks further authenticated requests.

Favorites and My cards use browser storage. Create link stores card text and styling for 30 days. Anyone with the URL can view the card. Localhost links only work on the host computer. Without Supabase the app stores links in SQLite and CMS records in the private data directory. Keep this directory persistent and outside the web root. The offline HTML file supports local edits and PNG export. Sharing and administration require the Node server.

## Supabase and hosting

Run schema.sql once on an empty project. If wishly_cards already exists, apply only the CMS section. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY together on the server. Local data does not migrate automatically. Supabase policies restrict expired links, but rows remain until cleaned up.

For hosting, set HOST to 0.0.0.0, PORT to the hosting port, OWNER_EMAIL and a private random ADMIN_PASSWORD of 32 or more characters. Use HTTPS and request limits at the reverse proxy. Serve only the Node app. Sessions last eight hours and reset on server restart.

## Vercel

The root `api/[...path].js` function handles the admin, customer, catalog and shared-card endpoints. Add these Production environment variables in Vercel and redeploy:

- `OWNER_EMAIL`
- `ADMIN_PASSWORD` (a unique random password)
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server side only)

Customer registration and sign-in use Supabase Auth. Enable email sign-up in Supabase Auth if you want email confirmation; users who need confirmation will see a prompt to check their inbox. The admin CMS and shared card links use the `wishly_cards` table, so run `schema.sql` in that project and expose the required table through the Data API. Without the Vercel values, the API returns a JSON setup error.
