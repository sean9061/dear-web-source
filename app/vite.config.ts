import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// 3D models, pictures and letter shapes are not in this repository: the dev server gets them from the site.
const ASSETS = process.env.ASSETS || 'https://dear.poiesisfarm.com';
const folders = ['emoji', 'glyphs', 'glyphs-stage', 'fonts3d', 'models', 'objects', 'presets', 'letters', 'mark.webp', 'icon.svg', 'apple-touch-icon.png'];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src'), '@shared': path.resolve(import.meta.dirname, 'shared') } },
  server: { host: '127.0.0.1', port: 5174, proxy: Object.fromEntries(folders.map((f) => ['/' + f, { target: ASSETS, changeOrigin: true }])) },
  build: { chunkSizeWarningLimit: 1500 },
});
