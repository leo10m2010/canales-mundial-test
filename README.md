# Player Embed

Abre la pagina con servidor local para evitar bloqueos de seguridad de `file://`.

## Windows

Ejecuta `start-server.bat` y abre:

```text
http://localhost:8080
```

Si un embed sigue sin cargar, normalmente es porque el sitio bloquea iframes o porque una extension del navegador bloquea scripts del propio embed.

La agenda usa Netlify Functions para evitar CORS. Con `start-server.bat` la biblioteca manual funciona, pero marcador y agenda automatica pueden no cargar hasta usar Netlify o Netlify CLI.

## Estructura

- `index.html`: estructura de la pagina.
- `styles.css`: interfaz, player y responsive.
- `channels.js`: lista editable de respaldo. Por defecto esta vacia porque los canales vienen de StreamX-HD.
- `script.js`: renderizado, cambio de canales y fullscreen.
- `tests/`: smoke tests y referencias visuales Playwright para escritorio, móvil y TV.
- `netlify/functions/streamx-events.js`: proxy de agenda StreamX-HD.
- `netlify/functions/streamx-channels.js`: proxy de canales 24/7 StreamX-HD.
- `netlify/functions/futbol-libre.js` consulta los metadatos públicos de agenda y catálogo de Fútbol Libre.
- `netlify/functions/thesportsdb-events.js`: proxy de eventos y marcadores por fecha TheSportsDB.

El embed manual acepta URLs directas o iframes con `src`.

## Modos

- `PC`: modo por defecto en computadora. Abre el player sin fullscreen automatico y deja el iframe libre para mouse/teclado.
- `TV`: intenta fullscreen al reproducir y activa un overlay para que el control remoto no lo robe el iframe.
- En `TV`, el inicio enfoca eventos/canales y se navega con flechas.
- Puedes forzar modo con `?mode=pc` o `?mode=tv`.
- En Android TV/Xiaomi TV Box se detectan teclas D-pad por `key`, `code` y `keyCode`.
- Si el navegador no reporta bien el dispositivo, al detectar un control remoto se activa modo TV automaticamente.
- Para diagnosticar un control remoto, abre `?debugRemote=1` y pulsa botones: se vera `key`, `code`, `keyCode` y accion normalizada.

## Datos y actualizacion

