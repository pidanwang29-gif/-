import { build, preview } from 'vite';
import react from '@vitejs/plugin-react';

const command = process.argv[2] || 'dev';
const hostIndex = process.argv.indexOf('--host');
const host = hostIndex >= 0 ? process.argv[hostIndex + 1] : '127.0.0.1';
const config = {
  configFile: false,
  plugins: [react()],
  optimizeDeps: {
    entries: ['index.html'],
    include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    exclude: ['lucide-react'],
    esbuildOptions: { absWorkingDir: process.cwd() },
  },
};

if (command === 'build') {
  await build(config);
} else if (command === 'preview') {
  const server = await preview({ ...config, preview: { host } });
  server.printUrls();
} else {
  await build(config);
  const server = await preview({ ...config, preview: { host } });
  server.printUrls();
}
