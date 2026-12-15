# MenuRadar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web app (static) para prospectar negocios de comida en un mapa oscuro con pines rojos, darles seguimiento y crearles un menú digital exportable con QR.

**Architecture:** Página estática sin build. Lógica pura en `js/core/*.js` con patrón dual (global `window.MR.*` en el navegador, `module.exports` en Node) para que funcione incluso abriendo el archivo directamente (file://) y se pruebe con `node --test`. Vistas en `js/ui/*.js`. Datos en IndexedDB.

**Tech Stack:** HTML/CSS/JS vanilla, Leaflet 1.9.4 (vendorizado), qrcode-generator 1.4.4 (vendorizado), OpenStreetMap (Overpass + Nominatim), CARTO dark tiles, Google Maps JS Places opcional. Pruebas: `node --test`, `fake-indexeddb`, Playwright (preinstalado).

**Spec:** `docs/diseno.md`

## Global Constraints

- Toda la interfaz en español. Marca: "MenuRadar". Nunca "Code Hunter" ni "Code Makers".
- Paleta: fondo `#0b0b0d`, panel `#141417`, rojo `#ff2d3d` (pines con brillo), texto `#f4f4f5`.
- Sin servidor ni cuentas. Sin CDN en tiempo de ejecución (Leaflet y QR van en `vendor/`).
- Overpass endpoints en orden: `https://overpass-api.de/api/interpreter`, `https://overpass.private.coffee/api/interpreter`, `https://maps.mail.ru/osm/tools/overpass/api/interpreter`.
- Tiles: `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`, atribución OSM + CARTO.
- Máximo 400 resultados por búsqueda.
- Textos de usuario o de OSM siempre escapados antes de entrar en HTML (UI y menú exportado).

## Review Focus

1. Overpass ocupado/caído (429, 504, corte de red) → probar el siguiente endpoint; si todos fallan, mensaje claro en español y el botón vuelve a estar activo. (Task 1 unit + Task 5 e2e)
2. Lugar no encontrado o 0 negocios → mensaje "No encontramos…" en vez de mapa vacío sin explicación. (Task 5 e2e)
3. Nombres, notas o platos con `< > & " '` → se ven literalmente, nunca como HTML. (Task 4 unit + Task 6 e2e)
4. Teléfonos locales sin código de país (`0414-123 4567`, `(11) 98765-4321`) → enlace wa.me con código del país configurado. (Task 2 unit)
5. Datos guardados solo en el navegador → respaldo/restauración en JSON; fotos grandes comprimidas a ≤1000 px JPEG. (Task 7 e2e, Task 8 e2e)

---

### Task 1: Proyecto, categorías y consulta Overpass

**Files:**
- Create: `package.json`, `.gitignore`, `vendor/leaflet/*`, `vendor/qrcode.js`, `js/core/categories.js`, `js/core/overpass.js`
- Test: `tests/unit/overpass.test.js`

**Interfaces:**
- Produces: `CATEGORIES: Array<{id, label, osm: Array<[key, value]>, google: string, template: string[]}>` con ids `restaurante, comida_rapida, cafeteria, heladeria, panaderia, bar`.
- Produces: `buildQuery(catIds: string[], area: {kind:'area', osmId:number} | {kind:'bbox', s,w,n,e} | {kind:'around', lat, lon, radius}) -> string`
- Produces: `parseResponse(json) -> Business[]`, `Business = {id:'osm:node/1', source:'osm', name, cat, lat, lon, address, phone, website, hasWebsite, hours, cuisine, rating:null, reviews:null}`; descarta elementos sin `name`; usa `center` para ways/relations.
- Produces: `fetchBusinesses(catIds, area, {fetchImpl, endpoints}) -> Promise<{items: Business[], truncated: boolean}>` — prueba endpoints en orden; lanza `Error` con mensaje en español si todos fallan.

- [ ] Step 1: `git init`, `package.json` con `"test": "node --test tests/unit/"`, devDeps `leaflet@1.9.4 qrcode-generator@1.4.4 fake-indexeddb`; copiar dist a `vendor/`.
- [ ] Step 2: Tests: `buildQuery(['heladeria'],{kind:'area',osmId:298038})` contiene `area(id:3600298038)->.a`, `["amenity"="ice_cream"](area.a)`, `["shop"="ice_cream"](area.a)`, `out center tags 400`; bbox → `(s,w,n,e)`; around → `(around:1000,lat,lon)`. `parseResponse` sobre un fixture con node + way(center) + elemento sin nombre → 2 negocios, dirección armada de `addr:street addr:housenumber, addr:city`, `hasWebsite` true con `website` o `contact:website`, phone de `phone`/`contact:phone`/`contact:whatsapp`. `fetchBusinesses` con fetchImpl que da 429 y luego 200 → usa el segundo; todos fallan → rechaza con mensaje que incluye "servidor de mapas".
- [ ] Step 3: Correr `npm test` → FAIL. Implementar. → PASS. Commit.

### Task 2: Puntaje de potencial y WhatsApp

**Files:** Create `js/core/score.js`, `js/core/whatsapp.js`; Test `tests/unit/score.test.js`, `tests/unit/whatsapp.test.js`

**Interfaces:**
- Produces: `scoreBusiness(b: Business) -> {score: 0..100, level:'alto'|'medio'|'bajo', reasons: string[]}`. Base 40; sin web +30 ("Sin web propia"); con teléfono +15 ("Contacto disponible"); con horario +5; con cocina/tipo +5; rating ≥4.2 +5; reseñas ≥50 +5; tope 100. alto ≥75, medio ≥55.
- Produces: `normalizePhone(raw: string, countryCode: string) -> string|null` (solo dígitos, con código de país; quita 0 inicial troncal; respeta `+`), `waLink(phone, text) -> 'https://wa.me/<digits>?text=<enc>'`, `pitchText(business, settings) -> string` reemplazando `{negocio}`, `{agencia}`, `{ciudad}` en `settings.pitch`.

- [ ] Step 1: Tests: sin web + teléfono + horario → 90, level 'alto', reasons incluye "Sin web propia"; con web y sin teléfono → 40 'bajo'. `normalizePhone('0414-123 4567','58')==='584141234567'`; `normalizePhone('(11) 98765-4321','55')==='5511987654321'`; `normalizePhone('+52 55 1234 5678','58')==='525512345678'`; `normalizePhone('12','58')===null`.
- [ ] Step 2: FAIL → implementar → PASS → commit.

### Task 3: Almacenamiento

**Files:** Create `js/core/store.js`; Test `tests/unit/store.test.js`

**Interfaces:**
- Produces: `openStore(name='menuradar') -> Promise<Store>`; `Store.get(table,id)`, `put(table,obj)` (requiere `obj.id`), `del(table,id)`, `all(table) -> Promise<obj[]>`, `exportAll() -> Promise<{version:1, prospects, menus, settings}>`, `importAll(data) -> Promise<void>` (reemplaza). Tablas: `prospects`, `menus`, `settings`.
- Produces: `DEFAULT_SETTINGS = {id:'main', agency:'Mi agencia', countryCode:'58', currency:'$', googleKey:'', pitch:'Hola, {negocio}! …'}`.

- [ ] Step 1: Tests con `fake-indexeddb/auto`: put/get/all/del; exportAll→importAll en otra base da los mismos datos; importAll rechaza `{version:2}` con mensaje en español.
- [ ] Step 2: FAIL → implementar → PASS → commit.

### Task 4: Modelo de menú y exportación

**Files:** Create `js/core/menu.js`, `js/core/export.js`; Test `tests/unit/menu.test.js`

**Interfaces:**
- Produces: `newMenu(partial) -> Menu`, `Menu = {id, name, tagline, logo, colors:{primary, bg, text}, currency, whatsapp, address, hours, categories:[{id, name, items:[{id, name, desc, price, photo, available}]}], isSample, prospectId, publicUrl, updatedAt}`.
- Produces: `sampleMenuFor(business, settings) -> Menu` — usa `CATEGORIES[cat].template` para categorías, 2 platos de ejemplo por categoría, `isSample: true`.
- Produces: `formatPrice(n, currency) -> string`, `slugify(s) -> string`, `escapeHtml(s) -> string`, `renderMenuHtml(menu, {agency}) -> string` (documento completo `<!DOCTYPE html>`, CSS en línea, navegación de categorías, platos no disponibles ocultos, botón WhatsApp si hay número, pie "Menú digital por {agency}").

- [ ] Step 1: Tests: `slugify('Heladería Ñandú & Co')==='heladeria-nandu-co'`; `formatPrice(1500,'$')==='$1.500'`, `formatPrice(3.5,'$')==='$3,50'`; `renderMenuHtml` con plato `<script>alert(1)</script>` contiene `&lt;script&gt;` y no `<script>alert`; plato `available:false` no aparece; `sampleMenuFor` de heladería tiene categoría "Helados".
- [ ] Step 2: FAIL → implementar → PASS → commit.

### Task 5: App y vista Prospección

**Files:** Create `index.html`, `css/app.css`, `js/ui/app.js`, `js/ui/prospect-view.js`, `js/core/geocode.js`; Test `tests/e2e/prospect.e2e.mjs`, `tests/e2e/server.mjs`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: `geocode(q) -> Promise<Array<{label, lat, lon, osmType, osmId, bbox:[s,n,w,e]}>>` (Nominatim jsonv2, `accept-language=es`).
- Produces: `MR.app.toast(msg)`, `MR.app.go(view)` con vistas `prospeccion`, `prospectos`, `menus`, `ajustes` (hash `#prospeccion` etc.), `MR.app.store`, `MR.app.settings`.
- UI: barra lateral roja de íconos (abajo en móvil); panel "Define el objetivo": tipo (chips multi-selección), lugar (buscador con sugerencias), alcance (Toda la localidad / Lo que veo en el mapa / Radio desde un punto: 500 m, 1, 2, 5 km); botón "Mapear oportunidades"; contador de resultados y lista ordenada por puntaje. Mapa: pines rojos numerados con brillo (`L.divIcon`), tarjeta del negocio con puntaje, razones, teléfono, web sí/no, "Guardar prospecto" y "Cómo llegar" (enlace OSM).

- [ ] Step 1: e2e (Playwright, servidor estático local, `page.route` para Overpass con el fixture de Task 1, Nominatim y tiles reales permitidos): buscar "Campos do Jordão", elegir "Heladería", "Mapear oportunidades" → aparecen N pines `.mr-pin`; clic en el primero → tarjeta con nombre; "Guardar prospecto" → toast "Guardado". Caso 0 resultados → texto "No encontramos". Caso Overpass 504 en todos → texto "servidor de mapas" y botón habilitado.
- [ ] Step 2: FAIL → implementar → PASS → captura en móvil (390×844) y escritorio (1440×900) → commit.

### Task 6: Vista Prospectos

**Files:** Create `js/ui/leads-view.js`; Test `tests/e2e/leads.e2e.mjs`

**Interfaces:**
- Consumes: `Store` (`prospects`), `scoreBusiness`, `waLink`, `pitchText`, `sampleMenuFor`.
- Produces: `Prospect = Business & {status:'nuevo'|'contactado'|'interesado'|'cerrado'|'descartado', notes, savedAt, updatedAt, menuId}`.
- UI: filtros por etapa con contadores, tarjetas con selector de etapa, notas (guardado al salir del campo), "WhatsApp" (texto prellenado), "Crear menú de muestra" (crea Menu, enlaza `menuId`, va a Menús), "Ver en mapa", "Eliminar" con confirmación propia. Exportar CSV.

- [ ] Step 1: e2e: prospecto sembrado con nombre `Café <b>Sol</b>` se ve literal; cambiar etapa a "Contactado" persiste tras recargar; enlace WhatsApp empieza con `https://wa.me/58`; "Crear menú de muestra" abre editor con el nombre del negocio.
- [ ] Step 2: FAIL → implementar → PASS → commit.

### Task 7: Vista Menús (editor, vista previa, exportar, QR)

**Files:** Create `js/ui/menus-view.js`, `js/core/image.js`; Test `tests/e2e/menus.e2e.mjs`

**Interfaces:**
- Consumes: Task 4, `Store` (`menus`), `vendor/qrcode.js`.
- Produces: `compressImage(file, max=1000) -> Promise<dataURL JPEG 0.75>`.
- UI: lista de menús; editor (datos del negocio, logo, colores, categorías y platos: agregar, editar, mover arriba/abajo, eliminar, foto, disponible); vista previa en marco de teléfono (iframe `srcdoc` con `renderMenuHtml`); "Descargar menú (.html)"; campo "Enlace público" → QR + "Descargar QR (PNG)" + "Copiar enlace"; pasos para publicarlo (Netlify Drop / GitHub Pages).

- [ ] Step 1: e2e: crear menú, agregar categoría y plato con precio 2500, subir foto 3000×2000 → foto guardada ≤1000 px; vista previa muestra el plato; descarga produce un .html que contiene el nombre del plato; pegar enlace → aparece QR (`canvas`/`svg`).
- [ ] Step 2: FAIL → implementar → PASS → commit.

### Task 8: Ajustes, Google opcional y respaldo

**Files:** Create `js/ui/settings-view.js`, `js/core/google.js`, `README.md`; Test `tests/unit/google.test.js`, `tests/e2e/settings.e2e.mjs`

**Interfaces:**
- Produces: `placeToBusiness(place, catId) -> Business` (`source:'google'`, `id:'g:'+place.id`, `hasWebsite: !!place.websiteURI`, rating, reviews), `searchGoogle(catIds, bounds, key) -> Promise<{items, truncated}>` (carga Maps JS API con la clave, `Place.searchByText` por categoría, máx 20 c/u). La vista Prospección usa Google si hay clave y el interruptor "Usar Google" está activo.
- UI Ajustes: nombre de tu agencia, código de país, moneda, mensaje de presentación, clave de Google (con explicación), "Descargar respaldo" / "Restaurar respaldo".
- README: cómo abrirla y cómo publicarla gratis.

- [ ] Step 1: unit: `placeToBusiness` mapea un objeto Place de ejemplo. e2e: cambiar agencia → persiste; respaldo descargado → borrar datos → restaurar → prospectos vuelven.
- [ ] Step 2: FAIL → implementar → PASS → `npm test` + todos los e2e verdes → commit.
