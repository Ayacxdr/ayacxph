# Ayacx Ph

Portafolio fotográfico personal con una dirección visual monocromática: negro, blanco y plata, paneles de cristal, profundidad y movimiento. Construido con HTML, CSS y JavaScript, sin dependencias de ejecución ni proceso de compilación.

## Qué incluye

- Portada con Saturno, estrellas y el monograma AY. Las piezas tridimensionales flotan, giran y responden al puntero.
- Destellos y trayectorias discretas acompañan la portada. Las tarjetas responden al puntero sin ampliar ni recortar las fotografías.
- Galería con 114 fotografías originales de Ayacx Ph. La galería reúne 79 retratos en 19 series y 35 fotografías de eventos en 5 series.
- El monograma AY de la cabecera está en `dist/assets/ayacx-ay.svg`. Si cambia, exporta el mismo diseño a `dist/favicon.png` (192 × 192) y `dist/favicon.ico` (16, 32 y 48 px), y actualiza la copia de compatibilidad `dist/assets/favicon.svg`. Mantén las URL estables para los buscadores.
- La tira de la portada toma su selección de `highlights` en `config.js`. Al generar las vistas, el HTML recibe instrucciones de precarga para las tres primeras fotos y, en escritorio, para el resto. Si cambias las proporciones o los puntos de corte de la tira en `portfolio.css`, actualiza también `strip_preloads` en el generador. Se desplaza en bucle, admite arrastre y pausa con el puntero, el tacto, el teclado y el control de movimiento. Cada imagen abre su serie.
- **Al azar** abre una fotografía de la categoría activa. Las vistas se solicitan al acercarse a la pantalla y se eligen según el encuadre y la densidad de píxeles.
- Filtros **Retratos**, **Eventos** y **En movimiento**, con Retratos como colección inicial.
- **En movimiento** presenta el futuro espacio de filmes, contenido y multimedia con el estado **Próximamente**; todavía no contiene vídeos.
- Acceso directo a la colección de retratos mediante `#retratos`, mostrando el encabezado completo; separación superior compacta y menú activo según la sección visible.
- Visor transparente con una composición compacta que da prioridad al tamaño de la fotografía completa. El recorrido y el contador se limitan a la categoría y la serie abiertas; al llegar al final se vuelve al inicio de ese mismo conjunto. Los controles no tienen marco y conservan un relieve sutil. Las áreas de clic permanecen fijas y la selección y el arrastre nativos están bloqueados dentro del visor para navegar rápidamente sin resaltar la foto. **Ver original** aparece centrado debajo de la imagen y **Ayacx Ph · Colección personal** en la parte inferior derecha. El visor conserva anterior/siguiente, flechas del teclado y cierre con Escape; no muestra dimensiones en píxeles ni la marca en la esquina superior izquierda.
- Navegación en el orden **Inicio → Portafolio → Servicios → Mi visión**, con Servicios entre la galería y el texto personal.
- Al recargar, `navigation-reset.js` elimina el fragmento de la URL y devuelve la vista a **Inicio**. Los enlaces directos a secciones siguen funcionando durante la navegación normal.
- Seis planes desplegables de retrato y eventos con consulta directa por WhatsApp.
- Diseño adaptable a móvil, tablet y escritorio.
- Botón para pausar movimiento y respeto a la preferencia del sistema de movimiento reducido.
- Imágenes y tipografías servidas desde el mismo sitio. No hay analítica, rastreadores ni bibliotecas externas.

## Colección de retratos

La sección **Retratos** publica 79 fotografías aportadas por Ayacx Ph, organizadas en 19 series. En **Piedra y calma**, las cinco tomas mantienen su orden y las copias de galería enlazan a los nuevos JPEG de resolución completa en `assets/retratos/originales/`. Las tres fotografías de **Piedra y rojo** usan rutas en `assets/retratos/` y se presentan en Eventos.

