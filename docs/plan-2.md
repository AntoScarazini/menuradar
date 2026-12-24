# MenuRadar 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajustar MenuRadar a Uruguay y hacer que cada menú salga con la carta premium en tres idiomas, publicada en GitHub con un toque, con el enlace de muestra en el primer WhatsApp y el mapa sin cadenas y con pines agrupados.

**Architecture:** Igual que hoy: página estática sin build, lógica pura en `js/core/*.js` con patrón dual (`window.MR` / `module.exports`) probada con `node --test`, vistas en `js/ui/*.js`, datos en IndexedDB. Se suman `schedule.js` (horarios) y `publish.js` (API de datos de Git de GitHub con `fetch` inyectable); `export.js` pasa a la plantilla premium de `muestras/atrevida/index.html`.

**Tech Stack:** HTML/CSS/JS vanilla, Leaflet 1.9.4, leaflet.markercluster 1.5.3 (nuevo, en `vendor/`), qrcode-generator 1.4.4, GitHub REST API (git data), API Translator del navegador (opcional), Google Fonts en la carta. Pruebas: `node --test`, `fake-indexeddb`, Playwright.

**Spec:** `docs/diseno-2.md` (y `docs/diseno.md` para lo que no cambia)

## Global Constraints

- La interfaz de la app va en español con "tú" (como hoy). Los textos para los negocios (mensaje de presentación, carta) van en español rioplatense con "vos".
- Idiomas de la carta: `es` (siempre), `pt`, `en`. Lo que no está traducido se muestra en español.
- Por defecto: `countryCode: '598'`, `currency: '$'`, `agency: 'Menús Digitales UY'`, `timezone: 'America/Montevideo'`.
- La clave de GitHub (`settings.github.token`) nunca sale en el respaldo, en el menú publicado ni en el HTML.
- Todo texto de usuario u OSM se escapa antes de entrar en HTML. En la carta solo se aceptan imágenes `data:image/(png|jpe?g|webp|gif);base64,…` o rutas que dé `assetFor`, y colores `#rrggbb`.
- La vista previa sigue en un iframe con `sandbox="allow-popups allow-same-origin"`, sin scripts: la carta tiene que verse completa sin JS.
- Los menús guardados antes de este cambio se abren y se ven sin errores.
- Commits con los trailers de la sesión.

## Review Focus

1. Una publicación que se corta a mitad de camino (falla un blob o el commit) no mueve la rama: el error sale en español y la versión anterior sigue en línea. (Task 6 unit)
2. Dos menús con el mismo nombre de negocio (muestra y real, o dos sucursales) reciben `slug` distintos: publicar uno nunca pisa al otro. (Task 6 unit)
3. Un horario mal escrito ("12 a 15", "mediodía") no da un "Abierto" falso: ese día no muestra estado y el editor avisa "No entiendo este horario". (Task 3 unit + Task 5 e2e)
4. Una carta traducida a medias muestra en español cada campo que falta, sin huecos. (Task 4 unit)
5. Un menú viejo, con `colors.primary`, `hours` en texto y `address`, se ve en la plantilla nueva sin errores. (Task 4 unit)

---

### Task 1: Uruguay por defecto y `{menu}` en el mensaje

**Files:**
- Modify: `js/core/store.js`, `js/core/whatsapp.js`, `js/ui/app.js`, `js/ui/settings-view.js`
- Test: `tests/unit/store.test.js`, `tests/unit/whatsapp.test.js`, `tests/e2e/settings.e2e.mjs`

**Interfaces:**
- Produces:
  - `MR.DEFAULT_SETTINGS`: `{ id:'main', agency:'Menús Digitales UY', countryCode:'598', currency:'$', googleKey:'', useGoogle:false, pitch: PITCH_UY, github:{ token:'', repo:'' } }`
  - `MR.migrateSettings(s: object) -> object`: un valor igual al viejo por defecto pasa al nuevo. Los viejos son `agency 'Mi agencia'`, `countryCode '58'` y el `pitch` viejo exacto. Lo demás se conserva y faltantes como `github` se completan.
  - `MR.pitchText(b, settings, opts?: { menuUrl?: string }) -> string`
  - `MR.stripSecrets(backup) -> backup`: devuelve una copia del respaldo con `github.token` vacío en cada fila de `settings`.
- `PITCH_UY` (copia exacta, líneas separadas por `\n`):
  ```
  Hola, ¿qué tal? Soy de {agencia}.
  Te preparé una muestra de carta digital para {negocio}: {menu}
  Es una carta que tus clientes abren con un QR en la mesa, sin descargar nada, en español, portugués e inglés, y desde ahí te piden por WhatsApp.
  ¿Querés que la armemos con tus precios y tus fotos?
  ```

