# Wishly

Wishly is a React greeting card maker with a Node.js API and Supabase storage for shareable links. Customize a template or start with a blank card and download a PNG.

## Local setup

Use Node.js 24 or newer. For sharing, run `schema.sql` once in a new Supabase project. Copy `.env.example` to `.env` and fill in the project URL and publishable key. Keep the default port of 4194 for development.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4194. Without a Supabase connection you can still use templates, edit cards, save locally, and export PNGs.

To edit the frontend, run `npm ci`, start the server, then run `npm run dev` in a second terminal. Run `npm run build` and restart the server to serve the updated frontend.

Favorites and My cards use browser storage. Create link saves an independent snapshot in Supabase. Anyone who has its URL can read it for 30 days. Expired rows become inaccessible through the API and remain in the database until cleaned up. Localhost links only work on the host computer. To share across devices deploy behind HTTPS with HOST set to 0.0.0.0 and PORT set to your hosting port. Apply request limits before public use.