Las series reúnen fotografías con un mismo escenario, iluminación, vestuario y composición. Las variaciones de una toma permanecen juntas; no hay mezcla aleatoria entre sesiones. Las portadas se recorren con las flechas, deslizando o mediante el índice. Cada serie abre su propio conjunto de imágenes y tiene un enlace directo, como `#retratos/cristal-y-verde`. El orden de `portraitSeries` y el orden de las fotos dentro de cada serie en `config.js` determinan el recorrido de la galería. El visor abre la fotografía elegida y recorre exclusivamente su serie, con contador propio y retorno circular dentro de esa misma serie.

| Serie | Fotografías |
| --- | ---: |
| Entre cristal y verde | 8 |
| Complicidad | 3 |
| Entre piedra y cielo | 3 |
| A cielo abierto | 2 |
| Luz de ventana | 6 |
| Umbral | 3 |
| Contraste blanco | 3 |
| Pasillo claro | 3 |
| Tarde violeta | 8 |
| Entre palmas | 7 |
| Entre trayectos | 5 |
| Rojo en la luz | 3 |
| Líneas de luz | 3 |
| Reflejos rojos | 3 |
| Bajo el neón | 5 |
| Luz urbana | 5 |
| Última luz | 2 |
| Piedra y calma | 5 |
| Vínculos en rojo | 2 |

Una incorporación anterior añadió veinte JPEG únicos, todos en Retratos. **A cielo abierto** incorpora `DSC02530.jpg` y `DSC02531.jpg`, en ese orden, justo después de **Entre piedra y cielo**. **Luz de ventana** pasa de tres a seis fotografías: conserva sus tres imágenes previas y añade al final `DSC02566.jpg`, `DSC02569.jpg` y `DSC02571.jpg`. **Tarde violeta**, con ocho fotografías, y **Entre palmas**, con siete, se sitúan después de **Pasillo claro** y antes de **Entre trayectos**.

**Tarde violeta** conserva las poses relacionadas juntas y una pareja final, en filas de 3 + 3 + 2. Las seis primeras miniaturas usan una proporción 4:5 con posiciones ajustadas por fotografía; las dos últimas comparten la proporción `1410 / 2047`, centrada, para conservar toda la altura y ajustar únicamente los bordes laterales de `DSC02728.jpg`. **Entre palmas** se organiza en filas de 3 + 2 + 2: las tres primeras tomas comparten la proporción `1247 / 2048`, centrada, para mantener la altura completa y los zapatos, con un ajuste lateral mínimo en `DSC02713.jpg` y `DSC02719.jpg`. Las cuatro restantes usan 4:5, centradas salvo `DSC02716.jpg`, posicionada en `50% 60%`.

Las dos miniaturas de **A cielo abierto** usan 3:2 centrado. Entre las nuevas fotos de **Luz de ventana**, `DSC02566.jpg` usa 3:2, `DSC02569.jpg` conserva su proporción nativa `1612 / 2048` y `DSC02571.jpg` usa 4:5; las tres permanecen centradas. Los encuadres evitan filas desalineadas y conservan manos y pies cuando la composición lo necesita. No se modifica ningún JPEG: el visor muestra siempre la fotografía completa. `CREDITS.md` registra el orden exacto de esta tanda y cada ajuste de miniatura.

La incorporación precedente de quince fotografías añadió trece retratos en cuatro series, agrupados por escenario e iluminación, y las dos fotos de **Brindis** en Eventos. **Umbral** reúne tres imágenes junto a una puerta y se sitúa después de **Luz de ventana**. **Entre trayectos** agrupa cinco retratos en un coche durante el día, actualmente después de **Entre palmas**. **Líneas de luz** reúne tres tomas junto a una baranda, después de **Rojo en la luz**. **Última luz** sigue a **Luz urbana** con dos retratos en un coche de noche.

