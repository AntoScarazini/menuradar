# MenuRadar

Herramienta para vender menús digitales a restaurantes, heladerías, cafeterías, panaderías y bares.

- **Mapa (Prospección):** eliges tipos de negocio y una ciudad o barrio, y aparecen en un mapa negro con pines rojos numerados, ordenados por **potencial** (0–100): sube si el negocio no tiene web propia y si tiene teléfono publicado.
- **Prospectos:** guardas los negocios que te interesan y los llevas por etapas (Nuevo → Contactado → Interesado → Cerrado), con notas, WhatsApp con tu mensaje de presentación ya escrito y exportación a CSV.
- **Menús:** creas el menú de cada cliente (o un **menú de muestra** para enseñárselo antes de que compre), con fotos, precios y colores; lo ves en un teléfono, lo descargas como una sola página y generas su **código QR**.
- **Ajustes:** tu marca, país, moneda, mensaje de presentación, clave opcional de Google y **respaldo** de tus datos.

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

## Publicar el menú de un cliente

1. En **Menús**, pulsa **Descargar menú (.html)**: es una sola página con todo adentro, fotos incluidas.
2. Súbela gratis (GitHub Pages o Netlify Drop, igual que arriba). Puedes juntar los menús de todos tus clientes en un mismo repositorio.
3. Pega el enlace público en **Enlace del menú** y descarga el **QR en PNG**, listo para imprimir en las mesas.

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

Código: `js/core/` (lógica sin interfaz, probada con `node --test`), `js/ui/` (pantallas), `vendor/` (Leaflet 1.9.4 y qrcode-generator 1.4.4, incluidos para no depender de CDN).
