# Ayacx Ph

Portafolio fotográfico personal con una dirección visual monocromática: negro, blanco y plata, paneles de cristal, profundidad y movimiento. Construido con HTML, CSS y JavaScript, sin dependencias de ejecución ni proceso de compilación.

## Qué incluye

- Portada editorial con fotografías flotantes, inclinación al cursor y superficies de cristal.
- Auras plateadas, órbitas con reflejos y respuesta sutil de las tarjetas al puntero, sin ampliar ni recortar las fotografías.
- Escultura animada de cromo líquido en WebGL; alternativa CSS automática cuando WebGL no está disponible.
- Galería con 34 retratos de Ayacx Ph organizados en nueve series, además de muestras identificadas en urbano, arquitectura, naturaleza y experimental.
- Retratos como sección inicial; navegación por categorías sin un filtro que mezcle toda la colección.
- Acceso directo a la colección de retratos mediante `#retratos`, mostrando el encabezado completo; separación superior compacta y menú activo según la sección visible.
- Visor de cristal translúcido que deja ver la galería detrás, con controles sin marco y un relieve sutil en todas las categorías. Las áreas de clic permanecen fijas y la selección y el arrastre nativos están bloqueados dentro del visor para navegar rápidamente sin resaltar la foto. Conserva créditos, dimensiones originales, enlace **Ver original**, anterior/siguiente, flechas del teclado y cierre con Escape.
- Navegación en el orden **Inicio → Portafolio → Servicios → Mi visión**, con Servicios entre la galería y el texto personal.
- Seis planes de fotografía con consulta directa por WhatsApp y experiencia desde 2020.
- Diseño adaptable a móvil, tablet y escritorio.
- Botón para pausar movimiento y respeto a la preferencia del sistema de movimiento reducido.
- **Mi estudio**: carga JPG, PNG y WebP, arrastrar/soltar y colección local persistente en IndexedDB.
- Imágenes y tipografías servidas desde el mismo sitio. No hay analítica, rastreadores ni bibliotecas externas.

## Colección de retratos

La sección **Retratos** publica las 34 fotografías aportadas por Ayacx Ph. Los JPEG de `assets/retratos/` son copias exactas de los archivos recibidos: entre 2047 y 2048 píxeles en su lado mayor, sin recompresión, reescalado ni edición de píxeles.

Las series reúnen fotografías con un mismo escenario, iluminación, vestuario y composición. Las variaciones de una toma permanecen juntas; no hay mezcla aleatoria entre sesiones. Cada serie tiene un encabezado y su propio conjunto de imágenes. El orden de `portraitSeries` y el orden de las fotos dentro de cada serie en `config.js` determinan el recorrido de la galería y del visor.

| Serie | Fotografías |
| --- | ---: |
| Entre cristal y verde | 8 |
| Piedra y rojo | 3 |
| Luz de ventana | 3 |
| Contraste blanco | 3 |
| Pasillo claro | 3 |
| Rojo en la luz | 3 |
| Reflejos rojos | 3 |
| Bajo el neón | 3 |
| Luz urbana | 5 |

Cada miniatura tiene un encuadre propio mediante `frameRatio` y `objectPosition`, con la mirada cerca del tercio superior y espacio hacia la dirección de la mirada cuando la toma lo permite. En las composiciones de grupo también se respetan los tercios verticales. Las tomas de cuerpo entero DSC03144 y DSC05285 conservan su proporción para mantener los pies; las imágenes sin margen para recortar mantienen su encuadre original. Los encuadres solo afectan a la presentación en la galería; el visor muestra la imagen completa en su color original y **Ver original** abre el JPEG a su resolución disponible.

Las miniaturas conservan el tratamiento monocromático de la página y revelan el color al pasar el cursor o al recibir foco de teclado. Las fotografías mantienen su orden de lectura dentro de cada serie, también en móvil. El archivo recibido como `DSC02624 (1).jpg` se publica como `DSC02624-1.jpg`, conservando sus bytes originales.

## Fotografías de demostración

Las otras categorías conservan cuatro fotografías y un render 3D de Unsplash. **No son obras de Ayacx Ph.** Están marcados como muestras, con créditos en el visor, `credits.html` y `CREDITS.md`. Las dos fotos de portada y el render de «Mi visión» también siguen identificados como muestras.

## Publicar tus propias fotos

En el repositorio de GitHub, los archivos públicos se encuentran en la raíz. Si trabajas con el proyecto de Sites, esos mismos archivos están en `dist/`.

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

Las categorías válidas son `retrato`, `urbano`, `arquitectura`, `paisaje` y `abstracto`.

Para crear una serie de retratos, añade `{ id, title, description }` al arreglo `portraitSeries` de `config.js` y asigna ese `id` al campo `series` de sus fotografías. Coloca las variaciones de cada toma consecutivamente. Usa la proporción original (`width / height`) cuando un recorte pueda cortar cabezas, manos o pies.

3. Cambia las imágenes de portada y de «Mi visión» en `index.html`, incluidos sus textos alternativos y sus avisos de muestra cuando corresponda.
4. Actualiza los textos y las notas de las categorías que sustituyas. Conserva los créditos de cualquier recurso de terceros que sigas utilizando.
5. Confirma los cambios en GitHub. Tu proveedor de alojamiento debe desplegar esa nueva versión para que los visitantes vean las fotografías.