En esas cuatro series, las miniaturas de **Umbral** y **Entre trayectos** usan una proporción 3:2, y **Última luz** una proporción 4:3. **Líneas de luz** conserva las proporciones nativas para mantener las manos dentro del encuadre. Todas utilizan `objectPosition: "50% 50%"`. El orden exacto de los archivos se documenta en `CREDITS.md`; las variantes de cada escena permanecen consecutivas.

Una incorporación anterior de siete fotografías añadió **Complicidad**, con `DSC02679.jpg`, `DSC02682.jpg` y `DSC02684.jpg`, después de **Entre cristal y verde**. Su fotografía horizontal y sus dos verticales mantienen la proporción original en las miniaturas. También añadió **Entre piedra y cielo**, con `DSC03958-2.jpg`, `DSC03959-2.jpg` y `DSC03960-2.jpg`, con miniaturas 4:5 y posicionamiento ajustado para cada fotografía.

**Bajo el neón** conserva al principio el plano abierto `DSC05124-2.jpg`, añadido en esa tanda de siete, seguido de `DSC05128.jpg`, `DSC05120.jpg`, `DSC05135.jpg` y `DSC05136.jpg`. Las cinco fotografías forman una fila de tres y otra de dos. Las series conservan siempre el orden de sus imágenes: las filas reúnen hasta tres fotografías consecutivas y, cuando quedan cuatro, se reparten en dos parejas para evitar una última fila solitaria. Así, siete fotografías se distribuyen como 3 + 2 + 2 y diez como 3 + 3 + 2 + 2; las series de tres, cinco, ocho y nueve mantienen su reparto habitual.

Cada miniatura tiene un encuadre propio mediante `frameRatio` y `objectPosition`, con la mirada cerca del tercio superior y espacio hacia la dirección de la mirada cuando la toma lo permite. En las composiciones de grupo también se respetan los tercios verticales. Las tomas de cuerpo entero DSC03144 y DSC05285 conservan su proporción para mantener los pies; las imágenes sin margen para recortar mantienen su encuadre original. Los encuadres solo afectan a la presentación en la galería; el visor muestra la imagen completa en su color original y **Ver original** abre el JPEG a su resolución disponible.

Las miniaturas se presentan en escala de grises con un degradado oscuro. Al pasar el cursor o enfocarlas con el teclado, el degradado desaparece y se revela el color de la toma. En móvil, un toque abre el visor en color. Las fotografías mantienen su orden de lectura dentro de cada serie, también en móvil. El archivo recibido como `DSC02624 (1).jpg` se publica como `DSC02624-1.jpg`; los nombres con `(2)` de la tanda de siete se normalizaron con el sufijo `-2`, conservando sus bytes originales. El archivo `DSC05128(3).jpg`, recibido en esa incorporación, era un duplicado exacto del `DSC05128.jpg` ya publicado y no se añadió una segunda vez.

## Colección de eventos

**Eventos** reúne 35 fotografías en cinco series. **Brindis** abre con las dos bebidas de la serie original, continúa con *Margarita · luz y forma* y cierra con tres momentos del brindis en la mesa. **Gastronomía** agrupa las tres tomas de los bocados con chimichurri. **Miradas del aula** reúne los retratos escolares y termina con las dos fotografías de parejas de estudiantes.

| Serie | Fotografías |
| --- | ---: |
| Voces de un encuentro | 9 |
| Piedra y rojo | 3 |
| Brindis | 6 |
| Gastronomía | 3 |
| Miradas del aula | 14 |

El orden de `eventSeries` y de las fotos dentro de cada serie determina el recorrido del visor. Los 20 archivos nuevos conservan los JPEG y PNG recibidos. Las tarjetas de Retratos y Eventos usan vistas WebP sin pérdida en `vistas/`. Al abrir una tarjeta, el visor solicita directamente el JPEG o PNG de `originalSrc`. **Ver original** abre ese mismo archivo. La precarga de tomas vecinas se limita según la conexión y las dimensiones de las imágenes.

