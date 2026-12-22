# Publicación de Ayacx Ph

El origen de las fotos sigue siendo la rama `Ayacxdr.github.io`. Los originales y las vistas se sirven como archivos estáticos bajo el mismo dominio. La ruta `/api/contacto` ejecuta el Worker de correo. No hace falta R2, Images ni una suscripción de pago.

## Prueba sin cambios de DNS

Usar Node 24 actualizado, pnpm 11.25.0 y Python 3.12. Ejecutar en un checkout limpio. La generación conserva las vistas existentes. No usar `--accept-changes` durante la migración.

```sh
pnpm install --frozen-lockfile --ignore-scripts
python -m pip install Pillow==11.3.0
python scripts/generate-gallery-variants.py
python scripts/cloudflare.py .cf-preview
pnpm exec cf deploy .cf-preview --mode preview --no-provision --dry-run
node scripts/package-contact.mjs
pnpm exec cf deploy --prebuilt --mode preview --no-provision
```

Usar una carpeta nueva en cada ejecución. Comprobar el nombre `ayacxph-prueba` y la ausencia de rutas de producción en el resultado de la compilación antes de publicar. El subdominio de pruebas es público y envía `X-Robots-Tag: noindex, nofollow, noimageindex`. En este ejemplo, sustituir ORIGEN por la dirección HTTPS que devuelva Cloudflare.

```sh
python scripts/cloudflare.py .cf-preview --verify-url ORIGEN
```

La auditoría compara por SHA-256 la portada, robots, mapa de imágenes, catálogo, manifiesto, dependencias versionadas y todas las fotos. Comprueba también la política de indexación y la directiva `no-transform` en las fotografías. Abrir las colecciones y el visor en móvil y escritorio, comprobar el avance rápido, los enlaces originales, ambos lienzos, controles de movimiento, servicios y contacto. Revisar que las solicitudes de fotos sean del mismo origen.

La portada integra las hojas de estilo en el orden original y se reutiliza durante 60 segundos. El empaquetador reúne los seis scripts de interfaz en su orden de ejecución y conserva el catálogo por separado para que agregar fotos no invalide la caché del código. Si cambia la secuencia de etiquetas, mantiene las descargas independientes. El código, el catálogo, las fuentes y el símbolo usan rutas con huella en `/static/`. Las vistas conservan sus propias rutas con huella. Los originales mantienen las direcciones existentes y se revalidan.

En la zona Free, elegir **Respect Existing Headers** en Browser Cache TTL. La portada anuncia las tres primeras fotos con prioridad alta en el HTML, justo después del viewport. Dejar el catálogo y la interfaz con `defer` y prioridad automática. Evitar anticipar estos scripts mediante la cabecera `Link`. El navegador necesita conocer la pantalla para elegir una sola variante de cada foto. Las fuentes se solicitan desde el CSS integrado con `font-display: swap`. Comprobar HTTP/3 y Brotli. Dejar desactivadas la optimización de fotos en el CDN, la ofuscación de correo y la reescritura de scripts.

El paquete conserva las vistas existentes. Para las fotos de `highlights`, prueba una codificación WebP sin pérdidas de las vistas de hasta 664 px y solo añade las copias más pequeñas. La auditoría compara dimensiones, modo, píxeles y perfiles con cada vista de partida. Las rutas nuevas llevan la huella del archivo. No hay que editar el catálogo publicado a mano.

La cinta usa las mismas fuentes adaptativas en la precarga, el primer dibujo y los botones interactivos. Al probar cambios, retrasar la descarga de `interfaz.js` y verificar que las fotos visibles ya se muestran, que no se repiten las solicitudes y que se abre el original correcto. Probar 1366 × 768 y 1883 × 945 en escritorio para comprobar que la banda entera queda visible bajo la portada. En móvil comprobar el arrastre y la pausa táctil.

En pantallas de hasta 640 px, `phone_widths` calcula las vistas adicionales a partir del ancho de cada marco, la proporción del original y la densidad de pantalla. Si se modifican los anchos de la cinta, sus pesos o la altura en `portfolio.css`, actualizar también `strip_shares`, `phone_widths` y `strip_preloads`. Ejecutar `python scripts/generate-gallery-variants.py` y conservar las vistas anteriores. Para 390 × 844 a densidad 2, los tres primeros archivos actuales miden 238, 238 y 418 px de ancho. Comparar por separado cuándo terminan sus descargas y cuándo se pintan en pantalla.

