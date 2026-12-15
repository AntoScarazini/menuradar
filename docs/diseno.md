# MenuRadar — diseño (aprobado 2026-12-15)

## Para qué
Herramienta propia para vender menús digitales a restaurantes, heladerías, cafeterías,
panaderías y similares: encontrar en una zona a quién ofrecer el servicio, darle
seguimiento hasta cerrar, y crear el menú digital que se entrega al cliente.
Estética inspirada en la referencia (mapa negro, puntos rojos brillantes), con marca
propia: nada de "Code Hunter" ni "Code Makers".

## Metas
- Prospección: tipo de negocio + ciudad/barrio/dirección + alcance (toda la localidad,
  vista actual, o área dibujada) → pines rojos numerados en mapa oscuro.
- Ficha del negocio: nombre, dirección, teléfono, web sí/no, nota de potencial
  (sube si no tiene web/menú digital y si es contactable). Botón "Guardar prospecto".
- Prospectos: etapas Nuevo → Contactado → Interesado → Cerrado, notas, WhatsApp con
  mensaje de presentación ya escrito, "Crear menú de muestra".
- Menús: logo, colores, categorías, platos con foto, precio, descripción; vista previa
  en un teléfono; exportar como página lista para subir; QR de su enlace.
- Interfaz en español; funciona en computadora y teléfono.

## No-metas (por ahora)
- Cuentas de usuario, servidor o base de datos en línea.
- Pedidos/pagos dentro del menú.

## Anti-metas
- Que copie la marca de la referencia.
- Datos inventados mostrados como reales.

## Enfoques considerados
1. **Página publicada en Claude** — descartada: el navegador bloquea mapas y datos
   externos ahí; no podría buscar negocios reales.
2. **Web estática (HTML/JS) que se abre en el navegador y se sube gratis** — elegida.
3. **App con servidor/base de datos** — para más adelante, cuando haya muchos menús.

Fuente de datos: **OpenStreetMap** (Overpass para negocios, Nominatim para
direcciones; gratis, sin cuenta), con un campo opcional para pegar una clave de
**Google Maps (Places)** que da más negocios, teléfono, calificación y web.

## Decisiones de construcción (llamadas mías)
- Leaflet incluido en la carpeta (no depende de CDN); mapa base CARTO "dark".
- Datos en el navegador (IndexedDB): prospectos, menús, fotos comprimidas.
- El menú se exporta como un único .html con todo dentro (fotos incluidas); el usuario
  lo sube (GitHub Pages / Netlify Drop) y pega el enlace final para generar el QR.
- Nota de potencial 0–100 calculada con señales disponibles (sin web, con teléfono,
  con horario, calificación/reseñas si es Google).
