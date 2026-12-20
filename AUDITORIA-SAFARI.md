# AYACX PH · Auditoría de Safari y privacidad

## Seguimiento de la primera visita privada · 20 de diciembre de 2026

**No se reprodujo el aviso al escribir `ayacxph.com` directamente en Safari privado.** La recomendación pertenece a la interfaz de Safari. [WebKit explica el control de compatibilidad](https://webkit.org/blog/15697/private-browsing-2-0/). No se pudo atribuir el aviso del iPhone del usuario a un componente de la página. El sitio no intenta detectar la navegación privada, leer la interfaz del navegador ni cambiar sus protecciones.

### Safari de iPhone antes del despliegue

Las pruebas se realizaron con Safari de Apple en dos simuladores de iPhone 16 nuevos sobre la versión publicada `a320b38`. Se comprobó el inicio privado antes de introducir el dominio, se tecleó la dirección sin prefijo ni parámetros, se reconoció la portada, se solicitó una recarga y se volvió a comprobar el inicio privado en una pestaña nueva. La invitación inicial de iOS a configurar el bloqueo de pestañas con Face ID se distinguió del aviso de compatibilidad. Se conservó la configuración predeterminada.

| Sesión válida | Primera apertura | Tras solicitar la recarga |
| --- | --- | --- |
| [iOS 18.6](https://github.com/Ayacxdr/ayacxph/actions/runs/50591266434/job/156105538343) | Portada en 5 capturas, sin aviso reconocido | Portada en 5 capturas, sin aviso reconocido |
| [iOS 26.2](https://github.com/Ayacxdr/ayacxph/actions/runs/50590628949/job/156103574009) | Portada en 5 capturas, sin aviso reconocido | Portada en 5 capturas, sin aviso reconocido |

En iOS 18.6 se arrancó Safari directamente. En iOS 26.2 se inició con una página de bucle local antes de abrir la pestaña privada, sin visitar aún el dominio. Otros intentos agotaron el tiempo de apertura o captura del simulador y se excluyeron. Los intervalos entre capturas dependen de la carga del ejecutor. El reconocimiento de texto puede omitir mensajes breves y no certifica lo ocurrido en un dispositivo físico.

En una [repetición posterior con ambos simuladores](https://github.com/Ayacxdr/ayacxph/actions/runs/50679905300), el dominio fue la primera dirección introducida. En iOS 18.6 se analizaron 47 fotogramas de la grabación, desde las sugerencias del teclado hasta la portada, reconocida en 34 fotogramas. Safari indicó que estaban disponibles el lector y la traducción. En iOS 26.2 se agotó el tiempo para extraer el vídeo y se utilizó una captura de la portada. Safari presentó la ayuda de su menú de pestañas. En ninguno se reconoció la recomendación de reducir protecciones. Las dos comprobaciones incluyeron otras cinco capturas tras solicitar la recarga.

El flujo **Primera visita en Safari privado de iPhone** se puede repetir desde GitHub Actions en el repositorio público. Usa simuladores desechables, sin credenciales del sitio. El reconocimiento se ejecuta en el Mac de pruebas y las capturas se guardan como artefactos durante un día. El registro indica cuántos fotogramas se pudieron extraer. Si el número es cero, se revisa una captura fija. Ningún script de la prueba se distribuye con el sitio.

### Red y protección de datos

- En dos contextos de WebKit independientes a 393 × 852 puntos y escala 3×, HTTPS devolvió 200 y HTTP hizo una única redirección 301 a HTTPS. En ambos casos se cargó un solo documento final, sin cookies, solicitudes a terceros, recargas automáticas, errores de red ni errores de consola.
- La traza de primera visita mostró cinco vistas de la cinta y ningún original. Se abrió un contexto de dibujo WebGL para la portada. No se observaron lecturas de píxeles, consultas de identificadores gráficos, extracción de audio ni llamadas a `sendBeacon`. La portada siguió disponible al denegar el acceso al almacenamiento y a la información de navegación.
- La revisión de Cloudflare y el documento servido no mostró inyección de analítica ni desafíos JavaScript durante la prueba. No se cambiaron los controles de seguridad de la zona.
- Como prueba independiente se usó el parámetro sintético `?verificacion=prueba-privada`. La cabecera HTTP `Referer` repetía esa consulta en 8 de 8 solicitudes iniciales al mismo dominio en WebKit y 9 de 9 en Edge. **Esto requiere parámetros y no explica la entrada directa del usuario.**
- Se añadió [`Referrer-Policy: strict-origin`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy) a las [respuestas estáticas de Workers](https://developers.cloudflare.com/workers/static-assets/headers/). La URL inicial llega al destino solicitado. Las peticiones posteriores omiten la ruta y la consulta en esa cabecera. En el paquete local las repeticiones bajaron a 0 de 8 y 0 de 9. El POST interceptado conservó el origen correcto y solo se produjo tras confirmar. El verificador de despliegue exige la política en Inicio, Servicios y Créditos. Se conservaron la interfaz, el catálogo, los scripts del navegador y el Worker de envío.

## Auditoría inicial

Referencia publicada `aae165b` · Prueba inicial de [`0834ff8`](https://github.com/Ayacxdr/ayacxph/commit/0834ff87402621c4165bd877ad7064e714efb30f) · 20 de diciembre de 2026, Quito

## Diagnóstico

La recomendación de la captura pertenece a la interfaz de Safari. **No se ha confirmado qué la activó en ese iPhone.** Durante la visita de referencia a [ayacxph.com](https://ayacxph.com/) en WebKit a 390 y 1440 px, las solicitudes observadas fueron del propio dominio. No se registraron bloqueos de red, errores HTTP o de JavaScript, ni cookies. Inicio, Servicios y Créditos respondieron por HTTPS con estado 200 sin cabecera Set-Cookie. Una solicitud GET a `/api/contacto` devolvió 405, tal como está previsto. No se encontró rastreo que hubiera que eliminar. El aviso por sí solo no identifica al responsable.

WebKit explica [las protecciones frente al seguimiento, las lecturas del lienzo y el acceso a URL](https://webkit.org/blog/15697/private-browsing-2-0/) y [los cambios en Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/). La web no inspecciona el modo de navegación, no lee la barra del navegador ni altera los ajustes del visitante. El diagnóstico distingue entre el aviso del navegador y los siguientes problemas de la web que sí pudimos reproducir.

| Prueba en WebKit y Edge | Referencia | Corrección verificada |
| --- | --- | --- |
| Interrumpir y devolver el contexto WebGL de la portada | El navegador comunicaba la recuperación pero Saturno quedaba estático | Se muestra el fotograma de la misma escena y se reconstruyen geometría, programas y proyección cuando vuelve el contexto |
| Abrir un diálogo sobre la portada | La animación continuaba debajo | Se pausa y vuelve cuando la sección está visible y el visitante admite movimiento |
| Vaciar un borrador, cambiar de servicio, regresar y restaurar | Se perdía Deshacer y, con él, el texto personalizado | Se mantiene una revisión por servicio y se recuperan asunto y mensaje |

## Código, red y datos

- **Recursos.** Se revisaron las páginas, los scripts publicados y el empaquetado. Los recursos de interfaz, tipografías, fotografías y módulos se sirven desde el propio origen. La compatibilidad con enlaces antiguos de GitHub Raw en el validador no genera solicitudes en el paquete de Workers. Los enlaces a WhatsApp y redes sociales requieren que el visitante los abra. No se cargan iframes publicitarios, gestores de etiquetas, SDK de seguimiento ni fuentes de terceros.
- **Cloudflare Free.** En la zona activa no se encontró instalación automática de Web Analytics para el dominio ni su baliza en la navegación. Rocket Loader, Mirage, Polish y la ofuscación de correo estaban desactivados. Se mantuvieron los controles de seguridad. Las cabeceras NEL y Report-To corresponden al [diagnóstico de red de Cloudflare](https://developers.cloudflare.com/network-error-logging/) y pueden producir informes en navegadores compatibles. No hay evidencia de que causaran la advertencia.
- **Almacenamiento.** La única clave local de la web es `ayacx-motion`. Si el navegador deniega su lectura o escritura, el control funciona durante la visita. Los borradores quedan en memoria mientras la página está abierta y se eliminan tras un envío aceptado. No se guardan en cookies, en almacenamiento persistente ni en la URL.
- **Navegación y fotos.** La portada conserva la opción de comenzar arriba al recargar sin leer la cadena de consulta. Se libera el control de restauración del desplazamiento al terminar. La carga anticipada de fotos trata los datos de conexión como opcionales. Si están restringidos se mantienen el visor, las vistas adaptativas y la descarga del original.
- **Gráficos.** Los dos lienzos WebGL solo dibujan. No se extraen píxeles, identificadores de GPU ni huellas de tipografía. El texto de la escena de contacto usa una textura local. Ambos renderizadores se suspenden fuera de vista, en segundo plano y con diálogos abiertos, y respetan el movimiento reducido. Si falla la inicialización, la compilación de los shaders o el dibujo, se conserva la versión estática. La escena de contacto deja de solicitar fotogramas tras una excepción de dibujo. Con densidad 3× en WebKit y Edge, se forzó una excepción en cada escena y ambas conservaron sus alternativas estáticas, sin errores repetidos. También se comprobó la recuperación de WebGL en Contacto y el cambio de orientación.
- **Audio.** El botón de barras pausa o reactiva animaciones. No hay reproductor ni código de Web Audio, análisis de muestras o acceso al micrófono. Se probó la función de movimiento que existe en la página.

## Contacto y seguridad

Las seis plantillas contienen los textos suministrados para Retrato, Evento, Fotografía artística, Proyecto comercial, Colaboración creativa y Otra idea. Se respetan las selecciones previas en Servicios y Contacto. El asunto y el cuerpo admiten edición libre, incluidas fechas, lugares e ideas. Las acciones de vaciar y restaurar comparten un nivel de deshacer por categoría hasta que se edita el texto. El cambio de plantilla se anima solo si se acepta movimiento.

El primer paso valida y abre la revisión. Cerrar el diálogo o abandonar la página cancela una revisión pendiente de confirmar. Solo una activación de **Confirmar envío** por el visitante con el diálogo abierto inicia el POST a `/api/contacto`, sin credenciales y sin seguir redirecciones. El Worker conserva la validación independiente, origen y destino fijos, tamaño máximo, campo trampa, límites de frecuencia y protección contra duplicados. La comprobación en la interfaz complementa los controles del servidor. Los envíos de prueba se interceptaron o usaron un proveedor simulado. No se remitió ningún correo a Gmail.

## Verificación previa a publicación

- **[Safari de Apple en GitHub Actions](https://github.com/Ayacxdr/ayacxph/actions/runs/50584189701).** El recorrido pasó en Safari 27.2 para macOS en ventanas normal y privada y en Safari de iOS 26.2 en un simulador de iPhone 16. En los tres recorridos se cargaron la portada, la cinta, un original, Contacto, las seis plantillas y el enlace de WhatsApp. Se registraron cero errores del guion, cero recursos web externos y cero solicitudes de envío. La ventana privada de macOS se confirmó antes y después de navegar. En macOS se observó WebGL en Inicio y el fotograma estático en Contacto. En el simulador de iPhone se observó WebGL en ambas escenas.
- **[Interfaz de Safari sobre el dominio publicado](https://github.com/Ayacxdr/ayacxph/actions/runs/50584696876).** El ejecutor de la prueba funcional no pudo guardar su captura. En un segundo simulador independiente se reconoció la portada de producción anterior al cambio en las capturas inicial y posterior al intento de recarga. No se reconoció el aviso en esas capturas. La prueba privada llegó a la pantalla de inicio privada, sin confirmar la carga del dominio. Se separó [la repetición de esta prueba](https://github.com/Ayacxdr/ayacxph/actions/runs/50585905299) de las pruebas locales. Esta auditoría previa a publicación no acredita la navegación privada en el iPhone físico ni todos los ajustes de su red o del sistema.

- **WebKit y Edge.** En el paquete de producción se probaron 320, 390 y 1440 px, y movimiento reducido a 820 px en WebKit. No se observó desbordamiento horizontal. A 320 px se denegaron simultáneamente las API de almacenamiento, la información de conexión y la creación de contextos de Canvas. Las alternativas gráficas, plantillas y contacto continuaron operativos.
- **Interacción.** Atrás y Adelante, recarga con parámetros, pausa manual, elección de Evento y Retrato, las seis plantillas, edición, cierre y reapertura, WhatsApp, rechazo de confirmación sintética y recuperación ante un HTTP 503 simulado. Enter abrió la revisión sin enviar. La prueba positiva interceptó una sola solicitud tras la confirmación.
- **Imágenes.** En móvil y escritorio, con el paquete local de Workers, se abrieron los 114 originales de las 24 series y se contrastaron título, URL y dimensiones. El empaquetado comprobó por SHA-256 los 114 originales y 672 vistas. También verificó los píxeles y perfiles de 87 copias de entrega. Sin cambios en el catálogo ni en los archivos fotográficos.
- **Servidor.** Las cuatro pruebas de `node --test tests/contact.test.js` pasaron, incluidas la validación de las plantillas, las respuestas del proveedor y la prevención del envío duplicado.

## Prueba adicional con conexión lenta

En el primer despliegue, la espera del módulo de contacto permitía editar el mensaje antes de recibir la plantilla. Al simular 1,8 segundos de demora en WebKit, se mostró temporalmente Retrato aunque el visitante había elegido Evento y la plantilla sustituyó el texto escrito durante la descarga. Se corrigió la apertura para mostrar inmediatamente el servicio elegido. Mientras se carga el módulo, se reservan el asunto, el mensaje y los controles de plantilla. Los datos de contacto permanecen editables. Al reabrir el diálogo se usa el módulo ya cargado.

Con la demora simulada en WebKit y Edge, la selección fue Evento desde la apertura, los campos editables quedaron disponibles al recibir la plantilla y las seis categorías superaron el recorrido. Se añadió una comprobación de regresión en `tests/safari.js`. Los envíos siguieron interceptados. Esta comprobación complementa la prueba de Safari para iOS sobre el código inicial.

La publicación inicial en Workers validó [889 respuestas HTTPS](https://github.com/Ayacxdr/ayacxph/actions/runs/50585975293), entre ellas todos los originales y sus vistas. La compilación de producción seleccionó 86 copias adicionales de la cinta frente a las 87 del entorno local. El empaquetador solo incluye una copia extra si ocupa menos y comprueba su igualdad de píxeles y perfiles. El catálogo de producción conservó su huella previa.

## Cómo repetir la comprobación

El flujo **Comprobar Safari** sirve `dist` en la interfaz de bucle local del ejecutor de macOS. El código de prueba y sus rutas no se incluyen en producción. Si el simulador proporciona una captura de la interfaz de Safari, el flujo busca la recomendación mediante reconocimiento local de texto. El análisis de una captura no cubre todos los instantes de la navegación ni certifica cada ajuste del sistema.

Para contrastar el aviso del iPhone original, abrir ayacxph.com con sus protecciones activadas en una pestaña normal y otra privada. Probar una primera visita, recargar, abrir un original, volver a la galería y revisar un mensaje sin confirmar el envío. Si aparece el aviso, anotar versión de iOS, modo y acción inmediatamente anterior. Con el inspector de Safari en un Mac se pueden contrastar únicamente los dominios bloqueados y errores, sin compartir consultas, mensajes ni identificadores personales.
