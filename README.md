# MenuRadar

Herramienta para vender menús digitales a restaurantes, heladerías, cafeterías, panaderías y bares.

- **Mapa (Prospección):** eliges tipos de negocio y una ciudad o barrio, y aparecen en un mapa negro con pines rojos numerados, ordenados por **potencial** (0–100): sube si el negocio no tiene web propia y si tiene teléfono publicado.
- **Prospectos:** guardas los negocios que te interesan y los llevas por etapas (Nuevo → Contactado → Interesado → Cerrado), con notas, WhatsApp con tu mensaje de presentación ya escrito y exportación a CSV.
- **Menús:** armas la carta de cada cliente (o una **muestra** para enseñársela antes de que compre): portada, logo, tema oscuro o claro, color de acento, locales con "Cómo llegar", horario con estado abierto/cerrado, etiquetas (vegetariano, sin TACC…) y tres idiomas. La ves en un teléfono, la **publicas con un toque** en GitHub y descargas su **código QR**.
- **Ajustes:** tu marca, país, moneda, mensaje de presentación, conexión con GitHub, clave opcional de Google y **respaldo** de tus datos.

## Cómo usarla

La app es una página web estática: no necesita servidor ni base de datos. Funciona mejor publicada en internet (gratis), así la abres desde la computadora o el teléfono.

### Publicarla gratis con GitHub Pages

1. Crea una cuenta en github.com y un repositorio nuevo (por ejemplo `menuradar`).
2. Sube todo el contenido de esta carpeta (menos `node_modules`, `tests` y `docs`, que no hacen falta).
3. En el repositorio: **Settings → Pages → Branch: main → Save**.
4. En un minuto tendrás la app en `https://TU-USUARIO.github.io/menuradar/`.

También sirve Netlify Drop (https://app.netlify.com/drop): arrastras la carpeta y listo (con cuenta gratis queda fija).

### Probarla en tu computadora

Desde esta carpeta, con Python o Node instalados:

```
python3 -m http.server 8080
# o bien
npx serve .
```

y abre `http://localhost:8080`.

## Primer uso en Uruguay

La app ya viene lista para Uruguay: código de país **+598**, pesos (**$**), tu marca **Menús Digitales UY** y un mensaje de presentación en "vos". Puedes cambiar todo en **Ajustes**.

1. En **Mapa**, busca *Punta del Este*, *Maldonado* o un barrio de *Montevideo* y toca **Mapear oportunidades**. Las cadenas (McDonald's, Burger King…) se ocultan solas; desmarca **Ocultar cadenas** si las quieres ver.
2. Guarda los negocios que te interesen y arma su **menú de muestra** desde el negocio.
3. Publica la muestra (ver abajo). Desde ese momento, el WhatsApp que mandas desde el mapa o desde **Prospectos** lleva el enlace a su carta.

## Publicar la carta de un cliente

Las cartas se publican gratis en tu cuenta de GitHub, cada una con su dirección, por ejemplo `https://tu-usuario.github.io/menus/atrevida/`.

### Una sola vez: preparar GitHub

1. Entra a https://github.com/new y crea un repositorio llamado **menus**, **público**, con la casilla **Add a README** marcada.
2. En ese repositorio, ve a **Settings → Pages**. En *Source* elige **Deploy from a branch**, rama **main** y carpeta **/ (root)**, y toca **Save**.
3. Entra a https://github.com/settings/personal-access-tokens/new y crea una clave (*fine-grained token*):
   - en *Repository access*, elige **Only select repositories** y marca **menus**;
   - en *Permissions → Repository permissions*, pon **Contents** en **Read and write**;
   - ponle una fecha de vencimiento larga y toca **Generate token**. Copia la clave.
4. En MenuRadar, **Ajustes → Publicar en GitHub**: escribe `tu-usuario/menus`, pega la clave y toca **Probar conexión**. Tiene que decir *Conectado a tu-usuario/menus*.

La clave queda guardada solo en ese navegador: no va en el respaldo ni en las cartas. Si cambias de equipo, pégala de nuevo.

### Cada vez

1. En **Menús**, abre la carta y toca **Publicar**. En un minuto está en internet.
2. Debajo aparece el enlace y su **código QR**: descárgalo en PNG para imprimir en las mesas.
3. Cuando cambies precios o platos, toca **Publicar cambios**. El enlace y el QR **no cambian**: no hay que reimprimir nada.

Si prefieres otro servicio, en **Otras formas de publicar** puedes descargar la carta como una sola página (.html), subirla donde quieras y pegar su enlace para crear el QR.

### La carta en tres idiomas

En **Idiomas** marca **Portugués** e **Inglés**. Cada plato y categoría tiene su **Traducción** para escribirla a mano. En Chrome de computadora (versión 138 o más nueva) aparece **Traducir lo que falta**, que llena solo lo que está vacío; revísalo antes de publicar. Lo que no traduzcas se muestra en español. El cliente elige el idioma arriba a la derecha de la carta, y la carta recuerda su elección.

### Horario

Escribe las franjas de cada día como `12-15, 19-23:30` (vacío es cerrado). Con eso la carta dice sola **Abierto ahora** o **Cerrado · abre a las…**, con la hora de Uruguay. Si un día está mal escrito, el editor avisa y ese día la carta no muestra estado.

## De dónde salen los datos

- **Negocios y direcciones:** OpenStreetMap (gratis, sin cuenta). En algunas ciudades faltan negocios o teléfonos.
- **Google Maps (opcional):** en Ajustes puedes pegar una clave de Google Cloud con *Maps JavaScript API* y *Places API (New)* activadas. Da más negocios, con teléfono, calificación y web. Google da un uso gratis mensual y luego cobra por búsqueda. Si Google falla, la app vuelve sola a OpenStreetMap y lo avisa.
- **Mapa de fondo:** mapa estándar de OpenStreetMap oscurecido. Su política permite uso liviano; si un día lo usan muchas personas a la vez, conviene pasar a un proveedor de mapas con clave.

## Tus datos

Prospectos, menús y ajustes se guardan **solo en el navegador** donde usas la app. Si borras los datos del navegador o cambias de equipo, se pierden: usa **Ajustes → Descargar respaldo** de vez en cuando y **Restaurar respaldo** en el otro equipo.

## Para desarrolladores

```
npm install
npm test        # pruebas de lógica (Node)
npm run e2e     # pruebas en navegador (Playwright)
```

Código: `js/core/` (lógica sin interfaz, probada con `node --test`: `export.js` arma la carta, `schedule.js` los horarios, `publish.js` la publicación en GitHub), `js/ui/` (pantallas), `vendor/` (Leaflet 1.9.4, leaflet.markercluster 1.5.3 y qrcode-generator 1.4.4, incluidos para no depender de CDN). Las pruebas de publicación usan un GitHub falso en memoria (`tests/github-fake.cjs`).