En la primera visita móvil, el contexto WebGL espera hasta 350 ms si las fotos visibles siguen pendientes de decodificar. Probar también una descarga interrumpida. La portada 3D debe arrancar aunque una vista falle. En el visor, abrir la ficha con el botón de información, navegar y comprobar que solo indique «Original en pantalla» cuando se muestre el archivo original. Una pulsación de Escape cierra la ficha y la siguiente cierra el visor.

Mantener la [regla de configuración de Cloudflare](https://developers.cloudflare.com/rules/configuration-rules/settings/) para `http.host eq "ayacxph.com"` con `disable_rum: true`. Así se evita la inserción automática de analítica y se permite comprimir el HTML durante la transferencia. La publicación comprueba que la portada se sirva comprimida al solicitar gzip y compara la portada, los créditos y los servicios por SHA-256 después de descomprimirlos. Conservar `no-transform` en las fotografías de `/vistas/`, `/originales/` y `/assets/`. Si se revierte a una versión con `no-transform` en el HTML, comprobar la integridad con el verificador de esa misma versión.

El SVG de cabecera viaja dentro del HTML si pesa como máximo 1 KiB. La pestaña conserva la ruta versionada. El navegador reserva la altura de la cinta mientras descarga la interfaz y tiene una oportunidad de pintar el contenido antes de crear el contexto WebGL. Al cambiar la portada, verificar el alto de la cinta antes y después de cargar los scripts en móvil y escritorio, el efecto al pasar el cursor y el inicio del 3D con y sin movimiento reducido.

Para comparar tiempos, alternar visitas sin caché desde la misma red de Ecuador y los mismos perfiles de pantalla. Probar el dominio con DNS normal y registrar el protocolo y el centro de datos con `CF-Ray` o `X-Served-By`. Anotar el primer byte, el mayor elemento visible, la descarga y la presentación de las tres primeras fotos. Registrar también cuánto transcurre desde el primer byte hasta verlas en cada visita y después calcular la mediana. Separar esta medición de cualquier prueba con IP fija. [La selección del nodo de Cloudflare depende de la red](https://developers.cloudflare.com/support/troubleshooting/general-troubleshooting/geographic-traffic-routing/).

## Activación

1. Conservar el respaldo del código, la versión exitosa de Pages y la zona completa exportada desde Spaceship. Un escaneo DNS público puede omitir subdominios y verificaciones.
2. Tras validar la prueba, añadir el dominio a Cloudflare Free sin transferir su registro. Cotejar registro por registro, incluidos MX, TXT, CAA, verificaciones y correo si existen. Conservar los cuatro A de GitHub en la raíz y el CNAME de www. Dejar inicialmente los registros en modo DNS únicamente. El SOA y los NS de autoridad serán propios de Cloudflare.
3. Si hay DNSSEC, retirar el DS antiguo en el registrador siguiendo el procedimiento de Spaceship. Confirmar en el registro padre que ha desaparecido y esperar a que expire su TTL en las cachés antes de modificar la delegación. El 17 de diciembre de 2026 la autoridad de .com indicaba 86 400 segundos. Verificarlo de nuevo antes de retirar el DS, registrar el momento en que ya no aparezca en la zona padre y contar el plazo desde ese momento. No reutilizar claves ni firmas de otro proveedor.
4. Usar únicamente el par de NS que asigne la zona. Verificar delegación, respuestas, HTTPS y certificados. Mantener GitHub Pages como origen. Al activar el proxy en la raíz y www usar TLS completo estricto. No activar transformaciones de imagen, ofuscación de correo ni reescritura de scripts. Verificar que las políticas de bots permitan Googlebot, Bingbot y OAI-SearchBot.
   Las [redirecciones de la zona](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/) se ejecutan antes del Worker en la fase `http_request_dynamic_redirect`. Ver el orden de las reglas en la sección de URL canónicas. Solo actúan con el proxy habilitado.
5. En GitHub → Settings → Secrets and variables → Actions, comprobar los secretos `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_API_TOKEN`. La cuenta tiene un token específico de CI con `Individual Workers Editor` solo para el Worker existente `ayacxph` y los permisos `Zone Read` y `Workers Routes Write` solo para ayacxph.com. El token no permite crear el Worker desde cero. En caso de reconstrucción, crear primero el Worker privado sin rutas y actualizar el alcance del token. No incluir facturación, R2 ni edición de registros DNS. No escribir credenciales en el repositorio.
6. Para publicar desde una sesión autorizada, preparar `python scripts/cloudflare.py .cf-live --mode live`, ejecutar `pnpm exec cf deploy .cf-live --mode live --no-provision --dry-run`, añadir el Worker con `node scripts/package-contact.mjs --email` y contrastar el paquete. Tras completar las pruebas, publicar con `pnpm exec cf deploy --prebuilt --mode live --no-provision`. La modalidad live crea rutas delante de Pages y conserva sus registros. La raíz es canónica y www redirige a ella.
7. Contrastar `python scripts/cloudflare.py .cf-live --verify-url https://ayacxph.com`, comprobar que no exista noindex en producción y verificar las rutas, la redirección www, el certificado y la navegación. Para restablecer DNSSEC, verificar la delegación de la zona en el registro padre y la firma de Cloudflare en ambos servidores. Anotar la hora de publicación de los NS nuevos. Tener en cuenta que el 18 de diciembre el TTL de los NS anteriores en .com era de 172 800 segundos. Evitar publicar el nuevo DS en Spaceship mientras los resolutores puedan consultar la zona anterior sin la nueva firma. Validar el DS de Cloudflare contra la DNSKEY vigente y verificar la cadena y el indicador AD en resolutores validadores.
8. Una vez estable, establecer la variable de repositorio `AYACX_HOSTING` en `cloudflare`. Cada push a la rama principal desplegará el paquete mediante GitHub Actions. Mantener Pages disponible. Enviar el sitemap del dominio a las herramientas de Google y Bing si se dispone de propiedades verificadas. La decisión de indexar pertenece a cada buscador.

## URL canónicas y redirecciones

Las páginas indexables son `https://ayacxph.com/` y `https://ayacxph.com/credits`. Los fragmentos apuntan a secciones de la portada y no se incluyen como páginas independientes en el sitemap. El paquete se genera con las rutas originales del manifiesto y los datos de autor y descripción de cada fotografía del catálogo. La página estática de servicios se conserva para el alojamiento de respaldo.

Cada entrada de [scripts/redirects.json](scripts/redirects.json) representa una regla de Cloudflare. La clave es el destino que se añade a `https://ayacxph.com`. Comparar `lower(http.request.uri.path)` con las rutas de la lista únicamente en los hosts `ayacxph.com` y `www.ayacxph.com`. Usar 301 y preservar la consulta. Por ejemplo, `http://www.ayacxph.com/sobre-mi?ref=qr` debe ir directamente a `https://ayacxph.com/?ref=qr#vision`.

Las reglas `ayacx_seo_portafolio` y `ayacx_seo_contacto` dirigen las rutas antiguas con y sin barra final a `/#portafolio` y `/#contacto`. Solo coinciden con las rutas enumeradas. El envío del formulario a `/api/contacto` queda fuera de estas reglas. Para revertir este cambio, desactivar únicamente esas dos reglas y retirar las dos entradas correspondientes del archivo de comprobación. Conservar `ayacx_seo_vision`, `ayacx_seo_servicios`, `ayacx_seo_inicio`, `ayacx_seo_creditos` y la regla general.

Mantener al final la regla general. La expresión `(http.host eq "www.ayacxph.com") or (http.host eq "ayacxph.com" and not ssl)` redirige a `concat("https://ayacxph.com", http.request.uri.path)` con 301 y conservación de la consulta.

GitHub Actions comprueba los destinos al finalizar el despliegue. La publicación del Worker deja intactas las reglas de zona. Para cambiar rutas, actualizar tanto la zona como el archivo de comprobación. El comando siguiente comprueba las redirecciones públicas desde la raíz del repositorio sin cambiar la configuración.

```sh
python -c "import sys; sys.path.insert(0, 'scripts'); import seo; seo.check_redirects()"
```

## IndexNow

El Worker estático `ayacxph-indexnow` sirve exclusivamente el archivo de verificación en la ruta exacta `ayacxph.com/<clave>.txt`. Esta ruta tiene prioridad sobre `ayacxph.com/*`. Mantener deshabilitados workers.dev y las URL de vista previa. El archivo es público en el dominio y se administra aparte del repositorio y del despliegue principal.

Para comprobarlo, consultar IndexNow en GSC Wizard para `sc-domain:ayacxph.com`. La URL del archivo debe devolver HTTP 200 y texto plano con la clave exacta, sin etiquetas ni salto de línea. Al solicitar el rastreo, enviar solo las URL canónicas modificadas. Una respuesta 202 deja pendiente la validación. Una respuesta 200 confirma la aceptación, sin garantizar la indexación.

Si se cambia la clave, publicar el nuevo archivo y su ruta exacta antes de retirar la anterior. Para desactivar IndexNow, dejar de enviar URL, desvincular la clave en GSC Wizard y retirar solo la ruta y el Worker de verificación. Conservar el Worker `ayacxph`, su ruta general y el DNS.

## Envío de consultas

Cloudflare Email Sending en Workers Free requiere un destinatario verificado en la cuenta. El enlace EMAIL de producción solo permite enviar desde `contacto@avisos.ayacxph.com` hacia `ayacx75@gmail.com`. GitHub Actions no modifica el DNS. La prueba aislada no lleva EMAIL y no puede enviar mensajes reales.

El remitente está autenticado en el subdominio `avisos.ayacxph.com`. Conservar los tres MX y el TXT de SPF en `cf-bounce.avisos`, el TXT de DKIM en `cf-bounce._domainkey.avisos` y el TXT de DMARC en `_dmarc.avisos`. Al revisar entregas, consultar el estado del subdominio y comprobar SPF, DKIM y DMARC en las cabeceras recibidas, además de la carpeta de Gmail. La clasificación de futuros mensajes depende del proveedor.

Tras generar los recursos, `scripts/package-contact.mjs` incorpora el Worker, la validación, la plantilla y el monograma AY al formato Build Output v1 fuera del directorio público. La ruta de escritura acepta únicamente solicitudes JSON desde el dominio canónico. Se aplican un campo trampa, validación, seis intentos por minuto y dirección IP, y un límite de repetición por contenido. El recibo local de éxito caduca en cinco minutos. Estos controles de Cloudflare son locales al centro de datos y no garantizan una exclusión global entre regiones. El sitio no guarda los datos del formulario en una base de datos ni los registra en consola.

El correo incluye texto plano, HTML y una copia de `dist/favicon.png` incrustada mediante CID. Las cabeceras `X-Priority` y `X-MSMail-Priority` solicitan prioridad alta. Para marcar siempre estas consultas como importantes en Gmail, configura un filtro por el remitente exacto `contacto@avisos.ayacxph.com` y mantén activa la protección contra spam. La foto del remitente se gestiona por separado en Contactos de Google.

#### Plantilla para responder desde Gmail

El aviso del formulario y la plantilla de respuesta comparten la presentación de `worker/mail-frame.js`. Para exportar una copia en una carpeta nueva, ejecuta `node scripts/reply-template.mjs ../Plantilla-AY`. El archivo EML contiene el borrador sin destinatarios, el texto alternativo y la imagen incrustada. El HTML sirve para previsualizarlo sin conexión. El exportador no envía correos ni publica archivos en el sitio.

En Gmail de escritorio, activa Plantillas en Configuración → Avanzadas. Abre el borrador de referencia, selecciona Más opciones → Plantillas → Guardar borrador como plantilla → Guardar como plantilla nueva. Inserta la plantilla desde la conversación del cliente y revisa el asunto, el destinatario y el texto antes de enviar. Este proceso es independiente de los borradores de Apps Script.

Ejecutar `node --test tests/contact.test.js` para las pruebas aisladas. Un GET a `/api/contacto` debe devolver 405. Para confirmar la entrega real, usar el diálogo publicado con un mensaje de prueba autorizado y comprobar la recepción y el encabezado Reply-To en la bandeja de destino. Si falta una verificación o el proveedor rechaza el mensaje, no se muestra el estado de éxito.

## Reversión

- Si solo falla la prueba, mantener intactos los DNS y la variable de alojamiento.
- Si se retiró el DS y se cancela el cambio antes de delegar, verificar que Spaceship siga como autoridad y restaurar allí la firma automática. Validar el DS publicado y la resolución con DNSSEC antes de cerrar la incidencia.
- Para un problema posterior con los archivos, en Workers & Pages → ayacxph → Deployments, volver a la última versión comprobada. Si aún no hay versión buena, retirar las rutas del Worker y dejar los registros de GitHub en modo DNS únicamente. La copia que ya sirve Pages queda disponible sin volver a publicar. Comprobar primero su certificado y el dominio personalizado.
- Para nuevos despliegues en Pages, establecer `AYACX_HOSTING=pages` y ejecutar el flujo de Pages solo si el paquete sigue cabiendo. Conservar el artefacto anterior si el catálogo ha crecido. La referencia inicial es `2798d26cc81c1aaa21599dff04e0d4ac421833c2`. Para recuperar la copia, usar `git bundle verify ayacxph.git.bundle` y `git clone ayacxph.git.bundle recuperacion` en una ruta nueva. No reescribir la historia.
- Solo si falla la delegación, confirmar que la zona guardada en Spaceship sigue completa y que el DS de Cloudflare se retiró y expiró. Restaurar `launch1.spaceship.net` y `launch2.spaceship.net`, esperar la propagación y volver a habilitar DNSSEC con las claves válidas de Spaceship. Comprobar HTTPS, correo, verificaciones, visor y hashes de referencia.
