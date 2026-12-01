import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        port: 5173,
        // /api vai para o servidor web local (porta 8100, porque a 8000 é do
        // motor de gravação). O motor é chamado diretamente em 127.0.0.1:8000.
        proxy: {
            '/api': 'http://127.0.0.1:8100',
            '/agent': { target: 'ws://127.0.0.1:8100', ws: true }
        }
    }
})
