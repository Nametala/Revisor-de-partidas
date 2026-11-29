import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // a base de aberturas (cerca de 700 kB, 87 kB comprimida) é um arquivo à parte, carregado sob demanda
    chunkSizeWarningLimit: 800,
  },
  test: {
    setupFiles: ['./src/test-setup.ts'],
    exclude: ['node_modules', 'dist', 'public'],
  },
})
