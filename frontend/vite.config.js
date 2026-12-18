import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Content Security Policy of the built site: the browser only runs our own scripts and only
// talks to our API, so injected code could neither run nor send the login tokens elsewhere.
// It is added at build time because it contains the API's address.
// (Protection against other sites framing ours needs a real header: see vercel.json.)
function securityPolicy(apiUrl) {
  return {
    name: 'security-policy',
    apply: 'build',
    transformIndexHtml() {
      const api = new URL(apiUrl).origin
      const policy = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "font-src 'self' data:",
        `img-src 'self' data: blob: ${api} https://res.cloudinary.com`,
        `connect-src 'self' ${api}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; ')
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const apiUrl = loadEnv(mode, import.meta.dirname).VITE_API_URL ?? ''
  // without it, the online site would call the visitor's own computer
  if (command === 'build' && !/^https?:\/\/[^/]+\/api$/.test(apiUrl)) {
    throw new Error(`VITE_API_URL must look like https://your-backend.onrender.com/api (now: "${apiUrl}")`)
  }
  return {
    plugins: [react(), securityPolicy(apiUrl)],
    server: {
      port: 5173,
      // Django only allows CORS from http://localhost:5173 (CORS_ALLOWED_ORIGINS).
      // Fail loudly instead of silently moving to 5174 if the port is busy.
      strictPort: true,
    },
  }
})