## En movimiento

El filtro **En movimiento** abre una presentación de filmes, creación de contenido y multimedia, con el estado **Próximamente** y un enlace de contacto. `config.films` está vacío porque aún no se han aportado vídeos. La sección se presenta mediante `app.js` y `films.css`; agregar futuros vídeos requerirá definir sus datos y su reproducción, además de incorporar los archivos.

## Recursos visuales

Las categorías de demostración Urbano, Arquitectura, Naturaleza y Experimental se retiraron del portafolio. El render `assets/abstract.jpg` se utiliza como fondo de **Contacto** y está atribuido a Veli Batuhan Aytaç. **No es una fotografía de Ayacx Ph.** Su fuente y las de los recursos antiguos archivados se conservan en `CREDITS.md`.

Inicio usa la escena orbital original de WebGL. Cuando el navegador no la puede dibujar, carga un fotograma de la misma geometría. Contacto mantiene su retrato y animación independientes. Consulta la [auditoría de Safari y las pruebas de compatibilidad](AUDITORIA-SAFARI.md).

## Publicar tus propias fotos

Los archivos de la galería están en `dist/`. El flujo de GitHub Pages copia ese directorio y añade el manifiesto de originales desde la raíz del repositorio.

1. Copia tus imágenes a `assets/`. Para conservar toda la calidad disponible, usa los originales sin recomprimir; la galería carga las imágenes de forma diferida.
2. Edita el arreglo `photos` en `config.js`:

```js
{
  id: "retrato-ana",
  title: "Un instante de luz",
  category: "retrato",
  series: "luz-de-ventana",
  src: "./assets/mi-fotografia.jpg",
  originalSrc: "./assets/mi-fotografia.jpg",
  width: 1365,
  height: 2048,
  layout: "portrait",
  frameRatio: 0.8,
  objectPosition: "50% 70%",
  alt: "Descripción breve y concreta de lo que aparece en la fotografía",
  credit: "Ayacx Ph",
  demo: false
}
```

Las categorías fotográficas válidas son `retrato` y `evento`. El filtro `filmes` corresponde a **En movimiento** y no utiliza el arreglo `photos`.

Después de añadir el original y su entrada al catálogo, ejecuta `python scripts/generate-gallery-variants.py` con Python 3.11 o posterior y Pillow. El proceso lee la orientación y las dimensiones, registra el SHA-256 y genera vistas WebP sin pérdida de 360, 528, 720, 1152 y 1728 píxeles de ancho como máximo, sin ampliar el original. Añade 900 px para las portadas de las series y tamaños intermedios para la tira. Las selecciones se editan en `covers` y `highlights` del catálogo. Conserva el perfil de color de los originales RGB. Para sustituir deliberadamente un original registrado, comprueba la toma y usa `--accept-changes`.

Incluye el original, `dist/vistas/`, el catálogo, la portada y el manifiesto en el commit. El despliegue también genera las vistas que falten. Pages sirve la vista inicial, las vistas de la tira de hasta 900 px y los originales de mayor peso. Las demás vistas ya registradas en Git se sirven desde la revisión publicada. El visor solicita el archivo original al abrirlo y permite consultarlo directamente con **Ver original**.

Para crear una serie, añade `{ id, title, description }` a `portraitSeries` o `eventSeries` en `config.js` y asigna ese `id` al campo `series` de sus fotografías. Coloca las variaciones de cada toma consecutivamente. Usa la proporción original (`width / height`) cuando un recorte pueda cortar cabezas, manos o pies.

3. Si sustituyes el render de «Contacto», actualiza su ruta, dimensiones, texto alternativo y créditos en `index.html`, `credits.html` y `CREDITS.md`. Si modificas el encuadre del retrato oni, ajusta también las coordenadas de su malla en `portraits.js`.
4. Actualiza los textos y las notas de las colecciones que sustituyas. Conserva los créditos de cualquier recurso de terceros que sigas utilizando.
5. Confirma los cambios en GitHub. Tu proveedor de alojamiento debe desplegar esa nueva versión para que los visitantes vean las fotografías.

