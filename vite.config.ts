import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@coss/ui': fileURLToPath(new URL('./src/coss', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    // Движок шейдеров (`shaders`, ~1.2 МБ) намеренно вынесен в ленивый чанк 3D-карты профиля.
    chunkSizeWarningLimit: 1300,
  },
})