- [ ] **Step 1: Tests que fallan**
  - store: `migrateSettings({agency:'Mi agencia', countryCode:'58', pitch:<viejo>})` → agency `'Menús Digitales UY'`, countryCode `'598'` y pitch `PITCH_UY`.
  - store: `migrateSettings({agency:'Pepe', countryCode:'54', pitch:'Hola {negocio}'})` conserva los tres valores y agrega `github:{token:'',repo:''}`.
  - store: `stripSecrets({settings:[{id:'main',github:{token:'ghp_x',repo:'a/b'}}]}).settings[0].github` → `{token:'',repo:'a/b'}`, y el objeto original no cambia.
  - store: los ajustes por defecto (test existente) se actualizan a los valores nuevos.
  - whatsapp: con `{menuUrl:'https://x.github.io/menus/luna/'}`, el texto contiene `luna/` en la segunda línea.
  - whatsapp: sin `menuUrl`, el texto no contiene `{menu}` ni la línea "Te preparé" y tiene 3 líneas.
  - whatsapp: los tests existentes de pitch siguen pasando.
- [ ] **Step 2:** `npm test` → FAIL (migrateSettings is not a function, etc.)
- [ ] **Step 3: Implementar**
  - `pitchText` quita la línea que contiene `{menu}` cuando no hay `menuUrl`, después de reemplazar lo demás.
  - En `app.js`, los ajustes se cargan con `migrateSettings` y se guardan si cambió algo.
  - En `settings-view.js`, la descarga del respaldo usa `stripSecrets`.
  - Al restaurar, si los ajustes que llegan no traen token y había uno, se conserva el actual.
- [ ] **Step 4: Test e2e en `settings.e2e.mjs`**
  - El respaldo descargado no contiene `ghp_`. Antes de descargar, guardar un token con `page.evaluate` vía `MR.app.saveSettings`.
  - La vista previa del mensaje muestra "Querés".
- [ ] **Step 5:** `npm test && npm run e2e` → PASS
- [ ] **Step 6: Commit** `feat: Uruguay por defecto y enlace de muestra en el mensaje`

### Task 2: Cadenas ocultas y pines agrupados

**Files:**
- Create: `vendor/leaflet.markercluster/leaflet.markercluster.js`, `vendor/leaflet.markercluster/MarkerCluster.css` (de `leaflet.markercluster@1.5.3` en npm, archivos `dist/leaflet.markercluster.js` y `dist/MarkerCluster.css`; agregar a devDependencies)
- Modify: `js/core/overpass.js`, `js/ui/prospect-view.js`, `index.html`, `css/app.css`, `tests/fixtures/overpass-campos.json`
- Test: `tests/unit/overpass.test.js`, `tests/e2e/prospect.e2e.mjs`

**Interfaces:**
- Produces:
  - Cada Business lleva `chain: boolean`, que es `true` si tiene `brand` o `brand:wikidata`.
  - La interfaz tiene la casilla `#hide-chains`, activada por defecto y recordada en `localStorage['mr.hideChains']` (`'0'` = mostrar).
  - El resumen `#result-sum` agrega `· N cadenas ocultas` cuando `N > 0`.

- [ ] **Step 1: Tests que fallan**
  - unit: `parseResponse` de un elemento con `brand:'Burger King'` da `chain:true`; con `brand:wikidata` también; uno sin marca da `false`.
  - fixture: agregar a `overpass-campos.json` el elemento `node/9001`, "McDonald's", con `amenity:fast_food`, `brand:"McDonald's"` y coordenadas dentro del área.
  - e2e:
    - Después de Mapear, la lista no contiene "McDonald's" y `#result-sum` contiene "1 cadena oculta" (singular).
    - Al desmarcar `#hide-chains` aparece "McDonald's" y la lista crece en 1.
    - Al recargar, la casilla sigue como quedó.
  - e2e: con el mapa alejado (`map.setZoom(10)` vía `page.evaluate` sobre el mapa expuesto como `MR.views.prospeccion._map`), existe al menos un `.mr-cluster`. Al hacer clic en un resultado de la lista se abre su ficha y su pin queda visible con la clase `sel`.