La página pública muestra únicamente la colección publicada en `config.js`. La antigua interfaz de cargas locales se retiró; esta versión no lee ni elimina los datos que pudieran conservar los navegadores de versiones anteriores.

## Servicios y tarifas

Los planes se editan en `index.html`; su presentación adaptable está en `services.css`. Los enlaces de cada plan preparan una consulta por WhatsApp, sin enviar mensajes automáticamente.

| Retratos | Fotografías editadas | Precio USD |
| --- | ---: | ---: |
| Esencia | 7 | $80 |
| Presencia | 13 | $150 |
| Editorial | 20 | $200 |

Incluyen dirección durante la sesión, selección y entrega digital. La locación y el estilo se acuerdan con cada cliente; no se fijan duraciones, alquiler de estudio ni plazos de entrega sin acordarlos.

| Eventos | Cobertura | Fotografías editadas aproximadas | Desde USD |
| --- | --- | ---: | ---: |
| Encuentro | Hasta 2 horas | 50 | $250 |
| Relato | Hasta 4 horas | 100 | $320 |
| Memoria | Hasta 6 horas | 150 | $400 |

Son propuestas comerciales orientativas para un fotógrafo, selección de momentos, edición de luz y color y entrega digital. La cotización final depende de la duración, ubicación y alcance. Hora adicional desde $75; traslados y necesidades especiales se cotizan por separado. Estas cantidades no equivalen a retoque detallado de cada retrato.

