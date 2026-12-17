// The gallery of the exercise celebrations: a development tool (`npm run celebrations`), not part of the app's build.
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const client = path.resolve(import.meta.dirname, '..');

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  // Always in English, whatever APP_LANG is.
  define: { __APP_LANG__: JSON.stringify('en'), __PLATFORM_NAME__: JSON.stringify('Cuadrilo') },
  resolve: { alias: { '@cuadrilo/messages': path.join(client, '../shared/src/i18n/en.ts') } },
  // The app's CSS is preprocessed (Mantine's mixins and variables).
  css: { postcss: client },
  server: { port: 5198 },
});
