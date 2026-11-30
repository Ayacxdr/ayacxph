# AYACX PH

Portafolio de fotografía de Ayacx Ph. El sitio reúne 79 retratos en 19 series, 15 fotos de eventos en tres series, seis planes de fotografía y un espacio para creación audiovisual. La colección Muestras conserva las imágenes acreditadas del sitio anterior.

## Colecciones y movimiento

- `config.js` define el orden de las series, las rutas y los encuadres de las miniaturas. Las miniaturas son monocromas. El visor recorre las fotos en el orden de la galería y muestra cada JPEG completo con su color de origen. El campo opcional `spread` permite abrir una serie con un díptico o un tríptico.
- `asset-manifest.json` documenta el SHA-256, el nombre original y las dimensiones de los 94 JPEG de Ayacx Ph.
- Los enlaces `#retratos`, `#eventos`, `#filmes` y `#muestras` abren directamente sus colecciones. Retratos abre con tres series y permite desplegar las demás. Cada serie también admite un enlace directo mediante `#serie-<id>`. La navegación del visor admite teclado y gestos táctiles.
- La portada muestra un monograma de titanio plegado. La cabecera y el pie usan su versión vectorial. `motion.js` genera las estrellas y aplica el ajuste de movimiento. Una galaxia en blanco y negro acompaña el texto de «Mi visión». Consulta [Créditos](CREDITS.md).
- Los planes se editan en `index.html`. El contacto usa WhatsApp y admite correo o Instagram mediante `contact` en `config.js`.

## Desarrollo y despliegue

Sirve el directorio del repositorio con un servidor HTTP estático. Por ejemplo, ejecuta `python -m http.server 8000` y abre `http://localhost:8000/`. Los archivos de producción se sirven directamente desde la raíz. El sitio funciona con HTML, CSS y JavaScript del navegador y no requiere instalación de paquetes ni compilación.

Para preparar la publicación en PowerShell, ejecuta `./scripts/package-pages.ps1 -Destination ../ayacx-preview` desde la raíz, con una carpeta de destino nueva. El script reúne los archivos públicos y comprueba las fotografías contra el manifiesto.

En **Settings → Pages**, selecciona **GitHub Actions** como fuente y configura **ayacxph.com** como dominio personalizado. Conserva HTTPS habilitado. Al subir cambios a `Ayacxdr.github.io`, el workflow prepara el mismo artefacto, lo publica y compara los archivos de portada y manifiesto servidos por el dominio con los del artefacto. También se puede iniciar desde la pestaña **Actions**.
