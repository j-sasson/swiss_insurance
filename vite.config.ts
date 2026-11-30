import { defineConfig } from 'vite';

// GitHub Pages serves the site under /<repo>/; set BASE_PATH there (see .github/workflows/pages.yml).
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
});