- Directorio de dominios activos: `streamveri.xyz`.
- Canales por evento: dominio StreamX-HD activo + `/eventos.json`.
- Canales 24/7: dominio StreamX-HD activo + `/canales/canales.json`.
- Fútbol Libre complementa la misma agenda y biblioteca. Un evento o canal compartido conserva una sola ficha. El selector del reproductor muestra una opción por señal y distingue el proveedor de cada una.
- El adaptador de Fútbol Libre toma los horarios del JSON que usa el sitio, en hora peruana, y el catálogo de los datos estructurados de su portada. La agenda se actualiza cada 60 segundos y usa los últimos datos válidos ante errores. Si falla el catálogo principal, prueba `futbollibreya.pe`.
- `FUTBOL_LIBRE_EMBED_HOSTS` admite dominios autorizados separados por comas o espacios. Al refrescar la agenda, la función resuelve las rutas relativas y decodifica el parámetro Base64 `r` cuando existe. El campo `embed` de cada opción válida conserva la URL original y la resuelta. Una ruta que termina en `.m3u8` se clasifica como `hls`. Si falta la lista o la URL falla la validación, la opción conserva su nombre e idioma.
- Configura `FUTBOL_LIBRE_EMBED_HOSTS` en Netlify con los dominios exactos cuyo operador haya autorizado el uso en Mundial+. Los reproductores HTML se abren en un iframe. HLS usa video nativo o hls.js, requiere que el origen permita cargar la lista y sus segmentos desde Mundial+ y funciona en ambas ventanas del reproductor. Para los canales 24/7, el adaptador usa el reproductor y los identificadores de canal que publica el catálogo.
- Los detalles del evento muestran los nombres e idiomas anunciados en Agenda18. Los canales sin señal autorizada se conservan como información y el catálogo incluye sus logos públicos.
- Agenda y Canales permiten filtrar por origen de los datos. El filtro del reproductor muestra los proveedores con señales habilitadas. **Estado de los proveedores**, al pie de la agenda, muestra si cada feed está actualizado, usa datos anteriores o no responde.
- La biblioteca conserva el logo del proveedor cuando está disponible y complementa los canales con imágenes del [índice de logos de IPTV-org](https://github.com/iptv-org/api#logos). Los canales sin imagen usan un icono de pantalla.
- Marcadores adicionales: `thesportsdb.com/api/v1/json/123/eventsday.php`.
- Puedes definir `THESPORTSDB_API_KEY` en Netlify; si no existe se usa la key publica `123`.

## Registro de proveedores

El endpoint `/.netlify/functions/providers` publica el registro y los feeds configurados. El panel **Estado de los proveedores**, al pie de Agenda, muestra la última actualización, los dominios pendientes, las fuentes habilitadas y las transmisiones HLS que empezaron a reproducirse en esa sesión. La apertura de un iframe externo por sí sola no confirma reproducción.

- `MUNDIAL_PROVIDERS` es una lista JSON opcional de objetos con `id`, `name`, `url`, `refreshSeconds` y `playbackHosts`. La URL debe ser HTTPS y corresponder a un feed JSON autorizado. `enabled: false` desactiva una entrada. El intervalo se limita a 60–3600 segundos.
- Cada feed publica `events` y/o `channels`. Cada evento incluye `id`, `title`, `startsAt` (fecha ISO con zona), `sport`, `league`, `country` y `channelOptions`. Los canales y las opciones incluyen `id`, `name`, `language` y opcionalmente `source`. Una fuente contiene `url`, el tipo opcional `embed` o `hls`, y la fecha opcional `expiresAt`.
- Solo se consultan reproductores de dominios autorizados en `playbackHosts` o `FUTBOL_LIBRE_EMBED_HOSTS`. Las comprobaciones usan HTTPS sin redirecciones, revisan el tipo de respuesta y las políticas de inserción o CORS. `MUNDIAL_SITE_URL` permite indicar otro origen propio cuando Mundial+ se publica con dominio personalizado. Los dominios desconocidos aparecen en el diagnóstico por nombre de host. La actualización nunca agrega dominios de reproducción automáticamente.
- Netlify Blobs guarda los últimos metadatos válidos en `mundial-provider-catalogs`. Los feeds nuevos y Fútbol Libre vuelven a mostrar solo los metadatos durante un fallo o cuando vence la fuente. Las rutas de StreamX-HD mantienen su recuperación habitual y añaden respaldo persistente.

## Identificación de equipos y escudos

Mundial+ usa primero los escudos válidos del proveedor y orienta los datos de TheSportsDB según las identidades del local y del visitante. Normaliza abreviaturas, alias y tildes y compara deporte, país, competición y división cuando están disponibles. Un resultado ambiguo conserva el icono deportivo.

- `THESPORTSDB_API_KEY` habilita búsquedas de equipos por nombre para los planes que las incluyen. Con la clave pública el enriquecimiento usa identificadores de equipo cuando el feed los proporciona. La consulta respeta los límites de la API.
- `API_FOOTBALL_KEY` habilita una consulta alternativa para equipos de fútbol con país conocido. Ambas claves se guardan como variables de Netlify Functions.
- `MUNDIAL_TEAM_BADGE_APPROVALS` es un objeto JSON con claves `thesportsdb:<id>` o `api-football:<id>`. Cada valor incluye la `url` exacta autorizada, `credit` visible y `permission` con la licencia o referencia interna a la autorización. Se conservan los IDs del feed aunque el escudo siga pendiente. Verifica los derechos de la imagen antes de añadir la entrada. [Términos de TheSportsDB](https://www.thesportsdb.com/docs_terms_of_use.php) · [Documentación de API-Football](https://www.api-football.com/documentation-v3)
- `MUNDIAL_TEAM_CATALOG` admite una lista JSON opcional de registros revisados con `id`, `provider` (`thesportsdb` o `api-football`), `name`, `aliases`, `sport`, `country`, `competition`, `url` y `updatedAt` en milisegundos. El catálogo también consulta las aprobaciones antes de servir una imagen.
- Netlify Blobs conserva coincidencias por 30 días y consultas sin resultado por 24 horas. Si falla una API, se conserva un escudo previamente autorizado y se reintenta tras una pausa breve. El diagnóstico muestra fuentes y errores sin incluir claves de API. Las imágenes se cargan de forma diferida y una imagen rota cede su lugar al siguiente escudo disponible o al icono del deporte.
- Servidores de agenda: se actualizan cada 2 minutos.
- Canales 24/7: se actualizan cada 10 minutos.
- La agenda se pinta apenas llega StreamX-HD; TheSportsDB enriquece marcadores cuando hay coincidencia.
- El filtro `Mundial` muestra los eventos de Copa del Mundo publicados por StreamX-HD.
- Por defecto se muestran solo los eventos del dia seleccionado. Si hoy no hay eventos, se abre el proximo dia disponible.
- Al volver a la pestana o app, solo se actualizan las fuentes que ya esten vencidas.
- El boton `Actualizar agenda` fuerza una lectura nueva y evita el cache normal.

## Teclado

- `ArrowRight`, `PageDown` o `N`: siguiente fuente.
- `ArrowLeft`, `PageUp` o `P`: fuente anterior.
- `C`: abrir/cerrar canales.
- `F`: pantalla completa.
- `T`: alternar modo PC/TV.
- `I`: en modo TV, liberar o recuperar el control del iframe.
- `E`: atras.
- `Esc`, `Backspace` o boton Back del control remoto: atras.
- `OK`/`Enter`: en TV abre canales o selecciona el canal enfocado.
- `Menu`: abre/cierra canales en TV.
- `ChannelUp`/`ChannelDown`: siguiente/anterior fuente cuando el control lo soporta.

En modo TV, la navegacion usa foco espacial: las flechas saltan al boton visualmente mas cercano en esa direccion.

En pantalla completa y en Android TV, la barra se oculta tras unos segundos de inactividad. Mueve el mouse al borde inferior, toca ese borde o pulsa `OK` en el mando para volver a mostrarla.

## Pruebas

```powershell
npm install
npx playwright install chromium
npm test
```

Las pruebas no dependen de proveedores externos. Validan navegación, bumper,
entrada branded al player, timeout, cambio automático de fuente y estado final de
recuperación en 1440×900, móvil y TV 1920×1080.

## Instalacion como app TV

- La pagina incluye `manifest.webmanifest` con `display: fullscreen`, `orientation: landscape` y `start_url` en modo TV.
- En Android TV/Google TV, usa la opcion del navegador para anadir o fijar la pagina si esta disponible.

## Netlify

La carpeta ya incluye `netlify.toml`. Sube esta carpeta como sitio estatico. Netlify publicara `.` y usara `netlify/functions` para los proxies StreamX-HD.