- [ ] **Step 2:** correr → FAIL
- [ ] **Step 3: Implementar**
  - Filtrar antes de ordenar y numerar.
  - `pins` pasa a ser `L.markerClusterGroup({ showCoverageOnHover:false, maxClusterRadius:40, spiderfyOnMaxZoom:true, iconCreateFunction })`, con un divIcon `className:'mr-cluster'`, `html:'<i>'+n+'</i>'` e `iconSize:[38,38]`.
  - `select(id)` usa `pins.zoomToShowLayer(marker, …)`.
  - Las clases `sel` y `saved` se vuelven a poner en el evento `add` del marcador.
  - Estilo `.mr-cluster`: círculo rojo `#ff2d3d` con brillo, número blanco en Sofia Sans Condensed.
  - Exponer `_map` en la vista, solo para las pruebas.
- [ ] **Step 4:** `npm test && npm run e2e` → PASS
- [ ] **Step 5: Commit** `feat: ocultar cadenas y agrupar pines cercanos`

### Task 3: Horarios (`schedule.js`)

**Files:**
- Create: `js/core/schedule.js` (en `index.html`, antes de `export.js`)
- Test: `tests/unit/schedule.test.js`

**Interfaces:**
- Produces (en `MR` y `module.exports`):
  - `parseDay(text: string) -> Array<[number, number]> | null`
    - Devuelve franjas en minutos desde las 00:00, con `fin > inicio`. Si el fin es menor o igual al inicio, pasa la medianoche y se suman 1440.
    - `''` o espacios → `[]` (cerrado); texto que no se entiende → `null`.
    - Separadores de franjas: `,` `;` `y`. Separadores de hora: `-` `–` `a`. Hora: `H`, `HH`, `H:MM`, `HH.MM`, con `h` opcional.
  - `statusAt(days: Array<Array<[n,n]>|null> /*7, 0=domingo*/, now: { day: number, min: number }) -> { open: true, until: number } | { open: false, opensAt: number, tomorrow: boolean } | null`
    - Tiene en cuenta las franjas del día anterior que pasan la medianoche.
    - Devuelve `null` si el día de hoy es `null`, o si no hay ninguna apertura en los próximos 7 días.
  - `localNow(timeZone: string, date?: Date) -> { day: number, min: number }`: usa `Intl.DateTimeFormat` con `hourCycle:'h23'`.
  - `statusAt` y `localNow` no usan nada de fuera de su cuerpo: la carta los embebe con `.toString()`.
  - `groupDays(days) -> Array<{ days: number[], ranges: Array<[n,n]> }>`
    - Agrupa días seguidos con las mismas franjas, empezando el lunes.
    - Si el domingo es igual al lunes, va al comienzo de ese grupo; así sale "Domingo a jueves".
    - Los días cerrados (`[]`) forman su propio grupo y los `null` se omiten.
  - `formatRanges(ranges) -> string`: `[[720,900],[1140,1410]]` → `'12–15 · 19–23:30 h'`; `[[1200,1560]]` → `'20–02 h'`.

- [ ] **Step 1: Tests que fallan**
  - `parseDay('12-15, 19-23:30')` → `[[720,900],[1140,1410]]`
  - `parseDay('12:00 a 15:00 y 19.30 a 23 h')` → `[[720,900],[1170,1380]]`
  - `parseDay('20-02')` → `[[1200,1560]]`
  - `parseDay('')` → `[]`
  - `parseDay('mediodía')` → `null`
  - `parseDay('12 a')` → `null`
  - `statusAt` con el horario de Atrevida (domingo a jueves `12-15, 19-23`; viernes y sábado `12-15, 19-23:30`):
    - viernes 23:10 → `{open:true, until:1410}`
    - jueves 23:10 → `{open:false, opensAt:720, tomorrow:true}`
    - lunes 16:00 → `{open:false, opensAt:1140, tomorrow:false}`
  - Un bar `20-02` el sábado: domingo 01:00 → `{open:true, until:120}` (minutos del día de hoy).
  - `statusAt` con el día de hoy `null` → `null`; todos `[]` → `null`.
  - `localNow('America/Montevideo', new Date('2026-12-25T02:30:00Z'))` → `{day:4, min:1410}` (jueves 23:30).
  - `groupDays` del horario de Atrevida → dos grupos: `days:[0,1,2,3,4]` y `days:[5,6]`.
  - `formatRanges` con los dos ejemplos de arriba.
- [ ] **Step 2:** `node --test tests/unit/schedule.test.js` → FAIL
- [ ] **Step 3:** Implementar `js/core/schedule.js` con el patrón dual.
- [ ] **Step 4:** → PASS
- [ ] **Step 5: Commit** `feat: horarios con estado abierto o cerrado`

### Task 4: Modelo de menú y carta premium

