import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './', // relative paths, so the app also works in a sub-folder (GitHub Pages)
  plugins: [react()],
})
