# codeto3dprint-web

Landing page de [codeto3dprint.cloud](https://codeto3dprint.cloud): diseño e impresión 3D en Cuenca, Ecuador.

- `public/`: sitio estático (HTML, imágenes y fuentes).
- `docker-compose.yml`: nginx detrás de Traefik. Al desplegar, descarga la rama `main`.
- `nginx.conf`: configuración del servidor.

Para publicar cambios: sube a `main` y actualiza el proyecto `codeto3dprint-web` en el VPS.
