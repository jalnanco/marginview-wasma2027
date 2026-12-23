import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/marginview-wasma2027/',
  build: {
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
  },
});
