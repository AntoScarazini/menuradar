# Decisiones tomadas durante la construcción

Cada línea: qué se decidió — por qué — qué cuesta si estuvo mal.

- **Task 1:** Overpass usa `out center 400;` en vez de `out center tags 400;` — el modo tags omite coordenadas de nodos — si me equivoco, solo respuestas algo más grandes.
- **Task 1:** Business suma campo `social` (Instagram/Facebook de OSM) — en LatAm es el canal de contacto más común — costo: un campo extra.
- **Task 1:** script test usa glob tests/unit/*.test.js — node --test con carpeta no es fiable — ninguno.
- **Task 2:** normalizePhone acepta prefijo 00 y considera que ya trae código si empieza con él y tiene ≥11 dígitos — números OSM suelen venir con +; costo: un número local brasileño con DDD 55 sin + quedaría sin código.
- **Task 2:** pitchText usa "tu zona" si no hay ciudad — evita frases rotas — ninguno.
- **Task 3:** DEFAULT_SETTINGS suma useGoogle:false — el plan T8 pide interruptor "Usar Google" — ninguno.
- **Task 4:** menú exportado solo acepta fotos data:image y colores hex; muestra banda "Menú de ejemplo preparado por {agencia}" si isSample — seguridad y claridad para el prospecto — ninguno.
- **Task 4:** monedas de más de un carácter llevan espacio (R$ 12, Bs 12) — convención local — cosmético.
- **Task 5:** mapa base cambia de CARTO dark a tiles estándar de OpenStreetMap con filtro CSS oscuro — CARTO ahora devuelve "API KEY REQUIRED" para todo uso — costo: política de OSM es para uso liviano; con mucho tráfico habría que pasar a un proveedor con clave.
- **Task 5:** búsqueda de lugar solo al presionar Enter/botón (sin autocompletar) — la política de Nominatim prohíbe autocompletar — ninguno.
- **Task 5:** zonas de más de 2,5° (estado/país) se rechazan con mensaje — evita consultas que el servidor corta — costo: ciudades enormes requieren elegir barrio.
- **Task 5:** e2e simula Nominatim con respuesta real guardada — Nominatim bloquea al navegador sin interfaz de este entorno — la búsqueda real de lugares no se probó en navegador aquí.
- **Task 6:** la comprobación "abre editor con el nombre" se hace en T7 (aún no hay editor); aquí se verifica menú creado+enlazado y navegación a #menus — ninguno.
- **Task 6:** tocar WhatsApp en un prospecto "nuevo" lo pasa a "contactado"; CSV con ; y BOM para Excel en español; celdas que empiezan con = + - @ llevan apóstrofo — comodidad y seguridad — costo: teléfonos con + se ven con apóstrofo en el CSV.
- **Task 7:** se agregó parsePrice (acepta 2.500 / 3,50) con prueba unitaria — los precios latinos usan punto de miles — ninguno.
- **Task 7:** logo se comprime a 400 px; el número de WhatsApp del menú se normaliza al salir del campo; el QR en PNG lleva el texto "Escanea y mira el menú" y el nombre — listo para imprimir — ninguno.
- **Task 8:** búsqueda con Google no se probó en vivo (no hay clave); si Google falla, vuelve a OpenStreetMap con aviso — costo: errores de Google solo se verán en uso real.
- **Task 8:** e2e usa click (no check) en el interruptor de Google — la app lo desmarca a propósito sin clave — ninguno.
- **Final:** M9 (error en inglés si Nominatim devuelve HTML) quedó resuelto de paso: el json() ahora está dentro del try con mensaje en español — sin prueba dedicada — costo bajo.
- **Final:** "Cómo llegar" abre Google Maps en vez de OSM — más útil para ir en carro/moto y es lo que usa el vendedor — ninguno.
- **Final:** Google Fonts se cargan del CDN — sin internet cae a fuentes del sistema; la app igual necesita internet para mapas — cosmético.
- **Final:** Netlify Drop con un solo archivo — el usuario pega el enlace que ve funcionar; el README explica — costo: si pega la raíz, QR muerto.
- **Final:** APIs reales (Overpass, Nominatim en navegador, Google Places) no ejercitadas aquí — bloqueos del entorno — se le dice al usuario que pruebe en su navegador.
- **Final:** "Área dibujada" → "Radio" — el plan aprobado lo cambió; funciona bien con el dedo en el teléfono — si quiere polígono, es trabajo nuevo.
- **Final:** formato de precio 1.500 / 3,50 — sirve a VE/CO/AR/CL/BR/ES; en México/Centroamérica/Perú se lee distinto — costo: confusión de precios en esos países; se le avisa al usuario.
- **Final:** {ciudad} sale del lugar elegido aunque se busque con Radio en otra zona — cosmético.
- **Final:** respaldos editados a mano/malformados pueden fallar parcialmente — fuera del uso normal.
- **Final:** accesibilidad (foco atrapado en diálogo, 400 marcadores con tab) — fuera del foco del plan — se difiere.
- **Final:** desalojo de almacenamiento en Safari — cubierto en parte por el respaldo.

## Pendientes menores (no corregidos)

- M7 guardados fallidos sin aviso; pedir navigator.storage.persist() al iniciar.
- M8 resultados parciales de Overpass (remark de timeout) no se marcan como truncados.
- M11 brillo de 400 pines pesado en teléfonos de gama baja.
- M12 QR viejo queda visible si el nuevo enlace es demasiado largo; descargar QR lanza error.
- M14 detalles: scroll arriba al cambiar de vista en móvil; CSV no cubre tab/CR inicial; web basura da enlace muerto; nota de Google oculta si también hay truncado; el respaldo guarda la clave de Google en texto plano.
- M15 pruebas faltantes: datos hostiles (XSS) en el mapa, alcances "Lo que veo"/"Radio", mensaje de truncado, nota de Google, servidor mudo en navegador.

## Versión 2 (Uruguay, carta premium, publicar con un toque)

Diseño: `docs/diseno-2.md`. Plan: `docs/plan-2.md`.

- **Carta:** la plantilla es la propuesta de Atrevida generalizada (tema oscuro/claro, acento, tres letras de títulos). Sale escrita en el idioma pedido y se ve completa sin JavaScript; el script solo cambia de idioma, calcula abierto/cerrado con la hora de Montevideo y mueve las pestañas.
- **Acento legible:** el color elegido se usa tal cual de fondo; como texto se oscurece o aclara hasta un contraste de 4.5 con el fondo.
- **Idiomas:** español siempre; portugués e inglés opcionales. Lo no traducido se muestra en español. La traducción automática usa el traductor de Chrome (sin servidor ni clave) y nunca pisa lo escrito a mano.
- **Horario:** "12-15, 19-23:30" por día; franjas que pasan la medianoche cuentan para el día siguiente. Un día que no se entiende no muestra estado (nunca un "Abierto" falso).
- **Publicar:** API de datos de Git de GitHub desde el navegador, con una clave fine-grained solo para el repositorio `menus`. Todo va en un commit: si algo falla, la rama no se mueve. Las fotos van como archivos `img/<hash>`; republicar borra las fotos que ya no se usan y nunca toca las carpetas de otros menús. La dirección (slug) se fija al publicar por primera vez: el QR no cambia.
- **Clave de GitHub:** solo en el navegador; el respaldo la quita y restaurar conserva la del equipo.
- **Mensaje:** `{menu}` es el enlace de la muestra publicada del prospecto; si no hay, esa línea no se envía.
- **Mapa:** las cadenas se reconocen por la etiqueta `brand` de OpenStreetMap; los pines cercanos se agrupan (leaflet.markercluster).
