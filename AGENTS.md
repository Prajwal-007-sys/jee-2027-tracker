## Project Configuration

- **Language**: TypeScript
- **Package Manager**: npm
- **Add-ons**: tailwindcss, sveltekit-adapter

---

PROJECT: JEE Main 2027 prep tracker. Client-side SPA (SvelteKit 3 + Svelte 5 runes, TypeScript, Tailwind v4)
on Supabase (Auth + Postgres + RLS). Static build deployed to Vercel, later wrapped with Capacitor for Android.

HARD RULES

1. No server code: never create +page.server.ts, +layout.server.ts, +server.ts, hooks.server.ts, or any `server` dir/file.
2. SPA only: src/routes/+layout.ts has `export const ssr = false; export const prerender = false;`.
   Adapter: @sveltejs/adapter-static with { fallback: 'index.html' }, configured inside sveltekit({...}) in vite.config.ts
   (SvelteKit 3: there is NO svelte.config.js).
3. Follow the SvelteKit 3 conventions the scaffold generates: `#lib/...` imports WITH file extensions, `$app/state` (never $app/stores),
   `$app/env` (not $app/environment). Check package.json "imports" first.
4. Security is RLS only. The client key is public. Every table has RLS enabled; every policy is scoped to auth.uid().
   Never use or reference a secret/service_role key anywhere.
5. Env: public vars are declared in src/env.ts via defineEnvVars with { public: true, static: true } (static is REQUIRED: this is a static SPA,
   there is no server to supply runtime values) and imported from '$app/env/public'. Never use $env/* modules (unsupported in this SvelteKit 3 build).
   Names: PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY. Keep .env.example in sync. Never commit .env.
   
6. Routing: in-app links are origin-less paths ("/chapter/math.7") via <a href></a> and goto(). No hard-coded origins, no window.location tricks,
   no service workers, no localStorage assumptions beyond what supabase-js does itself.
7. Capacitor-proofing from day one: viewport-fit=cover in app.html, safe-area-inset padding on top/bottom bars, mobile-first layouts,
   auth = email+password only (no OAuth/magic-link redirects yet).
8. Svelte 5 runes ($state/$derived/$effect/$props), shared state in `.svelte.ts` modules. No legacy stores unless needed.
9. Keep it simple: no extra UI libraries. Run `npm run check` and `npm run build` after each task; fix all errors before finishing.
10. JSON is seed data only; DB is the source of truth for syllabus and test planning/analytics tables. Keys are immutable.