**Files:**
- Modify: `js/core/menu.js`, `js/core/export.js` (usa `schedule.js`)
- Test: `tests/unit/menu.test.js`, `tests/unit/export.test.js` (nuevo; mover allí los tests de `renderMenuHtml` que siguen valiendo)

**Interfaces:**
- Consumes: `parseDay`, `statusAt`, `groupDays`, `formatRanges` (Task 3); `normalizePhone` (whatsapp).
- Produces:
  - `MR.TAGS = ['casa','veg','picante','nuevo','sintacc']`
  - `MR.LANGS = ['es','pt','en']`
  - `MR.FONTS = { condensada:'Barlow Condensed', clasica:'Playfair Display', redonda:'Nunito' }`
  - `newMenu(partial)` suma estos valores por defecto:
    - `theme:'oscuro'`, `accent:'#e9b63b'`, `font:'condensada'`, `cover:''`, `instagram:''`;
    - `locations:[]`, `schedule:['','','','','','','']`, `timezone:'America/Montevideo'`;
    - `langs:[]`, `i18n:{}`, `slug:''`, `publishedAt:0`.
    - Se conserva `colors` para compatibilidad.
  - `newItem` suma `tags:[]` e `i18n:{}`; `newCategory` suma `i18n:{}`.
  - `newLocation(partial) -> { id, name:'', address:'', photo:'' }`
  - `normalizeMenu(m) -> m`: completa lo que falta sin pisar nada. Si falta `theme`, sale `'claro'` y `accent = colors.primary`. Si no hay `locations` y hay `address`, se arma `[{name:'', address}]`.
  - `trField(entity, field, lang) -> string`: si `lang` no es `es` y existe `entity.i18n[lang][field]` con texto, lo usa; si no, `entity[field]`.
  - `translateMissing(menu, langs: string[], translate: (text, lang) => Promise<string>) -> Promise<number>`
    - Llena solo los campos vacíos: `tagline` del menú, `name` de las categorías, `name` y `desc` de los platos.
    - Devuelve cuántos llenó y no toca lo que ya está escrito.
  - `sampleMenuFor(b, settings)` además:
    - `timezone` sale de `settings.timezone` o, si no, de `'America/Montevideo'`;
    - `locations` se arma con `[newLocation({address:b.address})]` si hay dirección;
    - `instagram` sale de `b.social` si contiene "instagram".
  - `renderMenuHtml(menu, { agency, countryCode, lang='es', assetFor }) -> string`
    - Antes de usar el menú lo pasa por `normalizeMenu`.
    - `assetFor(dataUrl) -> string|undefined` devuelve una ruta relativa que reemplaza a la imagen.

