# AYACX PH

Portafolio de fotografía de Ayacx Ph. El sitio reúne 79 retratos en 19 series, 15 fotos de eventos en cuatro series, seis planes de fotografía y un espacio para creación audiovisual. La colección Muestras conserva las imágenes acreditadas del sitio anterior.

## Colecciones y movimiento

- En `config.js` cada serie marcada con `featured: true` aparece en la selección principal. El archivo completo se despliega bajo la selección.
- Los títulos, las proporciones y los puntos focales de las nueve fotos de la actualización proceden de `manifest.json` de la vista previa entregada. El orden de las fotos marca también el recorrido del visor. El campo opcional `rowSizes` agrupa las imágenes de una serie en filas por afinidad visual. Las miniaturas conservan sus proporciones y pasan de blanco y negro a color al recibir el foco o el puntero.
- El visor muestra el JPEG completo en color, admite teclado y gestos táctiles y enlaza el original. `asset-manifest.json` registra las dimensiones y el SHA-256 de los 94 originales.
- Los enlaces `#retratos`, `#eventos`, `#muestras` y `#filmes` abren la colección correspondiente. Cada serie admite un enlace `#serie-<id>`.
- Los planes se editan en `servicios.html`. Los datos de contacto están en `config.js`.

## Desarrollo y despliegue

Sirve el directorio del repositorio con un servidor HTTP estático. Por ejemplo, ejecuta `python -m http.server 8000` y abre `http://localhost:8000/`. Los archivos de producción se sirven directamente desde la raíz. El sitio funciona con HTML, CSS y JavaScript del navegador y no requiere instalación de paquetes ni compilación.

Para preparar la publicación en PowerShell, ejecuta `./scripts/package-pages.ps1 -Destination ../ayacx-preview` desde la raíz, con una carpeta de destino nueva. El script reúne los archivos públicos y comprueba las fotografías contra el manifiesto.

En **Settings → Pages**, selecciona **GitHub Actions** como fuente y configura **ayacxph.com** como dominio personalizado. Conserva HTTPS habilitado. Al subir cambios a `Ayacxdr.github.io`, el workflow prepara el mismo artefacto, lo publica y compara los archivos de portada y manifiesto servidos por el dominio con los del artefacto. También se puede iniciar desde la pestaña **Actions**.
