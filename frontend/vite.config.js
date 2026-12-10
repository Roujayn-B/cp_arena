import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Django only allows CORS from http://localhost:5173 (CORS_ALLOWED_ORIGINS).
    // Fail loudly instead of silently moving to 5174 if the port is busy.
    strictPort: true,
  },
})
