#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const distPath = path.join(__dirname, '..', 'dist');

// Update dist/index.html for live deployment (root paths)
const indexPath = path.join(distPath, 'index.html');
let indexHtml = fs.readFileSync(indexPath, 'utf8');

// Replace /selah/ paths with / for live deployment
indexHtml = indexHtml.replace(/\/selah\//g, '/');
fs.writeFileSync(indexPath, indexHtml);

// Update dist/manifest.json for live deployment
const manifestPath = path.join(distPath, 'manifest.json');
let manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.start_url = '/';
manifest.scope = '/';
manifest.icons = manifest.icons.map(icon => ({
  ...icon,
  src: icon.src.replace('/selah/', '/')
}));
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.log('✓ Prepared dist/ for live deployment (root paths)');
