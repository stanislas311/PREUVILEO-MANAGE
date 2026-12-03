import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react-vendor';
          if (id.includes('framer-motion')) return 'motion';
          if (
            id.includes('recharts') ||
            id.includes('victory-vendor') ||
            /[\\/]node_modules[\\/]d3-/.test(id)
          ) return 'charts';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('xlsx')) return 'xlsx';
          return 'vendor';
        },
      },
    },
  },
});