- [ ] **Step 1: Tests que fallan** (en `export.test.js`, salvo que se diga otra cosa)
  - Estructura: el HTML empieza con `<!DOCTYPE html>`. Para `lang:'pt'` lleva `lang="pt-BR"` y `lang="es"` por defecto. Contiene `data-theme="oscuro"` o `"claro"` según el menú, y `--accent:#…` con el acento.
  - Escape: un plato `<img src=x onerror=1>` aparece escapado, y el JSON embebido no contiene `</script` (se escribe `\u003c`).
  - Idiomas:
    - Un plato con `i18n.pt.name` y sin `i18n.pt.desc`, renderizado con `lang:'pt'`, muestra el nombre en portugués y la descripción en español.
    - Las categorías y la frase hacen lo mismo.
    - Con `langs:[]` no aparece el selector `.langs`; con `['pt','en']` aparecen los botones ES, PT y EN.
  - Etiquetas: `tags:['veg']` muestra "Vegetariano" en `es`, "Vegetariano" en `pt` y "Vegetarian" en `en`. Una etiqueta desconocida se ignora.
  - Horario:
    - Con el horario de Atrevida, la tabla muestra "Domingo a jueves" y "12–15 · 19–23 h".
    - Con un `schedule` vacío y `hours:'Lun a Dom 11-22'`, se muestra ese texto y no hay `#status`.
    - Con horario, el elemento de estado `#status` existe con `hidden`: lo llena el script.
  - Locales: un local con `address:'Calle 8 y 9, Punta del Este'` lleva un enlace `https://www.google.com/maps/search/?api=1&query=` + la consulta codificada con el nombre del negocio y la dirección.
  - Botones:
    - `whatsapp:'094 823 963'` con `countryCode:'598'` da `https://wa.me/59894823963`.
    - Con `instagram:'atrevida.pizzeria'` el enlace es `https://www.instagram.com/atrevida.pizzeria/`, y con un enlace completo se usa tal cual si es https.
    - Sin teléfono no hay botón de WhatsApp ni `.fab`.
  - Muestra:
    - Con `isSample` sale la banda "Propuesta de carta digital para Atrevida · Menús Digitales UY" y `<meta name="robots" content="noindex">`.
    - Sin `isSample` no sale ninguna de las dos, y el pie dice "Carta digital por Menús Digitales UY".
  - Imágenes:
    - Con `assetFor` que devuelve `'img/abc.jpg'`, el HTML contiene `src="img/abc.jpg"` y no `data:image`.
    - Una foto `javascript:` nunca entra.
  - Menús viejos: un menú con forma vieja (sin `theme`, con `colors.primary:'#7c4a2d'`, `hours` en texto y `address`) renderiza con `data-theme="claro"`, `--accent:#7c4a2d`, el texto de horario y un local con esa dirección.
  - menu.test:
    - `normalizeMenu` no pisa valores existentes.
    - `trField` usa el español cuando la traducción está vacía.
    - `translateMissing` con `translate = async (t,l) => l+':'+t` llena solo lo vacío y devuelve la cuenta correcta.
  - Los tests de precios y escape existentes, adaptados, siguen pasando.
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3: Implementar la plantilla**
  - Llevar a `export.js` el diseño de `muestras/atrevida/index.html` (CSS, estructura y script), con estas diferencias:
    - El HTML sale ya escrito en `lang`. Cada texto traducible lleva `data-t="<clave>"`.
    - Se embebe `<script type="application/json" id="mr-data">` con `{ lang, langs, t:{clave:{es,pt,en}}, ui, sched, tz, wa }`. `ui` son los textos fijos por idioma; `sched` son los días ya interpretados y `wa`, el enlace base de WhatsApp.
    - El script cambia de idioma reemplazando los `textContent` de `[data-t]` y recuerda el elegido en `localStorage['mr.lang']`.
    - Al abrir la carta se usa ese idioma recordado; si no hay, el del navegador si está habilitado; si no, `es`.
    - El script calcula el estado con `localNow(tz)` y `statusAt`, que se embeben en el script con `localNow.toString()` y `statusAt.toString()`. También marca la pestaña activa y muestra el `.fab` al pasar los botones de arriba.
  - Portada: con `cover`, la portada es la foto con degradé. Sin `cover`, es una cabecera compacta con fondo de acento.
  - Fuente de títulos según `FONTS[menu.font]`, en mayúsculas solo con `condensada`. Fuente de texto: DM Sans.
  - `--on-accent` sale de la luminancia del acento: `#1a1508` si el acento es claro, `#fff` si es oscuro.
  - Textos fijos (`ui`), por idioma:
    - Botón de WhatsApp: "Pedir por WhatsApp", "Pedir pelo WhatsApp", "Order on WhatsApp".
    - "Cómo llegar", "Como chegar", "Directions".
    - Título de locales: "Visitanos", "Visite-nos", "Visit us".
    - Título de horarios: "Horarios", "Horários", "Opening hours".
    - Estado abierto: "Abierto ahora · hasta las ", "Aberto agora · até ", "Open now · until ".
    - Estado cerrado: "Cerrado · abre a las ", "Fechado · abre às ", "Closed · opens at ".
    - Mañana: "mañana ", "amanhã ", "tomorrow ".
    - Botón flotante: "Pedir", "Pedir", "Order".
    - Pie: "Carta digital por", "Cardápio digital por", "Digital menu by".
    - Mensaje de WhatsApp: "¡Hola {negocio}! Vi la carta y quiero pedir: ", "Olá {negocio}! Vi o cardápio e quero pedir: ", "Hi {negocio}! I saw the menu and I'd like to order: ".
  - Etiquetas, por idioma (`es` / `pt` / `en`):
    - `casa`: De la casa / Da casa / House special
    - `veg`: Vegetariano / Vegetariano / Vegetarian
    - `picante`: Picante / Picante / Spicy
    - `nuevo`: Nuevo / Novo / New
    - `sintacc`: Sin TACC / Sem glúten / Gluten-free
  - Días por idioma (domingo primero):
    - es: Domingo, Lunes, Martes, Miércoles, Jueves, Viernes, Sábado; uniones "a" e "y".
    - pt: Domingo, Segunda, Terça, Quarta, Quinta, Sexta, Sábado; uniones "a" e "e".
    - en: Sunday … Saturday; uniones "to" y "&".
    - Dos días seguidos se unen con "y/e/&" y tres o más con "a/to". Fuera del primero, los días van en minúscula en es y pt.
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5: Commit** `feat: carta premium con temas, idiomas, horario y locales`

