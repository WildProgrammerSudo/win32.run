# Deploy win32.run to Vercel

This repository uses SvelteKit 1 (the project is intentionally kept on its existing
Svelte 3 / Vite 3 dependency line). Do not upgrade SvelteKit, Svelte, or Vite as
part of a hosting-only change.

## Vercel setup

1. Import `WildProgrammerSudo/win32.run` from GitHub in the Vercel dashboard.
2. Select the repository's `main` branch.
3. Keep the Root Directory as `./`.
4. Set the Framework Preset to **SvelteKit** (Vercel should detect it automatically).
5. Use these build settings:

   - Install Command: `npm install`
   - Build Command: `npm run build`
   - Output Directory: leave empty / let the SvelteKit adapter configure it
   - Node.js Version: 22.x

6. Deploy.

## Adapter and routing

The repository already has `@sveltejs/adapter-auto` in its lockfile. Its locked
version includes the matching Vercel adapter for this SvelteKit 1 prerelease.
`svelte.config.js` now uses `adapter-auto`, which detects Vercel during the build.

Do not add a generic `vercel.json` rewrite. SvelteKit owns application routing and
the adapter generates the Vercel deployment output.

## Browser-only storage

The OS filesystem and user profiles are stored in the browser's IndexedDB. They
are local to each browser profile/device and are not synchronized to Vercel or
between devices. Vercel hosting does not provide persistent server-side storage
for this client-side data.

## BoxedWine runtime

BoxedWine assets are static browser assets and should be placed under
`static/boxedwine/` as described in [BOXEDWINE.md](./BOXEDWINE.md). The runtime
must be supplied separately; the Vercel adapter change does not install or
bundle BoxedWine automatically.

## Build verification

A GitHub Actions workflow runs `npm ci` and `npm run build` on Node.js 22 for
pushes and pull requests. A successful Vercel import still depends on that build
completing without errors.
