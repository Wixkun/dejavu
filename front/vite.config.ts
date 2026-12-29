import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': { target: process.env.DEJAVU_DEV_API ?? 'http://127.0.0.1:8080' } },
  },
})