### Task 5: Editor de la carta

**Files:**
- Modify: `js/ui/menus-view.js`, `js/core/image.js` (sin cambio de firma), `css/app.css`
- Test: `tests/e2e/menus.e2e.mjs`

**Interfaces:**
- Consumes: Task 4 completo, y `parseDay` para validar.
- Produces, para Task 6 y las pruebas:
  - Apariencia:
    - `[data-theme-opt="oscuro|claro"]`;
    - `#m-accent` (color) y `[data-accent="#hex"]` (6 presets: `#e9b63b`, `#ff2d3d`, `#4d6534`, `#0f766e`, `#db2777`, `#7c4a2d`);
    - `[data-font-opt="condensada|clasica|redonda"]`;
    - `#m-cover` (archivo, máximo 1400 px) y `#m-logo` (500 px).
  - Negocio:
    - `#m-instagram`;
    - `#loc-add`, `.loc` con `.l-name`, `.l-address`, `.l-photo` (500 px) y `.l-del`;
    - `.sched-day[data-d="0..6"]` (inputs) con `.sched-msg`, que muestra "No entiendo este horario" cuando `parseDay` da `null`;
    - `#sched-copy` (copia el lunes a todos).
  - Idiomas:
    - `#lang-pt`, `#lang-en` (casillas);
    - `#m-translate` ("Traducir lo que falta"), visible solo si `'Translator' in self`, con el mensaje `#translate-msg`;
    - en cada categoría y plato, cuando hay idiomas activos, un `<details class="tr">` con `.t-name[data-l]` y `.t-desc[data-l]`;
    - para la frase, `.t-tagline[data-l]`.
  - Etiquetas: en cada plato, `.i-tag[data-tag]` (botones que alternan, con `aria-pressed`).
  - Vista previa: `[data-prev-lang="es|pt|en"]` vuelve a renderizar la vista previa en ese idioma.
  - Fotos de plato comprimidas a 600 px.
  - Quitar `PALETTES` y los tres selectores de color viejos.

- [ ] **Step 1: Tests e2e que fallan** (en `menus.e2e.mjs`, sumados al flujo existente)
  - Elegir tema claro deja `data-theme="claro"` en la vista previa, y elegir un preset de acento lo cambia en `--accent`.
  - Subir una portada de 2000×1333 la deja en 1400×933 JPEG, y la vista previa tiene `.hero img.cover`.
  - Horario:
    - Escribir `12-15, 19-23` en el lunes y tocar `#sched-copy` llena los 7 días.
    - Escribir `mediodía` en el martes muestra "No entiendo este horario".
  - Idiomas:
    - Activar `#lang-pt`, escribir en `.t-name[data-l=pt]` "Sorvete" y tocar `[data-prev-lang=pt]` hace que la vista previa muestre "Sorvete".
    - Un plato sin traducción sigue mostrando su nombre en español.
  - Traducción automática, con `page.addInitScript` que define un `Translator` falso (`availability → 'available'`, `create → {translate: t => '['+t+']'}`):
    - aparece `#m-translate`;
    - al tocarlo, los campos vacíos se llenan con `[…]`;
    - el mensaje dice cuántos llenó.
  - Sin `Translator`, `#m-translate` no aparece y hay un aviso con "Chrome".
  - Una etiqueta `veg` en un plato hace que la vista previa muestre "Vegetariano".
  - Un local con dirección hace que la vista previa muestre "Cómo llegar" con el enlace de Google Maps.
  - Al recargar la página y abrir el menú, todo lo anterior sigue guardado.
  - Sin errores de JavaScript.
- [ ] **Step 2:** `npm run e2e` → FAIL
- [ ] **Step 3: Implementar**
  - Campos y eventos con el mismo patrón de `onInput`, `onChange` y `onClick`, y guardado con `save()`.
  - El editor siempre trabaja sobre `normalizeMenu(m)`.
  - `#m-translate`:
    - Hace `Translator.availability` y `Translator.create({sourceLanguage:'es', targetLanguage:l})` para cada idioma activo, y después `translateMissing`.
    - Si sale `'unavailable'`, el mensaje es "Tu navegador no puede traducir a ese idioma; escribe la traducción a mano".
    - Al terminar, vuelve a dibujar las categorías y guarda.
- [ ] **Step 4:** `npm test && npm run e2e` → PASS
- [ ] **Step 5: Commit** `feat: editor con tema, portada, locales, horario, idiomas y etiquetas`

### Task 6: Publicar en GitHub y enlace en el WhatsApp

