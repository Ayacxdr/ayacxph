# Ayacx Ph

Portafolio fotográfico personal con una dirección visual monocromática: negro, blanco y plata, paneles de cristal, profundidad y movimiento. Construido con HTML, CSS y JavaScript, sin dependencias de ejecución ni proceso de compilación.

## Qué incluye

- Portada editorial con fotografías flotantes, inclinación al cursor y superficies de cristal.
- Escultura animada de cromo líquido en WebGL; alternativa CSS automática cuando WebGL no está disponible.
- Galería con filtros por retratos, urbano, arquitectura, naturaleza y experimental.
- Visor con créditos, anterior/siguiente, flechas del teclado y cierre con Escape.
- Diseño adaptable a móvil, tablet y escritorio.
- Botón para pausar movimiento y respeto a la preferencia del sistema de movimiento reducido.
- **Mi estudio**: carga JPG, PNG y WebP, arrastrar/soltar y colección local persistente en IndexedDB.
- Imágenes y tipografías servidas desde el mismo sitio. No hay analítica, rastreadores ni bibliotecas externas.

## Fotografías de demostración

Las imágenes iniciales son cinco fotografías y un render 3D de Unsplash. **No son obras de Ayacx Ph.** Están marcadas como muestras, con créditos en el visor, `credits.html` y `CREDITS.md`.

Antes de presentar la galería como una colección propia, reemplázalas por tus fotografías. El render de la sección «Mi visión» y las dos fotos de portada también son muestras.

## Publicar tus propias fotos

En el repositorio de GitHub, los archivos públicos se encuentran en la raíz. Si trabajas con el proyecto de Sites, esos mismos archivos están en `dist/`.

1. Copia tus imágenes a `assets/` (idealmente JPG/WebP optimizados de 1.400–2.000 píxeles en su lado mayor).
2. Edita el arreglo `photos` en `config.js`:

```js
{
  id: "retrato-ana",
  title: "Un instante de luz",
  category: "retrato",
  src: "./assets/mi-fotografia.jpg",
  alt: "Descripción breve y concreta de lo que aparece en la fotografía",
  credit: "Ayacx Ph",
  demo: false
}
```

Las categorías válidas son `retrato`, `urbano`, `arquitectura`, `paisaje` y `abstracto`.

3. Cambia las imágenes de portada y de «Mi visión» en `index.html`, incluidos sus textos alternativos y sus avisos de muestra cuando corresponda.
4. Cuando hayas sustituido todas las muestras, actualiza también los textos «Selección de demostración» y la nota al pie de la galería. Conserva los créditos de cualquier recurso de terceros que sigas utilizando.
5. Confirma los cambios en GitHub. Tu proveedor de alojamiento debe desplegar esa nueva versión para que los visitantes vean las fotografías.

**Mi estudio no publica fotografías.** Sus cargas se guardan únicamente en ese navegador y origen. No se sincronizan con GitHub, otros dispositivos ni otros visitantes. Al borrar los datos del navegador se puede perder esa colección: conserva siempre los archivos originales. La recuperación de la clave `portfolioPhotos` de la plantilla anterior funciona solo cuando ambos sitios comparten el mismo origen; no elimina los datos antiguos.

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
| `assets/` | Fotos, icono y fuentes locales |
| `credits.html` / `CREDITS.md` | Autores y fuentes de los recursos de demostración |

## Verificaciones realizadas

- Sintaxis de los tres archivos JavaScript.
- Carga de recursos y revisión visual en escritorio y viewport móvil de 390 px.
- Filtros, navegación del visor, cierre con Escape, menú móvil y pausa de movimiento.
- Importación de una imagen, persistencia tras recarga y eliminación de la imagen de prueba.
- El navegador de revisión no ofrece WebGL: se comprobó la alternativa CSS. El shader WebGL está implementado, pero no se verificó su renderizado en ese entorno.

## Créditos y licencias

Consulta `CREDITS.md` para las imágenes. Las fuentes Space Grotesk y DM Sans se distribuyen bajo SIL Open Font License 1.1; sus licencias y fuentes originales están en `assets/fonts/`.

La marca Ayacx Ph y las fotografías que se añadan posteriormente pertenecen a sus titulares. No se asigna una licencia de redistribución a futuras fotografías personales.
