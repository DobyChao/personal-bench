import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { catalog, project } from './core/catalog.mjs'
import { inject } from './core/export.mjs'

export default defineConfig(({ mode, command }) => {
  const desktop = mode === 'desktop'
  return {
    base: './',
    define: { __DESKTOP__: JSON.stringify(desktop) },
    plugins: [
      react(),
      {
        name: 'pb-public-preview',
        transformIndexHtml(html) {
          if (command === 'serve' && !desktop) return inject(html, project(catalog(process.env.CONTENT_DIR)))
          return html
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      port: 4317,
      fs: {
        deny: [
          '.env',
          '.env.*',
          '**/.git/**',
          '**/.pb/**',
          '**/content/**',
          '**/local-workspace/**',
          '**/data/topics.json',
          '**/data/works.json',
          '**/data/draft/**',
          '**/publish.json',
          '**/release/**',
        ],
      },
    },
    build: {
      copyPublicDir: false,
      outDir: desktop ? 'build/studio' : 'dist',
      modulePreload: false,
      sourcemap: false,
      rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
    },
  }
})