**Files:**
- Create: `js/core/publish.js` (en `index.html`, después de `export.js`)
- Modify: `js/ui/menus-view.js`, `js/ui/settings-view.js`, `js/ui/app.js`, `js/ui/leads-view.js`, `js/ui/prospect-view.js`, `index.html`
- Test: `tests/unit/publish.test.js`, `tests/e2e/menus.e2e.mjs`, `tests/e2e/settings.e2e.mjs`, `tests/e2e/leads.e2e.mjs`

**Interfaces:**
- Consumes: `renderMenuHtml(menu, {agency, countryCode, assetFor})` (Task 4); `slugify`.
- Produces:
  - `pagesUrl(repo: 'owner/name', slug: string) -> string`
    - Normal: `https://<owner en minúsculas>.github.io/<name>/<slug>/`.
    - Si `name` es `<owner>.github.io`: `https://<owner>.github.io/<slug>/`.
  - `uniqueSlug(name: string, taken: Set<string>) -> string`: da `slugify(name)`, o `-2`, `-3`… si ya está tomado. Un nombre vacío da `'menu'`.
  - `extractAssets(menu) -> { assetFor(dataUrl): string|undefined, files: Array<{ path:'img/<hash>.<ext>', base64: string }> }`
    - El hash es FNV-1a de 32 bits del data URL, en 8 hex, y no se repiten archivos.
    - La extensión sale del tipo (jpeg → `jpg`).
  - `checkAccess({ token, repo, fetchImpl }) -> Promise<{ fullName, defaultBranch }>`
  - `publishMenu(menu, { token, repo, agency, countryCode, fetchImpl, takenSlugs: Set<string> }) -> Promise<{ url, slug, commitSha }>`
    - El `slug` es `menu.slug`, o `uniqueSlug(menu.name, takenSlugs)` si no tiene.
  - `MR.PUBLISH_ERRORS`, textos exactos en "tú":
    - `401`: "La clave de GitHub no es válida o venció. Crea una nueva en Ajustes."
    - `403`: "La clave no tiene permiso para escribir en ese repositorio. Revisa que tenga Contents: Read and write."
    - `404`: "No encontramos el repositorio «{repo}» o la clave no tiene acceso a él."
    - `409`: "El repositorio está vacío. Créalo con la casilla «Add a README» marcada."
    - `422`: "El repositorio cambió mientras publicabas. Prueba de nuevo."
    - `net`: "No hay conexión con GitHub. Revisa internet y prueba de nuevo."
    - `config`: "Configura GitHub en Ajustes para publicar."
  - `app.menuLinks: Map<prospectId, publicUrl>` y `app.refreshMenuLinks() -> Promise<void>`. Se llama al iniciar y después de guardar, publicar o borrar un menú.
- Llamadas a GitHub (base `https://api.github.com`; encabezados `Authorization: Bearer <token>`, `Accept: application/vnd.github+json` y `X-GitHub-Api-Version: 2022-11-28`; el token se recorta con `trim()`), en este orden:
  1. `GET /repos/{repo}` → `default_branch`
  2. `GET /repos/{repo}/git/ref/heads/{branch}` → `object.sha`
  3. `GET /repos/{repo}/git/commits/{sha}` → `tree.sha`
  4. `GET /repos/{repo}/git/trees/{tree}?recursive=1`
  5. `POST /repos/{repo}/git/blobs` `{content, encoding:'base64'}`, uno por archivo: `index.html` (UTF-8 en base64) y cada imagen.
  6. `POST /repos/{repo}/git/trees` `{base_tree, tree}`, con `{path:'<slug>/…', mode:'100644', type:'blob', sha}`. Suma:
     - el borrado (`sha:null`) de cada archivo que exista bajo `<slug>/` y ya no esté;
     - `.nojekyll` en la raíz, si falta.
  7. `POST /repos/{repo}/git/commits` `{message:'Publicar <nombre>', tree, parents:[sha]}`
  8. `PATCH /repos/{repo}/git/refs/heads/{branch}` `{sha}`

