import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative paths so the built site works as a GitHub user site
  // (username.github.io) and as a project page (username.github.io/repo/).
  base: './',
})
