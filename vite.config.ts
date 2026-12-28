import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Relative addresses: the build also works in a subfolder of a site.
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
})
