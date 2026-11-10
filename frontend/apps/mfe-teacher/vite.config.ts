import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import federation from '@originjs/vite-plugin-federation';

export default defineConfig({
  // Resolve lazy assets from the remote module, not the Shell document origin.
  experimental: {
    renderBuiltUrl(filename, {hostType}) {
      return hostType === 'html' ? '/' + filename : {relative: true};
    },
  },
  plugins: [
    react(),
    federation({
      name: 'mfe_teacher',
      filename: 'remoteEntry.js',
      exposes: {
        './TeacherApp': './src/TeacherApp.tsx',
      },
      shared: ['react', 'react-dom', '@xyflow/react'],
    }),
  ],
  resolve: {
    alias: {
      '@adaptive-history/shared-types': '../../packages/shared-types/index.ts',
    },
  },
  build: {
    target: 'esnext',
  },
  server: {
    port: 3002,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 3002,
    strictPort: true,
    host: true,
    cors: true,
  },
});
