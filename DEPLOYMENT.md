# Deployment Guide

## Local Development (XAMPP)
- Access: `http://localhost/selah/`
- Files served from: `dist/` via `.htaccess` rewrite
- Asset paths: `/selah/...`
- Manifest: `/selah/manifest.json`
- Favicon: `/favicon.svg` (root) and `/selah/favicon.svg`

## Live Deployment (Cloudflare Workers Pages)
- Access: `https://selah.evalora-studio.workers.dev`
- Files served from: `dist/` directly
- Asset paths: `/...` (root-relative)
- Manifest: `/manifest.json`
- Favicon: `/favicon.svg`

## Build Process
1. Run `npm run build` - creates `dist/` with root paths
2. Deploy `dist/` to Cloudflare Workers Pages
3. For XAMPP, copy `dist/index.html` to `index.html` (root) and update paths to `/selah/`

## File Sync for XAMPP
After build, run:
```powershell
Copy-Item dist\index.html index.html -Force
# Then manually update paths in index.html from / to /selah/
```

## Files to Upload to GitHub
- `vite.config.ts` (base: '/', env vars defined)
- `public/manifest.json` (root paths for dev)
- `public/sw.js` (v4, root paths)
- `public/index.html` (root paths for dev)
- `dist/*` (all build files with root paths)
- `index.html` (root - for XAMPP with /selah/ paths)
- `manifest.json` (root - for XAMPP with /selah/ paths)
- `favicon.svg` (root)
- `icon-192.png` (root)
- `icon-512.png` (root)
