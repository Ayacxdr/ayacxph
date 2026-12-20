# AYACX PH · Compatibilidad con Safari

Auditoría previa a la publicación · 19 de diciembre de 2026 (Quito) · Versión de referencia `6dbefab`.

> **Actualización de portada**. La auditoría que sigue documenta la versión histórica `6c03e68`. La portada actual recupera la escena orbital de `6dbefab`. Si WebGL falla, se presenta un fotograma exportado de la misma geometría. Se conservan los ajustes de privacidad, el formulario y la animación de Contacto.

## Diagnóstico

La captura muestra una recomendación de la interfaz de Safari. No identifica un archivo ni una petición. En el sitio de referencia, los recorridos de Inicio y Contacto en WebKit no reprodujeron un bloqueo de red, un error de consola ni una cookie de seguimiento. **El desencadenante concreto del aviso sigue sin confirmarse.** La corrección cubre los puntos de fallo reproducibles cuando el navegador restringe el almacenamiento o los gráficos.

WebKit documenta [la protección contra la identificación del dispositivo y las lecturas de Canvas](https://webkit.org/blog/15697/private-browsing-2-0/) y [los cambios de Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/). Ver un lienzo WebGL en una página no permite atribuirle el aviso. La página mantiene las preferencias del visitante. No intenta detectar el modo privado ni muestra instrucciones para rebajar la protección.

## Revisión de código, red y plataforma

| Área | Hallazgo y decisión |
| --- | --- |
| Recursos | El recorrido observado de la aplicación usa el propio origen para fuentes, fotografías, estilos y scripts. Sin bibliotecas de seguimiento, gestores de etiquetas, balizas de analítica ni fuentes remotas. El despliegue de Workers sirve los originales y las vistas sin solicitar GitHub Raw. WhatsApp es un enlace externo voluntario. |
| Cloudflare Free | No se observó una baliza de Web Analytics ni un sitio de analítica con instalación automática para el dominio. Rocket Loader, Mirage y Polish estaban desactivados. Se conservaron las protecciones perimetrales y el envío de correo del Worker. Las cabeceras NEL y Report-To son [diagnóstico de red de Cloudflare](https://developers.cloudflare.com/network-error-logging/). En navegadores compatibles pueden producir informes de red. No se encontró evidencia de que desencadenaran el aviso. |
| Datos en el navegador | El sitio no necesita cookies de aplicación. La única preferencia local es `ayacx-motion`. Las excepciones de lectura y escritura se toleran. Los datos del formulario se mantienen en la memoria del documento, sin persistencia al recargar ni transferencia a analítica. |
| Gráficos | La portada anterior dependía de WebGL. Contacto medía y dibujaba los glifos en Canvas 2D para subirlos como textura. Se sustituyó esa ruta por el recurso local `rotulos.webp`. Se retiraron el planeta y el código gráfico obsoleto. No se extraen píxeles ni identificadores del procesador gráfico. |
| Audio | El icono de barras controla el movimiento. La versión revisada no incluye un reproductor, pistas, contexto Web Audio ni lectura de muestras. «En movimiento» anuncia contenido futuro. |
| Contacto | Los seis asuntos y mensajes son editables. Al elegir otra categoría se guarda un borrador separado. Empezar en blanco y restaurar admiten deshacer. Revisar, editar o cerrar no envía datos. Solo **Confirmar envío** hace POST al propio origen, sin credenciales y sin seguir redirecciones. El servidor vuelve a validar los campos, limita solicitudes, controla duplicados y fija el destino. |

## Implementación visual

Inicio y Contacto usan imágenes locales que se presentan antes de activar los efectos. `portraits.js` anima mallas con relieve, con articulación del saludo, cables, cabello y respiración. El visor refleja «FORMA». La amplitud de la brisa, la respiración y el barrido metálico de la máscara aumenta en pantallas pequeñas. La textura móvil del astronauta pesa 625 792 bytes y la grande 1 153 526. La rotación actualiza la textura si cambia la fuente seleccionada.

El renderizado se suspende fuera de vista, con un diálogo abierto o con la pestaña oculta. Se limita la frecuencia en celular. Si se solicita reducir el movimiento, se pausa desde el control o falla la inicialización gráfica, se conserva la ilustración estática. La recuperación del contexto vuelve a preparar la escena. Se corrigió también el desbordamiento horizontal del formulario a 320 px.

## Pruebas antes de publicar

- [Pruebas de Safari en macOS y Safari de iOS en el simulador de iPhone](https://github.com/Ayacxdr/ayacxph/actions/runs/50571550107) sobre el código de `021af87`. Ambas pruebas funcionales pasaron. Se comprobó la portada, la apertura de un original desde la cinta, Contacto, la selección previa de Evento, edición y restauración, y el enlace de WhatsApp. En la primera ejecución el simulador agotó el tiempo antes de abrir la URL. Se separó el arranque y se añadieron reintentos de apertura sin cambios en las protecciones.
- Safari 26.2 de iOS en simulador usó WebGL en ambas escenas. Safari 27.2 de macOS utilizó las dos imágenes estáticas. Tras un tiempo de espera con la automatización inicial, se repitió la [prueba de macOS en ventanas normal y privada](https://github.com/Ayacxdr/ayacxph/actions/runs/50572458983) con navegación por teclado. El sistema confirmó la ventana privada antes y después de cargar la página. Los dos recorridos finalizaron sin errores del guion de prueba.
- Quedan fuera del alcance de estos resultados la navegación privada nativa de iOS, el hardware del iPhone del aviso, sus extensiones y su red. En los ejecutores se conservaron los ajustes de Safari disponibles. No se certificó el estado de cada interruptor del sistema.
- WebKit de Playwright en Windows, con sesiones aisladas de 320, 390, 820 y 1440 px. El paquete de producción cargó Inicio y Contacto sin solicitudes fallidas ni errores de página. Se comprobó la vía WebGL, el movimiento reducido y el bloqueo simultáneo de Canvas y almacenamiento. No hubo desbordamiento horizontal.
- WebKit y Edge con densidad 3×, cambio de orientación, pérdida y restauración forzadas del contexto, pausa manual, fuera de pantalla y en diálogo. Sin cookies al finalizar. Un error HTTP 503 simulado conservó el texto escrito.
- Recorrido de las 24 series con el paquete local en Edge, a 390 y 1440 px. Se abrieron los 114 originales en ambos tamaños. Se compararon el título, la URL de la imagen, el enlace al original y las dimensiones naturales con el catálogo. Sin errores. También se verificaron la cinta, las categorías de contacto, los planes, la opción de filmes y los enlaces de WhatsApp sin salir del sitio.
- Seis categorías con preselección, edición, cambio de ida y vuelta, vaciado, restauración, deshacer y reapertura. Cero envíos al revisar y editar. Una solicitud interceptada al confirmar. Los cuatro casos de `node --test tests/contact.test.js` pasaron. Se probó la respuesta del proveedor con un doble de prueba, sin despachar correo real.
- Empaquetado y simulación de despliegue con EMAIL, INQUIRIES y RETRIES. Verificados por SHA-256 114 originales y 672 vistas. Se verificaron además los píxeles y perfiles de 87 copias de entrega.

## Cómo repetir la comprobación

El flujo **Comprobar Safari** se ejecuta manualmente o en ramas `qa/safari-*` en el repositorio público. La rama de pruebas `qa/safari-mac` limita el recorrido a macOS. Sirve `dist` en la interfaz de bucle local de macOS. La prueba no tiene acceso al buzón ni usa el Worker. El script de prueba y su ruta de resultados quedan fuera del sitio publicado.

Para contrastar el aviso del sistema en un iPhone físico, abrir [ayacxph.com](https://ayacxph.com/) en Safari con las protecciones activadas, en una pestaña normal y una privada. Comprobar la portada, pausar y reanudar, abrir un original, volver a la galería, elegir Evento y revisar un borrador sin confirmar. Si aparece el aviso, registrar versión de iOS, modo, acción previa y, con el inspector de Safari en un Mac, los errores y dominios bloqueados sin recoger datos personales. La prueba desde una página web no puede inspeccionar la barra nativa de Safari ni acreditar que el aviso desapareció de todos los iPhone.
