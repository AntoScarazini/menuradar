# MenuRadar 2 — Uruguay, carta premium y publicar (aprobado 2026-12-24)

## Para qué

El dueño vende menús digitales a restaurantes, heladerías, cafés y bares de **Montevideo y Maldonado (Punta del Este)**, y quiere empezar a cobrar en cuanto le llegue la computadora (una semana). La prueba con datos reales ya funcionó: en Punta del Este salieron 126 negocios. La primera propuesta, hecha a mano para la pizzería Atrevida (`muestras/atrevida/`), le encantó ("SII MUY BUEN TRABAJO"); la plantilla actual de la app le pareció "muy básica".

Hallazgos que dan forma a esto:
- En Uruguay ya hay una herramienta gratis para hacerse el menú con QR (Neolo). No se vende "un QR": se vende **"yo te lo hago y te lo mantengo"**, con un diseño que se vea como su marca.
- En Punta del Este hay muchos turistas brasileños y argentinos, y la temporada empieza ahora: la carta en **español, portugués e inglés** es una razón fuerte para pagar.
- Hoy el menú terminado es un archivo que hay que subir a mano y volver a subir con cada cambio de precio. Con varios clientes, eso no escala.

## Metas

1. **Carta premium**: todo menú que haga la app sale con el diseño de la propuesta de Atrevida, adaptado a cada negocio. Debe incluir:
   - tema oscuro o claro, color de acento y tipografía a elegir;
   - foto de portada, logo y frase;
   - estado "Abierto ahora / Cerrado · abre a las…" calculado con el horario y la hora del lugar;
   - botones de WhatsApp, Instagram y Cómo llegar;
   - pestañas de secciones fijas que marcan dónde estás;
   - etiquetas en los platos;
   - uno o más locales con botón de Cómo llegar, y la tabla de horarios;
   - botón flotante de pedir.
2. **Tres idiomas**:
   - El editor permite escribir, en portugués e inglés, el nombre y la descripción de cada plato, el nombre de cada categoría y la frase.
   - Si el navegador trae traductor (Chrome de computadora), un botón **"Traducir lo que falta"** los llena solo, para revisarlos.
   - La carta se abre en el idioma del celular, con un selector ES/PT/EN arriba.
   - Lo que no está traducido se muestra en español.
3. **Publicar con un toque**:
   - El botón **Publicar** sube el menú al repositorio de GitHub del dueño (uno aparte de la app, por defecto `menus`).
   - Lo deja en una dirección fija, `https://<usuario>.github.io/<repo>/<nombre-del-negocio>/`, y arma el QR solo.
   - Volver a publicar reemplaza la versión anterior en la misma dirección: el QR impreso sigue sirviendo.
4. **Enlace de muestra en el primer WhatsApp**: el mensaje de presentación admite `{menu}`, que se reemplaza por el enlace del menú de muestra publicado de ese negocio. Si no hay menú publicado, la línea que lo contiene se quita.
5. **Uruguay de entrada**:
   - País +598 y moneda `$`.
   - Agencia por defecto "Menús Digitales UY".
   - Mensaje de presentación en "vos" con `{menu}`.
   - Quien ya tenía los valores por defecto viejos recibe los nuevos; lo que cambió a mano se respeta.
