# AYACX PH

Portafolio de fotografía de Ayacx Ph. El sitio reúne 79 retratos en 19 series, 15 fotos de eventos en tres series, seis planes de fotografía y un espacio para creación audiovisual. La colección Muestras conserva las imágenes acreditadas del sitio anterior.

## Colecciones y movimiento

- `config.js` define el orden de las series, las rutas y los encuadres de las miniaturas. El visor muestra las fotos completas y en color, recorre cada serie y enlaza los originales.
- `asset-manifest.json` documenta el SHA-256, el nombre original y las dimensiones de los 94 JPEG de Ayacx Ph.
- Los enlaces `#retratos`, `#eventos`, `#filmes` y `#muestras` abren directamente sus colecciones. La navegación del visor admite teclado y gestos táctiles.
- La portada usa un monograma, planetas y órbitas construidos en HTML y CSS. `motion.js` genera las estrellas y aplica el ajuste de movimiento. La ilustración de la versión anterior se conserva en Mi visión. Consulta [Créditos](CREDITS.md).
- Los planes se editan en `index.html`. El contacto usa WhatsApp y admite correo o Instagram mediante `contact` en `config.js`.

## Desarrollo y despliegue

Sirve el directorio del repositorio con un servidor HTTP estático. Por ejemplo, ejecuta `python -m http.server 8000` y abre `http://localhost:8000/`. Los archivos de producción se sirven directamente desde la raíz. El sitio funciona con HTML, CSS y JavaScript del navegador y no requiere instalación de paquetes ni compilación.

En GitHub Pages, la fuente es la raíz de `Ayacxdr.github.io`. El repositorio incluye `.nojekyll` y `CNAME` para `www.ayacxph.com`. La configuración del dominio también se administra en **Settings → Pages**.