**Mi estudio no publica fotografías.** Sus cargas se guardan únicamente en ese navegador y origen. No se sincronizan con GitHub, otros dispositivos ni otros visitantes. Al borrar los datos del navegador se puede perder esa colección: conserva siempre los archivos originales. La recuperación de la clave `portfolioPhotos` de la plantilla anterior funciona solo cuando ambos sitios comparten el mismo origen; no elimina los datos antiguos.

## Servicios y tarifas

Los planes se editan en `index.html`; su presentación adaptable está en `services.css`. Los enlaces de cada plan preparan una consulta por WhatsApp, sin enviar mensajes automáticamente.

| Retratos | Fotografías editadas | Precio USD |
| --- | ---: | ---: |
| Esencia | 7 | $80 |
| Presencia | 13 | $150 |
| Editorial | 20 | $250 |

Incluyen dirección durante la sesión, selección y entrega digital. La locación y el estilo se acuerdan con cada cliente; no se fijan duraciones, alquiler de estudio ni plazos de entrega sin acordarlos.

| Eventos | Cobertura | Fotografías editadas aproximadas | Desde USD |
| --- | --- | ---: | ---: |
| Encuentro | Hasta 2 horas | 50 | $180 |
| Relato | Hasta 4 horas | 100 | $320 |
| Memoria | Hasta 6 horas | 150 | $450 |

Son propuestas comerciales orientativas para un fotógrafo, selección de momentos, edición de luz y color y entrega digital. La cotización final depende de la duración, ubicación y alcance. Hora adicional desde $75; traslados y necesidades especiales se cotizan por separado. Estas cantidades no equivalen a retoque detallado de cada retrato.

La referencia de precios publicada por [PhotoStudio Jasam](https://www.photostudiojasam.com/eventos) se utilizó como contraste local para las duraciones y el suplemento por hora; los planes ofrecidos aquí son una propuesta propia, con entregables diferentes. La experiencia desde 2020 procede de los datos facilitados por el fotógrafo.

## Contacto

El botón **Contáctame** abre un chat de WhatsApp con el número **+593 939666272**. El enlace utiliza `https://wa.me/593939666272`, con el código de país y sin el cero inicial del número nacional. Abrir el enlace no envía ningún mensaje automáticamente.

Para personalizarlo, edita `contact` en `config.js`:

```js
contact: {
  whatsapp: "593939666272", // Formato internacional: solo dígitos, sin + ni espacios.
  email: "",      // Introduce tu correo público de contacto.
  instagram: ""   // Introduce tu usuario o URL real de Instagram.
}
```

WhatsApp tiene prioridad. Si eliminas ese valor y defines un email, el botón abrirá el cliente de correo. Si no hay WhatsApp ni email y defines Instagram, abrirá Instagram. El HTML incluye el enlace directo a WhatsApp para que también funcione sin JavaScript: actualízalo junto con `config.js` si cambias el número. El enlace de GitHub se ha retirado del pie de página. No hay formulario ni servidor de recepción de mensajes.

## Ejecutar localmente

Sirve la carpeta que contiene `index.html` con cualquier servidor estático. Por ejemplo:

```sh
python3 -m http.server 8000
```

Después abre `http://localhost:8000`.

## GitHub Pages

El sitio utiliza rutas relativas y `.nojekyll`, por lo que admite GitHub Pages desde la raíz de esta rama. Si Pages no está configurado, en los ajustes del repositorio selecciona **Pages → Deploy from a branch**, la rama **Ayacxdr.github.io** y **/(root)**. Esto depende de los permisos y configuración de tu cuenta. La presencia del código en el repositorio no confirma que GitHub Pages esté activado.

No se requiere instalar paquetes, compilar ni ejecutar GitHub Actions para servir estos archivos estáticos.

## Archivos principales

| Archivo | Uso |
| --- | --- |
| `index.html` | Estructura, portada, textos y secciones |
| `styles.css` | Composición, efectos de cristal y estilos adaptables |
| `config.js` | Fotografías y contacto |
| `app.js` | Filtros, visor, menú y almacenamiento local |
| `motion.js` | WebGL, movimiento, inclinación y animaciones de entrada |
| `effects.js` / `effects.css` | Reflejos interactivos, flotación, auras y pausa de los efectos decorativos |
| `assets/` | Fotos, icono y fuentes locales |
| `credits.html` / `CREDITS.md` | Autores y fuentes de los recursos de demostración |

## Verificaciones realizadas

- Sintaxis de los archivos JavaScript.
- Carga de recursos y revisión visual en escritorio y viewport móvil de 390 px.
- Filtros, navegación del visor, cierre con Escape, menú móvil y pausa de movimiento.
- Importación de una imagen, persistencia tras recarga y eliminación de la imagen de prueba.
- El navegador de revisión no ofrece WebGL: se comprobó la alternativa CSS. El shader WebGL está implementado, pero no se verificó su renderizado en ese entorno.

## Créditos y licencias

Consulta `CREDITS.md` para las imágenes. Las fuentes Space Grotesk y DM Sans se distribuyen bajo SIL Open Font License 1.1; sus licencias y fuentes originales están en `assets/fonts/`.

La marca Ayacx Ph y las fotografías personales pertenecen a sus titulares. No se asigna una licencia de redistribución a los retratos publicados.
