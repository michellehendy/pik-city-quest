import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// ARTIFACT=1 builds for static hosting under any path (relative asset URLs).
export default defineConfig({
  base: process.env.ARTIFACT ? './' : '/',
  build: { outDir: process.env.ARTIFACT ? 'dist-artifact' : 'dist' },
  plugins: [react(), tailwindcss()],
})
