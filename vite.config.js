import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Rutas relativas para que funcione en GitHub Pages (/linariastudio/) y como archivo suelto.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        tienda: resolve(import.meta.dirname, 'tienda.html'),
        mesesPasados: resolve(import.meta.dirname, 'meses-pasados.html'),
        nosotras: resolve(import.meta.dirname, 'nosotras.html'),
        eventos: resolve(import.meta.dirname, 'eventos.html'),
        editorial: resolve(import.meta.dirname, 'editorial.html'),
        legal: resolve(import.meta.dirname, 'legal.html'),
        desistimiento: resolve(import.meta.dirname, 'desistimiento.html'),
        gracias: resolve(import.meta.dirname, 'gracias.html'),
        noEncontrada: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
});
