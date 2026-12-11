import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Una sola plantilla (sitio/plantilla.html) genera la página en español (/) y en inglés (/en/).
// Marcas que entiende la plantilla:
//   {{texto en español::text in English}}   elige el idioma de la página
//   {{WA:mensaje en español::message in English}}   enlace a WhatsApp con el mensaje
//   {{R}}   ruta hasta la raíz del sitio ("" en español, "../" en inglés)
//   {{OTRO}}   enlace a la página del otro idioma
const WHATSAPP = '593992731459';
const raiz = resolve(import.meta.dirname, 'sitio');
// VISTA_PREVIA=1 enlaza los idiomas con index.html, para verla fuera del servidor.
const vistaPrevia = process.env.VISTA_PREVIA === '1';

function plantilla() {
  return {
    name: 'plantilla-bilingue',
    transformIndexHtml: {
      order: 'pre',
      handler(_html, ctx) {
        const en = ctx.filename.replace(/\\/g, '/').endsWith('/en/index.html');
        let html = readFileSync(resolve(raiz, 'plantilla.html'), 'utf8');
        const elige = (es, ing) => (en ? ing : es);
        html = html.replace(/\{\{WA:([\s\S]*?)::([\s\S]*?)\}\}/g, (_, es, ing) =>
          `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(elige(es, ing))}`);
        html = html.replaceAll('{{R}}', en ? '../' : '');
        const otro = en ? (vistaPrevia ? '../index.html' : '../') : (vistaPrevia ? 'en/index.html' : 'en/');
        html = html.replaceAll('{{OTRO}}', otro);
        html = html.replace(/\{\{([\s\S]*?)::([\s\S]*?)\}\}/g, (_, es, ing) => elige(es, ing));
        if (html.includes('{{')) throw new Error('Quedó una marca sin traducir en la plantilla');
        return html;
      },
    },
  };
}

export default defineConfig({
  root: raiz,
  base: './',
  publicDir: 'estaticos',
  plugins: [plantilla()],
  // Nombre del modelo 3D: en la vista previa va en base64 dentro de un .txt
  define: { __MODELO__: JSON.stringify(vistaPrevia ? 'u1.glb.txt' : 'u1.glb') },
  build: {
    outDir: resolve(import.meta.dirname, 'public'),
    emptyOutDir: true,
    assetsDir: 'build',
    // Three.js va en un archivo aparte que solo carga la portada 3D.
    chunkSizeWarningLimit: 700, // Three.js con el cargador de modelos GLB
    rollupOptions: {
      input: { es: resolve(raiz, 'index.html'), en: resolve(raiz, 'en/index.html') },
    },
  },
});