- [ ] **Step 1: Tests unitarios que fallan** (`publish.test.js`, con un GitHub falso en memoria que registra las llamadas)
  - URLs y slugs:
    - `pagesUrl('AntoScarazini/menus','atrevida')` → `'https://antoscarazini.github.io/menus/atrevida/'`
    - `pagesUrl('ana/ana.github.io','x')` → `'https://ana.github.io/x/'`
    - `uniqueSlug('Atrevida', new Set(['atrevida']))` → `'atrevida-2'`
    - `uniqueSlug('', new Set())` → `'menu'`
  - `extractAssets`: un menú con la misma foto en dos platos da 1 archivo, y `assetFor` devuelve la misma ruta.
  - `publishMenu` en un repo con un commit:
    - la secuencia de llamadas es la de arriba;
    - el árbol tiene `atrevida/index.html`, `atrevida/img/<hash>.jpg` y `.nojekyll`;
    - el `index.html` subido, decodificado, contiene `src="img/` y no `data:image`;
    - devuelve la URL de `pagesUrl`.
  - Republicar con una foto distinta manda `sha:null` para la imagen vieja de `atrevida/img/` y no toca `otra/index.html`.
  - Si `POST /git/blobs` responde 500, la promesa falla y nunca se llama `PATCH …/refs`.
  - Errores: 401, 404 y 409 (en `git/ref`) devuelven los textos exactos de `PUBLISH_ERRORS`; un `fetch` que lanza `TypeError` da `net`.
  - Un menú con `slug` ya puesto lo usa aunque haya cambiado de nombre.
  - El HTML publicado nunca contiene el token.
- [ ] **Step 2:** `node --test tests/unit/publish.test.js` → FAIL
- [ ] **Step 3: Implementar `publish.js`** (base64 UTF-8 con `TextEncoder` + `btoa`, o `Buffer` en Node)
- [ ] **Step 4: UI**
  - Ajustes, caja "Publicar en GitHub":
    - Pasos con enlaces:
      1. Crear el repositorio `menus`, público, con README: `https://github.com/new`.
      2. Activar Pages, con branch `main` y carpeta `/ (root)`.
      3. Crear la clave fine-grained solo para ese repositorio, con Contents: Read and write: `https://github.com/settings/personal-access-tokens/new`.
    - Campos `#s-gh-repo` (placeholder `tu-usuario/menus`) y `#s-gh-token` (`type=password`).
    - Botón `#s-gh-test` y mensaje `#s-gh-msg`: "Conectado a <fullName>" o el error.
  - Editor, caja Publicar:
    - `#m-publish` dice "Publicar" o, si ya tiene `publishedAt`, "Publicar cambios".
    - Mientras corre queda deshabilitado con "Publicando…".
    - Al terminar guarda `slug`, `publicUrl` y `publishedAt`, muestra el QR, el enlace `#m-public-link` y el toast "Publicado. Puede tardar un minuto en verse.".
    - Sin configuración, `#m-publish` lleva a Ajustes con el mensaje `config`.
    - La descarga del .html y el campo manual `#m-url` pasan a un `<details>` "Otras formas de publicar".
    - `takenSlugs` son los `slug` de los otros menús.
  - Mensaje: la ficha del mapa y Prospectos arman el WhatsApp con `pitchText(b, settings, {menuUrl: app.menuLinks.get(b.id)})`.
- [ ] **Step 5: Tests e2e**
  - menus, con `page.route(/api\.github\.com/)` contra el GitHub falso de `tests/e2e/github-fake.mjs`, que reusa la lógica del falso unitario:
    - con ajustes guardados, Publicar muestra `https://prueba.github.io/menus/heladeria-prueba/` en `#m-public-link` y el QR;
    - otra vez Publicar ("Publicar cambios") usa el mismo slug;
    - con el falso devolviendo 401, sale el texto de 401 y el botón vuelve a estar activo.
  - settings: "Probar conexión" con 200 muestra "Conectado a prueba/menus".
  - leads: un prospecto con su menú de muestra publicado → el enlace de WhatsApp de su tarjeta contiene la URL codificada del menú.
- [ ] **Step 6:** `npm test && npm run e2e` → PASS
- [ ] **Step 7: Commit** `feat: publicar en GitHub con un toque y enlace de muestra en el WhatsApp`

### Task 7: Documentación y cierre

**Files:**
- Modify: `README.md` (secciones "Publicar el menú de un cliente" y "Primer uso en Uruguay"), `docs/decisiones.md`

- [ ] **Step 1:** README:
  - Pasos para crear el repositorio `menus` y la clave, en "tú" y sin jerga.
  - Explicar que el QR no cambia al republicar.
  - Explicar cómo traducir (Chrome de computadora).
- [ ] **Step 2:** `npm test && npm run e2e` → todo PASS.
- [ ] **Step 3:** Revisión final de toda la rama y corrección de lo importante.
- [ ] **Step 4:** Commit y push a `origin main`.
- [ ] **Step 5:** Verificar que Pages compiló bien: `gh run list -R AntoScarazini/menuradar -L 1` → success.
