import { defineConfig } from 'vite';

// SITE_URL is set by the deploy workflow so chat apps can resolve the preview image.
const site = process.env.SITE_URL?.replace(/\/$/, '');

export default defineConfig({
  base: './',
  build: { target: 'es2021', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  plugins: [{
    name: 'share-preview',
    transformIndexHtml: () => site
      ? [{ tag: 'meta', attrs: { property: 'og:image', content: `${site}/preview.jpg` }, injectTo: 'head' }]
      : [],
  }],
});
