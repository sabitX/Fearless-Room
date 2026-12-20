import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Ask the browser for the two main fonts early, so the first screen does not change its letters. */
function preloadFonts(): Plugin {
  const fonts = /(chakra-petch-latin-700|inter-latin-400)-normal.*\.woff2$/
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) =>
        Object.keys(bundle ?? {})
          .filter((file) => fonts.test(file))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${file}`, crossorigin: true },
            injectTo: 'head' as const,
          })),
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './', // relative paths, so the app also works in a sub-folder (GitHub Pages)
  plugins: [react(), preloadFonts()],
  build: { assetsInlineLimit: 0 }, // fonts stay separate files instead of text inside the CSS
})
