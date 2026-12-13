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
- `netlify/functions/sports-refresh.js` actualiza los datos deportivos con los adaptadores de `netlify/functions/lib/sports/`.
- `netlify/functions/sports-information.js` publica la copia de los datos deportivos utilizada por la agenda y el reproductor.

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
- El JSON de Fútbol Libre incluye `playbackUnavailable` para las señales conocidas que no pasan la comprobación. `http_403` es una negativa del servidor multimedia. `iframe_denied` indica que su política impide insertarlo. Una señal descartada sigue anunciada y otras fuentes que sí pasaron la comprobación pueden seguir disponibles.
- Agenda y Canales permiten filtrar por origen de los datos. El filtro del reproductor muestra los proveedores con señales habilitadas. **Estado de los proveedores**, al pie de la agenda, muestra si cada feed está actualizado, usa datos anteriores o no responde.
- La biblioteca conserva el logo del proveedor cuando está disponible y complementa los canales con imágenes del [índice de logos de IPTV-org](https://github.com/iptv-org/api#logos). Los canales sin imagen usan un icono de pantalla.
- **LA18** aporta metadatos de [agenda](https://la18tv.su/eventos/json/agenda123.json), [categorías](https://la18tv.su/eventos/json/categories.json) y [catálogo regional](https://la18tv.su/status.json). La hora publicada es UTC−05:00. Se agrupan las variantes de señal de un mismo partido. El estado «Anunciado activo» viene de LA18. La integración de LA18 publica metadatos y las señales autorizadas de los otros proveedores siguen disponibles en la ficha compartida.
- **VivoGol** consulta [partidos](https://ws.kora-api.space/api/matches) y [categorías](https://ws.kora-api.space/api/categories). Convierte los horarios UTC a la presentación habitual en hora de Perú, descarta eventos caducados y valida la respuesta antes de avanzar de página. Solo solicita una segunda página cuando la API indica que hay resultados adicionales. Conserva los idiomas de las opciones publicadas. El proveedor carece de catálogo permanente y figura en el filtro de Agenda.
- Las dos consultas de metadatos de VivoGol usan HTTPS directo, validación de destino y tiempo de espera. Solo se permite una redirección HTTPS de normalización de la barra final en el mismo recurso y origen. El registro expone la última consulta, el error y el origen anunciado por una redirección en `diagnostics.metadata`. Los fallos se reintentan en el siguiente ciclo.

## Registro de proveedores

El endpoint `/.netlify/functions/providers` publica el registro y los feeds configurados. El panel **Estado de los proveedores**, al pie de Agenda, muestra la última actualización, los dominios pendientes, las fuentes habilitadas y las transmisiones HLS que empezaron a reproducirse en esa sesión. La apertura de un iframe externo por sí sola no confirma reproducción.

- `MUNDIAL_PROVIDERS` es una lista JSON opcional de objetos con `id`, `name`, `url`, `refreshSeconds` y `playbackHosts`. La URL debe ser HTTPS y corresponder a un feed JSON autorizado. `enabled: false` desactiva una entrada. El intervalo se limita a 60–3600 segundos.
- Cada feed publica `events` y/o `channels`. Cada evento incluye `id`, `title`, `startsAt` (fecha ISO con zona), `sport`, `league`, `country` y `channelOptions`. Los canales y las opciones incluyen `id`, `name`, `language` y opcionalmente `source`. Una fuente contiene `url`, el tipo opcional `embed` o `hls`, y la fecha opcional `expiresAt`.
- Solo se consultan reproductores de dominios autorizados en `playbackHosts` o `FUTBOL_LIBRE_EMBED_HOSTS`. Las comprobaciones usan HTTPS sin redirecciones, revisan el tipo de respuesta y las políticas de inserción o CORS. `MUNDIAL_SITE_URL` permite indicar otro origen propio cuando Mundial+ se publica con dominio personalizado. Los dominios desconocidos aparecen en el diagnóstico por nombre de host. La actualización nunca agrega dominios de reproducción automáticamente.
- Netlify Blobs guarda los últimos metadatos válidos en `mundial-provider-catalogs`. Los feeds nuevos y Fútbol Libre vuelven a mostrar solo los metadatos durante un fallo o cuando vence la fuente. Las rutas de StreamX-HD mantienen su recuperación habitual y añaden respaldo persistente.
- El trabajo programado `sports-refresh` consulta los cuatro proveedores cada minuto. `LA18_CATALOG_REFRESH_SECONDS` establece la frecuencia del catálogo de LA18 (300 s por defecto, 60–3600 s). Los catálogos de StreamX-HD y Fútbol Libre usan 300 s. Las categorías de LA18 y VivoGol usan 24 h. `LA18_ENABLED=false` y `VIVOGOL_ENABLED=false` deshabilitan cada adaptador.
- `MUNDIAL_PROVIDER_DOMAIN_POLICY` es un objeto JSON que se administra en Netlify Functions. Cada identificador de proveedor admite las listas de dominios exactos `approved` y `rejected`. El inventario guarda la primera y última detección y cuenta las referencias en la última respuesta. Los dominios dejan de aparecer como activos tras siete días sin detección. StreamX-HD usa sus tres orígenes históricos y permite incorporar otros del directorio tras aprobarlos en `approved`. La habilitación de medios sigue la configuración del adaptador. `rejected` tiene prioridad. Las consultas a enlaces de medios comprueban las direcciones DNS al abrir la conexión y rechazan destinos privados y redirecciones.
- Para habilitar una señal de VivoGol se requiere una referencia de autorización en `VIVOGOL_PLAYBACK_PERMISSION` y su dominio exacto tanto en `VIVOGOL_EMBED_HOSTS` como en `approved` de VivoGol. El adaptador comprueba tipo de contenido, vencimiento, CORS o políticas de iframe según corresponda. El panel cuenta por separado las señales habilitadas y las reproducciones confirmadas por el reproductor. El adaptador de LA18 mantiene sus enlaces como metadatos. La autorización de un dominio en `FUTBOL_LIBRE_EMBED_HOSTS` se aplica a Fútbol Libre.

## Información deportiva

La agenda de Mundial+ admite eventos con una señal publicada o con un canal anunciado que figure en el catálogo reproducible. Una ficha puede anunciar un canal disponible sin tener una señal autorizada para ese encuentro. Los datos deportivos se adjuntan por ID original después de comprobar deporte, competición, horario y participantes. Las coincidencias ambiguas conservan la ficha original. Horarios en `America/Lima`.

| Proveedor | Cobertura del adaptador | Configuración |
| --- | --- | --- |
| ESPN | Fútbol, NHL, NBA, WNBA, NFL, MLB, ATP, WTA, Fórmula 1 y UFC | Permiso de datos y rutas por liga en `SPORTS_ESPN_LEAGUES` |
| NHL | Partidos y marcador oficial de NHL | Permiso de datos |
| OpenLigaDB | Bundesliga con escudos sujetos a permiso individual | Datos ODbL con atribución visible |
| TheSportsDB | Calendario por disciplina. Respaldo para MotoGP, boxeo, rugby y voleibol según cobertura | `SPORTSDB_PRODUCTION_KEY` y permiso de datos |
| API-Football | Competiciones de fútbol configuradas | `API_FOOTBALL_KEY` y `SPORTS_API_FOOTBALL_LEAGUES` |
| SportAPI | Marcadores en vivo de Serie A, Ligue 1, MLS y NBA en el plan gratuito | `SPORTAPI_API_KEY` |
| Big Balls Sports Data | Respaldo de Serie A, Ligue 1 y MLS cuando falta un marcador reciente de SportAPI | `BIGBALLS_API_KEY` |
| Football-Data | Competiciones de fútbol admitidas por el plan | `FOOTBALL_DATA_API_KEY` |
| API-Rugby y API-Volleyball | Competiciones configuradas de rugby y voleibol | Claves y mapas de ligas de cada deporte |

1. Guarda las variables de [`.env.example`](.env.example) con alcance **Functions** en Netlify. OpenLigaDB se habilita por defecto para la Bundesliga si `SPORTS_DATA_PROVIDERS` no está definida. Una lista explícita reemplaza ese valor. SportAPI se activa con su propia clave. Guarda la referencia de uso autorizado de los demás proveedores en `SPORTS_DATA_PERMISSIONS` y configura las cuotas en `SPORTS_DATA_DAILY_LIMITS`.
2. Para escudos y retratos, usa `MUNDIAL_TEAM_BADGE_APPROVALS`. Cada clave lleva `proveedor:id` y los valores `url`, `darkUrl` opcional, `credit` y `permission`. Conserva las entradas revisadas de `MUNDIAL_TEAM_CATALOG`. Si la licencia cubre una colección de TheSportsDB o API-Football, puedes habilitar su recuperación automática con `MUNDIAL_ARTWORK_SOURCE_PERMISSIONS` y su `permission` y `credit`. El trabajo requiere también la clave y el permiso de datos en `SPORTS_DATA_PERMISSIONS`. Usa TheSportsDB por ID o nombre, con API-Football como respaldo para fútbol cuando se conoce el país. Comprueba coincidencia de equipo, deporte y división, valida las imágenes y limita las búsquedas. El catálogo conserva imágenes verificadas hasta 30 días y reintenta las búsquedas sin resultado al día siguiente. El navegador prioriza los escudos que aporte la agenda y prueba las alternativas si la imagen falla. Las imágenes de competiciones, países y categorías tienen campos propios.
3. Publica en Netlify y comprueba **Functions → sports-refresh → Run now**. Revisa el log `[sports] refresh` y el endpoint `/.netlify/functions/sports-information`. Los cron de Netlify se ejecutan en despliegues publicados. [Funciones programadas de Netlify](https://docs.netlify.com/build/functions/scheduled-functions/)

La tarea corre cada minuto y guarda en Netlify Blobs los marcadores, las coincidencias, los participantes y la caché de consultas. Resultados conserva los partidos de la agenda durante 24 horas desde su final confirmado o estimado. El marcador solo aparece cuando el proveedor lo publica. OpenLigaDB comprueba la fecha de cambio de la jornada durante los partidos y reutiliza los datos entre actualizaciones. La bitácora de Netlify registra coincidencias ambiguas, escudos faltantes y fallos por proveedor.

Para habilitar SportAPI, crea una clave en el [panel gratuito](https://sportapi.ai/authorize), guarda `SPORTAPI_API_KEY` en Netlify con alcance **Functions** para producción y ejecuta un nuevo despliegue. La función agrupa consultas por fecha y deporte, actualiza los partidos de Serie A, Ligue 1, MLS y NBA de la agenda y recupera los resultados recientes. El campo `sportapi` de `/.netlify/functions/sports-information` indica si a Netlify le falta la variable, el proveedor rechazó la clave o la lectura funciona. El plan gratuito admite hasta 1.000 consultas diarias y 7.000 por mes en UTC. [Planes](https://sportapi.ai/pricing) · [Condiciones de uso](https://sportapi.ai/terms)

El respaldo de fútbol se activa al guardar `BIGBALLS_API_KEY` en el mismo contexto y desplegar de nuevo. En el [registro gratuito](https://bigballsdata.com/get-started?sport=football) selecciona fútbol. Se consulta cerca de la hora del partido y solo cuando no hay un marcador reciente de SportAPI. El plan gratuito cubre un deporte a la vez y su cuota es independiente. Si se agotan ambas cuotas, se conserva temporalmente el último marcador disponible, marcado como desactualizado. [Planes](https://bigballsdata.com/pricing) · [Condiciones de uso](https://bigballsdata.com/legal/terms)

**Análisis** incluye los partidos de fútbol de hoy y mañana según la hora de Lima, incluso si no tienen transmisión. La función programada usa `SPORTAPI_API_KEY`, comparte la caché de partidos con el sistema de marcadores y publica el catálogo por separado en `/.netlify/functions/sports-information?catalog=analysis`. Las previas se buscan desde dos horas antes del inicio. Cuando están disponibles, los informes muestran estadísticas, hasta cinco enfrentamientos previos y la forma reciente en liga. El enriquecimiento hace hasta tres consultas por ejecución y comparte la cuota del proveedor con los marcadores. [Endpoints de SportAPI](https://sportapi.ai/docs)

Flashscore y SofaScore quedan fuera de los adaptadores disponibles. La disponibilidad y la frecuencia del marcador dependen del deporte, los permisos y la cobertura contratada. [OpenLigaDB](https://openligadb.de/en/terms-of-use) · [TheSportsDB](https://www.thesportsdb.com/docs_terms_of_use.php) · [NHL](https://www.nhl.com/info/terms-of-service) · [API-SPORTS](https://api-sports.io/terms) · [Football-Data](https://www.football-data.org/about)

Las estimaciones de Gambeta AI y ZCode se actualizan cada 15 minutos. `SPORTS_ANALYSIS_FORECASTS` permite elegir las fuentes de estimaciones. El catálogo identifica la fuente de cada estimación y muestra por separado los marcadores confirmados.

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

Los controles laterales del reproductor se ocultan tras unos segundos de inactividad. Muévelos a la vista con el mouse o un toque en la parte superior del borde derecho, o pulsa `OK` en el mando. El volumen y las pistas de audio se ajustan desde los controles de la señal.

## Pruebas

```powershell
npm install
npx playwright install chromium
npm test
```

La suite usa respuestas controladas para validar las tarjetas, la orientación del marcador, el respaldo de escudos, las cuotas, la recuperación y el reproductor en escritorio, móvil y modo TV.

## Instalacion como app TV

- La pagina incluye `manifest.webmanifest` con `display: fullscreen`, `orientation: landscape` y `start_url` en modo TV.
- En Android TV/Google TV, usa la opcion del navegador para anadir o fijar la pagina si esta disponible.

## Netlify

La carpeta ya incluye `netlify.toml`. Sube esta carpeta como sitio estatico. Netlify publicara `.` y usara `netlify/functions` para los proxies StreamX-HD.
