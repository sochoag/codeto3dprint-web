# codeto3dprint-web

Landing page de [codeto3dprint.cloud](https://codeto3dprint.cloud): granja de impresión 3D en Cuenca, Ecuador.

## Cómo está organizado

- `sitio/plantilla.html`: la página completa, en español e inglés a la vez. Cada texto se escribe como `{{texto en español::text in English}}`.
- `sitio/src/`: estilos (`estilos.css`), comportamiento (`main.js`) y la impresora 3D de la portada (`taller3d.js`, con Three.js).
- `sitio/estaticos/`: imágenes, fuentes, `404.html`, `robots.txt` y `sitemap.xml`. Se copian tal cual.
- `public/`: el sitio ya construido, con `/` en español y `/en/` en inglés. Es lo que sirve el VPS, así que se sube a git. No se edita a mano.
- `docker-compose.yml`, `nginx.conf`: nginx detrás de Traefik. Al desplegar, el servidor descarga la rama `main` y sirve `public/`.

## Trabajar en la página

```
npm install
npm run dev      # vista local con recarga
npm run build    # regenera public/
```

Marcas de la plantilla (las resuelve `vite.config.js`):

- `{{es::en}}`: texto según el idioma de la página.
- `{{WA:es::en}}`: enlace de WhatsApp con ese mensaje.
- `{{R}}`: ruta a la raíz del sitio.
- `{{OTRO}}`: enlace a la página del otro idioma.

Si queda alguna marca sin resolver, la construcción falla.

`VISTA_PREVIA=1 npm run build` genera enlaces entre idiomas que funcionan fuera del servidor (para vistas previas). No subas esa versión a `main`.

## Publicar

1. `npm run build` y revisa la página en un navegador.
2. Sube a `main` (con `public/` regenerado).
3. Actualiza el proyecto `codeto3dprint-web` en el VPS.

La Content-Security-Policy de `nginx.conf` solo permite archivos del propio sitio y los reels de www.instagram.com. Si agregas un recurso externo (fuentes, analítica, videos de otro sitio), añade su dominio a la directiva que corresponda.
