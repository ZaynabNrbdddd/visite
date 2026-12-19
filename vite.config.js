import { defineConfig } from 'vite';

// base relative : le site marche quel que soit le nom du dépôt
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
