# codeto3dprint-web

Landing page de [codeto3dprint.cloud](https://codeto3dprint.cloud): diseño e impresión 3D en Cuenca, Ecuador.

- `public/`: sitio estático (HTML, imágenes y fuentes). `public/index.html` es la fuente: se edita directamente. Los scripts que la generaron en diciembre de 2026 no se conservaron.
- `docker-compose.yml`: nginx detrás de Traefik. Al desplegar, descarga la rama `main`.
- `nginx.conf`: configuración del servidor.

Para publicar cambios: sube a `main` y actualiza el proyecto `codeto3dprint-web` en el VPS.

Antes de publicar, revisa la página en un navegador. La Content-Security-Policy de `nginx.conf` solo permite cargar archivos del propio sitio y los reels de www.instagram.com: si agregas un recurso externo (fuentes, analítica, videos de otro sitio), añade su dominio a la directiva que corresponda.
