# Team SAGE Website

This is the rebranded Team SAGE version of the existing React + TypeScript + Vite website.

## Local development

1. Install Node.js (LTS).
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the existing Supabase project values.
5. Run `npm run dev`.

## Production build

Run `npm run build`. Deploy the project through the existing Vercel project and GitHub repository.

## Important

- This rebrand intentionally keeps the existing Supabase integration and database table names.
- Do not rename database tables or columns as part of the visual rebrand.
- Environment files containing real credentials are excluded from this handoff. Configure production values in Vercel Environment Variables.
- Existing FATE/Jirachi artwork is not replaced in this pass. Replace those remaining visual assets with approved SAGE/Whimsicott artwork before the final public launch.
