import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// Opt-in HTTPS for the dev server. Microphone access (getUserMedia) requires a
// secure context, which the browser only grants to localhost or HTTPS — so to use
// voice features over a Tailscale/LAN hostname you must serve HTTPS. Provide cert
// and key paths (e.g. from `tailscale cert <host>.<tailnet>.ts.net`):
//   DEV_HTTPS_CERT=./host.ts.net.crt DEV_HTTPS_KEY=./host.ts.net.key bun run dev
// When unset, the server behaves exactly as before (plain HTTP on localhost).
const certPath = process.env.DEV_HTTPS_CERT
const keyPath = process.env.DEV_HTTPS_KEY
const https =
  certPath && keyPath
    ? { cert: readFileSync(certPath), key: readFileSync(keyPath) }
    : undefined

export default defineConfig({
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // With HTTPS on, also listen on all interfaces so the tailnet host can reach it.
    ...(https ? { https, host: true } : {}),
    // "frontend" is the docker-compose service name (see docker-compose.yml);
    // ".ts.net" allows any Tailscale MagicDNS hostname.
    allowedHosts: ['host.docker.internal', 'frontend', '.ts.net'],
    proxy: {
      '/api': {
        // Overridden in docker-compose so the proxy reaches the api container
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