La referencia de precios publicada por [PhotoStudio Jasam](https://www.photostudiojasam.com/eventos) se utilizó como contraste local para las duraciones y el suplemento por hora; los planes ofrecidos aquí son una propuesta propia, con entregables diferentes. La experiencia desde 2020 procede de los datos facilitados por el fotógrafo.

## Contacto

En «¿Hablamos?» la categoría se toma de la selección de servicio o de los accesos de contacto. El formulario ofrece seis plantillas editables y conserva el asunto y el mensaje de cada una en memoria mientras la página siga abierta. Se puede empezar en blanco, restaurar o deshacer. Solo **Confirmar envío** inicia el envío. La confirmación satisfactoria borra los borradores. WhatsApp sigue funcionando de forma independiente.

El retrato con máscara oni responde al puntero, al tacto y al teclado. El modo de movimiento del sitio y el ajuste del sistema controlan ambas escenas. Si se pierde el contexto gráfico, se recupera la imagen estática.

Las portadas usan un marco común y `object-fit: cover`. En cada ficha se puede añadir `"coverPosition": "40% 50%"` para mover el encuadre solo en la portada. Se aceptan dos porcentajes entre 0 y 100. Sin este ajuste se utiliza `objectPosition` o el centro. El generador avisa si detecta bandas negras uniformes y simétricas en las portadas. Conviene revisar la toma antes de elegir otro encuadre. Las sombras y los originales se conservan.

El botón **Escribir por WhatsApp** abre un chat de WhatsApp con el número **+593 939666272**. El enlace utiliza `https://wa.me/593939666272`, con el código de país y sin el cero inicial del número nacional. Abrir el enlace no envía ningún mensaje automáticamente.

Para personalizarlo, edita `contact` en `config.js`:

```js
contact: {
  whatsapp: "593939666272", // Formato internacional: solo dígitos, sin + ni espacios.
  email: "ayacx75@gmail.com",
  instagram: ""   // Introduce tu usuario o URL real de Instagram.
}
```

El botón **Enviar correo** abre un diálogo sin salir del sitio. El Worker valida cada solicitud en `/api/contacto` y envía texto plano a una sola dirección verificada. El remitente pertenece al dominio de envío y la respuesta se dirige al visitante. Si el envío falla, se conserva el borrador en el diálogo. La integración y el procedimiento de prueba se describen en [MIGRACION.md](MIGRACION.md).

## Ejecutar localmente

Sirve la carpeta que contiene `index.html` con cualquier servidor estático. Por ejemplo:

```sh
python3 -m http.server 8000
```

Después abre `http://localhost:8000`.

## Alojamiento y reversión

Los dos destinos usan GitHub Actions en la rama `Ayacxdr.github.io`. La variable de repositorio `AYACX_HOSTING=cloudflare` activa Workers Static Assets. Si falta o tiene el valor `pages`, se mantiene el flujo de GitHub Pages. Cambiarla por sí solo no altera el DNS, las rutas ni la versión ya publicada.

Consulta [el procedimiento de prueba, publicación y vuelta a GitHub Pages](MIGRACION.md). Conserva la configuración de Pages con GitHub Actions para poder recuperar la versión anterior.

## Archivos principales

| Archivo | Uso |
| --- | --- |
| `index.html` | Estructura, portada, textos y secciones |
| `styles.css` | Composición, efectos de cristal y estilos adaptables |
| `config.js` | Fotografías, series de Retratos y Eventos, reserva de filmes y contacto |
| `app.js` | Filtros, visor limitado por categoría y serie, presentación de En movimiento, menú y contacto |
| `navigation-reset.js` | Retorno a Inicio y eliminación del fragmento de URL al recargar |
| `filmstrip.js` | Tira continua de la portada y controles de movimiento |
| `motion.js` | Preferencia de movimiento, inclinación y animaciones de entrada |
| `portraits.js` | Retrato WebGL, profundidad, reflejos, niebla y tipografía luminosa |
| `inquiry.js` | Formulario de contacto y validación compartida con el Worker |
| `orbital-hero.js` y `orbital-hero.css` | Geometría, luces, trayectorias y movimiento de la portada |
| `films.css` | Presentación adaptable de En movimiento y sus efectos decorativos |
| `photo-glass.css` | Visor transparente, tamaño de la foto y controles sin marco |
| `portfolio.css` | Portadas, índice, series y composición fotográfica adaptable |
| `services.css` | Planes y disposición adaptable de Servicios |
| `effects.js` / `effects.css` | Reflejos interactivos, flotación, auras y pausa de los efectos decorativos |
| `assets/` | Fotos, icono y fuentes locales |
| `credits.html` / `CREDITS.md` | Procedencia de fotografías, ilustraciones y recursos de terceros |

## Comprobaciones de contenido

El manifiesto registra las dimensiones, el tamaño y la huella SHA-256 de cada uno de los 114 originales. El empaquetado de GitHub Pages comprueba la huella de cada archivo antes de publicarlo.

Las 52 fotos recuperadas de las sesiones están en `dist/originales/`. El visor local las abre desde esa carpeta. En producción, Pages sirve las vistas previas y los 22 JPEG de 10 MiB o más para que también se abran como fotografías en su propia pestaña. Los otros 30 JPEG se sirven desde el mismo commit del repositorio. El campo `url` del manifiesto público indica dónde se abre cada original recuperado.

Antes de publicar nuevas modificaciones, revisa en navegador la portada con WebGL habilitado y deshabilitado, los tres filtros, el recorrido del visor dentro de cada serie, la recarga a Inicio y la presentación en móvil. Estas indicaciones son una lista de revisión, no un registro de pruebas de navegador de esta versión.

## Créditos y licencias

Consulta `CREDITS.md` para las imágenes. Las fuentes Space Grotesk y DM Sans se distribuyen bajo SIL Open Font License 1.1; sus licencias y fuentes originales están en `assets/fonts/`.

La marca Ayacx Ph y las fotografías personales pertenecen a sus titulares. No se asigna una licencia de redistribución a las fotografías publicadas.