6. **Sin cadenas en el mapa**:
   - Los negocios con marca en OSM (`brand` o `brand:wikidata`, como Burger King o McDonald's) se ocultan por defecto.
   - Un interruptor permite mostrarlos, y el resumen dice cuántos se ocultaron.
7. **Pines agrupados**: los pines cercanos se juntan en un círculo rojo con la cantidad y se separan al acercarse.

## No-metas (por ahora)

- La página de la marca (Menús Digitales UY): viene después, cuando el nombre esté firme.
- El kit de venta (precios en pesos, mensajes, objeciones, plan de la semana): es un documento aparte, no código.
- Traducción automática con servicios pagos o con clave, y pedidos o pagos dentro de la carta.
- Varios usuarios o cuentas: sigue siendo una app de una persona, con los datos en su navegador.

## Anti-metas

- Datos inventados mostrados como reales: no se inventan precios, etiquetas ni traducciones sin que el dueño los vea. Las traducciones automáticas quedan escritas en el editor para revisarlas.
- Que el QR impreso deje de funcionar al actualizar un menú.
- Que la clave de GitHub salga del dispositivo: no va en los respaldos ni en el menú publicado.
- Que un menú viejo se rompa: los menús guardados antes de este cambio se siguen viendo bien.

## Enfoques considerados

**Publicar**
- **A. GitHub del dueño con una clave (elegido).** Es gratis y la dirección es fija. La API de GitHub funciona desde el navegador, así que la app sigue sin servidor. Pide una preparación única: crear el repositorio `menus`, activar Pages y crear una clave limitada a ese repositorio.
- B. Subir el archivo a mano, como hoy. No escala con varios clientes y cada cambio de precio se vuelve trabajo.
- C. Servicio de alojamiento con cuenta (Netlify, Firebase). Suma otra cuenta, límites y posible costo, sin ventaja para una persona sola.
- Repositorio aparte (`menus`) y no el de la app: si la clave se filtra, no se puede tocar la app.

**Plantilla**
- **A. Una plantilla nueva única con temas (elegido).** Es el diseño de Atrevida, con oscuro y claro, acento y tipografía. Un solo código que mantener.
- B. Varias plantillas distintas. Multiplica el trabajo y hoy el dueño eligió un estilo.

**Idiomas**
- **A. Traducciones guardadas en el menú, escritas a mano o con el traductor del navegador (elegido).** Es gratis, funciona sin conexión una vez publicado, y el dueño revisa lo que se publica.
- B. Traducir al abrir la carta con un servicio externo. Necesita clave, cuesta y no se revisa.

## Decisiones de construcción (llamadas mías)

- **Datos nuevos del menú** (todos opcionales; si faltan, valen los de por defecto):
  - `theme`: `'oscuro'` o `'claro'`.
  - `accent`: color hex. Sale de `colors.primary` en los menús viejos.
  - `font`: `'condensada'` (Barlow Condensed), `'clasica'` (Playfair Display) o `'redonda'` (Nunito).
  - `cover`: imagen.
  - `instagram`: usuario o enlace.
  - `locations`: lista de `{ id, name, address, photo }`.
  - `schedule`: 7 textos, de domingo a sábado, como `"12-15, 19-23:30"`. Vacío quiere decir cerrado.
  - `timezone`: por defecto `America/Montevideo`.
  - `langs`: `['pt','en']` habilitados.
  - `i18n` de la frase: `{ pt: {tagline}, en: {tagline} }`.
  - `slug`, `publishedAt`.
  - En cada categoría, `i18n` con `name` por idioma.
  - En cada plato, `tags` (de `casa`, `veg`, `picante`, `nuevo`, `sintacc`) e `i18n` con `name` y `desc` por idioma.
- **Menús viejos**:
  - Sin `theme`: se ven en `claro`, con `accent = colors.primary`.
  - Sin `schedule`: se muestra el texto libre `hours` y no hay estado abierto/cerrado.
  - La `address` vieja pasa a ser el primer local.
- **Horario** (`js/core/schedule.js`, lógica pura):
  - Lee cada texto a franjas en minutos. Entiende `12-15`, `12:00-15:00`, `19-23:30` y franjas que pasan la medianoche (`20-02`).
  - Calcula el estado con la hora del lugar (`Intl.DateTimeFormat` con `timeZone`).
  - Agrupa los días iguales para la tabla: "Domingo a jueves", "Viernes y sábado".
- **La plantilla** (`renderMenuHtml(menu, {agency, countryCode, lang, assetBase})`):
  - Arma el HTML ya escrito en el idioma pedido (por defecto `es`). Así la vista previa del editor, que no corre scripts, se ve completa.
  - Lleva adentro un diccionario con los tres idiomas y un script chico que cambia de idioma, calcula el estado abierto/cerrado, marca la pestaña activa y muestra el botón flotante.
  - Todo texto va escapado; las imágenes, solo si son `data:image` o rutas relativas `img/…`; los colores, solo hex.
  - La banda de muestra dice "Propuesta de carta digital para {negocio} · {agencia}" y la página lleva `noindex`.
  - Las fuentes se cargan de Google Fonts. Si no cargan, se usan las del sistema.
- **Publicar** (`js/core/publish.js`, lógica pura con `fetch` inyectable):
  - Usa la API de datos de Git: lee la rama `main`, sube cada archivo como blob y arma un árbol con `<slug>/index.html` y `<slug>/img/*.jpg`. Las imágenes salen de la página, para que pese poco.
  - En el mismo árbol borra las imágenes viejas de ese `slug`, agrega `.nojekyll` si falta, hace un commit y mueve la rama.
  - El `slug` sale de `slugify(nombre)` la primera vez y no cambia más. Si choca con el de otro menú, se le suma `-2`.
  - Los errores salen en español:
    - 401: clave inválida o vencida.
    - 404: repositorio no encontrado, o la clave no tiene acceso.
    - 409 o repositorio vacío: "crea el repositorio con un README".
    - Sin conexión.
- **Ajustes de publicación** (`settings.github`: `{ token, repo }`):
  - Tienen una guía paso a paso, con enlaces a crear el repositorio y la clave fina (fine-grained) con permiso solo de Contents en ese repositorio.
  - Un botón "Probar conexión" verifica la clave.
  - El respaldo exporta los ajustes sin `github.token`.
- **Editor**:
  - En Apariencia: tema, acento (presets más uno a elección), tipografía, portada y logo.
  - En Negocio: Instagram, locales (agregar, quitar, foto opcional) y horario por día, con "Copiar a todos los días".
  - En Idiomas: casillas PT y EN, y "Traducir lo que falta" si existe `self.Translator`. Si no existe, un aviso que dice que se pueden escribir a mano o usar Chrome de computadora.
  - Con PT o EN activos, cada plato muestra sus campos de traducción plegables.
  - En cada plato, botones de etiquetas.
  - La vista previa tiene un selector ES/PT/EN.
  - Publicar pasa a ser el paso principal; el archivo descargable queda como alternativa.
- **Fotos**: plato a ≤600 px, portada a ≤1400 px, logo y fotos de locales a ≤500 px.
- **Cadenas y grupos**:
  - `parseResponse` marca `chain: true` si hay `brand` o `brand:wikidata`.
  - La vista filtra con el interruptor "Ocultar cadenas", que viene activado y se recuerda.
  - Los grupos usan `leaflet.markercluster` 1.5.3 (MIT), copiado en `vendor/`, con estilo rojo y brillo.
- **El mensaje de presentación**:
  - `pitchText(b, settings, {menuUrl})` reemplaza `{menu}`.
  - Sin enlace, borra la línea que contiene `{menu}`.
  - Prospectos y la ficha del mapa buscan un menú con `prospectId` igual al del negocio y `publicUrl`.

## Para el constructor

Todo lo que no está acá queda a criterio del constructor, sin cambiar lo que el dueño ve en las metas: nombres internos, orden de los campos dentro de cada caja, el estilo exacto de los controles nuevos del editor y el de los grupos de pines.
