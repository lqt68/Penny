import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const apiDir = fileURLToPath(new URL('../api', import.meta.url));

export default defineConfig(({ mode }) => {
  // Порт API береться з apps/api/.env, щоб проксі й бекенд не розходились
  const apiUrl = `http://localhost:${loadEnv(mode, apiDir, 'PORT').PORT || 4000}`;

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      // Один origin для SPA і API: cookie з refresh-токеном працює без CORS-складнощів
      proxy: {
        '/api': apiUrl,
        '/socket.io': { target: apiUrl, ws: true },
      },
    },
  };
});
