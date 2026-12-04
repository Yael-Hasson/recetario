# Diseño UX/UI: Recetario personal

Fecha: 2026-11-30 · Estado: diseño (sin código) · Uso: personal, UI en español, PWA móvil-first, sin paywall.
Base: `docs/arquitectura/recetario.md`, `docs/recetario/recetario-v1.md`, `docs/decisiones.md`.

## 0. Supuestos confirmados y principios

Supuestos: cuenta única con magic link; offline solo lectura; perfil = objetivos activos + días de entreno + alergias (sin peso ni macros); recetas en borrador (📝) marcadas y penalizadas en recomendaciones hasta completarse; sin paywall (no hay pantalla de planes; ver sección 11).

Contexto de uso real: de pie en la cocina, móvil apoyado o en una mano, manos con grasa/harina/agua, luz variable, wifi inestable. Esto manda sobre cualquier criterio estético.

Principios (cada uno apoya activación o retención personal = "abrirla cada día"):
1. **Una mano**: todo lo importante en la mitad inferior de la pantalla (zona del pulgar). Navegación abajo, acción principal abajo, cabeceras solo informativas.
2. **Manos sucias**: objetivos táctiles grandes, sin gestos finos (nada de pellizcar, arrastrar con precisión ni pulsación larga imprescindible), tocar en zonas amplias, sin confirmaciones que exijan teclear.
3. **Una acción principal por pantalla**, un solo botón relleno de color primario por vista.
4. **Responder "qué cocino" en 1 toque**: la pantalla de inicio ES la recomendación; no hay que navegar.
5. **Nunca perder lo escrito**: formularios con borrador local automático.
6. **Honestidad del estado**: el usuario siempre sabe si está offline, si una receta está incompleta y por qué se le propone algo.

Mapa de decisiones: Inicio = retención (hábito diario); explicación "por qué" = confianza en la recomendación; marca de borrador = incentivo a completar el recetario (mejora la calidad de las recomendaciones); modo cocina = razón de uso recurrente en el momento de mayor valor.

## 1. Arquitectura de navegación

Barra inferior fija con 5 pestañas (HIG: máx. 5; Material: bottom navigation). Altura 64 px + safe area. Cada pestaña: icono 28 px + etiqueta siempre visible (12-13 sp, no solo icono).

| # | Pestaña | Ruta (Expo Router) | Contenido |
|---|---|---|---|
| 1 | **Hoy** (inicio por defecto) | `(tabs)/cena` | "¿Qué cenamos hoy?" |
| 2 | **Recetas** | `(tabs)/index` | Biblioteca, búsqueda, filtros |
| 3 | **Menú** | `(tabs)/menu` | Semana + lista de la compra |
| 4 | **Añadir** | `(tabs)/inspiracion` | Inspiración IA, pegar texto/URL, crear a mano |
| 5 | **Perfil** | `(tabs)/perfil` | Objetivos, entreno, alergias, exportar, cerrar sesión |

Nota para tech-architect/dev: la arquitectura lista `index` como Recetas; el diseño pide que **la ruta inicial tras login sea Hoy** (redirección, no cambia estructura de carpetas).

Pantallas fuera de pestañas (se apilan encima, con la barra inferior oculta para ganar espacio): detalle de receta, modo cocina, editar/crear, revisión de borrador IA, lista de la compra.

Navegar atrás: botón "Atrás" arriba a la izquierda (estándar) **y** gesto de borde del sistema; en detalle también hay botón inferior "Cerrar" en modo cocina (zona del pulgar).

## 2. Flujos de usuario

### 2.1 Primer uso hasta "aha moment" (< 60 s)
El "aha": ver una propuesta de cena razonada con las recetas propias ya cargadas.
1. Abrir la URL / icono PWA. Si no hay sesión: **Login** (10 s): escribir email (recordado), "Enviarme el enlace".
2. Pantalla "Revisa tu correo" con botón "Abrir app de correo" (intent `mailto:`/abrir correo) y reenvío tras 30 s.
3. El magic link abre la PWA ya con sesión. (Aviso en iOS: el enlace puede abrir Safari y no la PWA instalada; ver riesgos.)
4. Primera vez con perfil vacío: **Hoy** muestra ya 3 propuestas con reglas por defecto (sin objetivos) y una **tarjeta ligera de 1 paso**: "¿Quieres afinarlas? Elige tus objetivos" (botón secundario, descartable). Nada bloquea.
5. Aha: la propuesta con "por qué". Total: ~30-45 s, la mayoría esperando el correo.

Onboarding mínimo (3 pasos opcionales, todos saltables, dentro de Perfil, no como muro):
- Paso 1: objetivos activos (chips).
- Paso 2: días de entreno (7 chips L M X J V S D).
- Paso 3: alergias (texto libre con sugerencias de chips).
Se ofrecen contextualmente: la tarjeta en Hoy solo aparece hasta completarse o descartarse 2 veces. Permisos: la app solo necesita **mantener pantalla activa** (sin permiso de usuario: Screen Wake Lock API) y, opcionalmente, notificaciones (fuera del MVP; no se piden).

Instalación PWA: banner discreto en Perfil "Instalar en pantalla de inicio" con instrucciones por plataforma (iOS: Compartir > Añadir a inicio). No se pide en el primer uso.

### 2.2 Flujo diario: decidir y cocinar (el principal)
Hoy → ver 1-3 propuestas → (opcional "Otra" / ajustar filtros) → tocar tarjeta → Detalle → "Cocinar" (modo cocina) → terminar → "He cocinado esto" (log) → vuelve a Hoy.
Atajo: en la tarjeta de Hoy, botón principal **"Cocinar esta"** va directo a modo cocina (abre con aviso de ingredientes en el paso 0) y registra `cook_log` al terminar, no al empezar (evita registros falsos).

### 2.3 Buscar en la biblioteca
Recetas → tocar búsqueda (barra **abajo**, encima de la barra de pestañas) → teclear → resultados en vivo; o chips de filtro (etiqueta / tiempo / momento / estado) → tocar receta.

### 2.4 Añadir una receta
Pestaña Añadir → elegir modo: (a) "Inspírame" (IA genera), (b) "Pegar texto o enlace" (IA lee/extrae), (c) "Escribir a mano". (a) y (b) terminan en **Revisión de borrador IA** → "Guardar como borrador" → receta `ai_draft` visible en biblioteca con marca. (c) abre el formulario.

### 2.5 Completar borradores
Recetas muestra arriba, si hay borradores, una tarjeta "11 recetas por completar" → lista filtrada → abrir una → Editar (cada campo faltante resaltado) → al guardar completa, el usuario puede marcar "Está completa" y su estado pasa a `completed`.

### 2.6 Planificar la semana
Menú → semana (7 días × comida/cena) → tocar una celda → hoja inferior: "Sugerir una" / "Elegir de recetas" / "Vaciar" → repetir → "Lista de la compra" → comprar marcando (funciona offline, ver 8).

### 2.7 Ajustar objetivos
Perfil → chips de objetivos / días de entreno / alergias → cambios guardados al instante (autoguardado, toast "Guardado") → al volver a Hoy las propuestas cambian.

## 3. Sistema visual

### 3.1 Identidad
Cálida, legible, sin ruido: sensación de "cuaderno de cocina". Prioridad absoluta a contraste y tamaño; la decoración es mínima (nada de degradados ni sombras profundas).

### 3.2 Paleta (tokens)
Todos los pares de texto/fondo cumplen WCAG AA (texto normal >= 4.5:1; texto grande y componentes >= 3:1). Valores verificados aproximadamente; re-comprobar con herramienta antes de construir.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `bg` | #FBF7F2 | #14110F | Fondo de pantalla |
| `surface` | #FFFFFF | #1F1B18 | Tarjetas |
| `surface-2` | #F1EAE0 | #2A2521 | Chips inactivos, campos |
| `border` | #D9CFC1 | #3D3630 | Bordes (>= 3:1 en campos: usar `border-strong` #8C7F70 / #A39686 en inputs) |
| `text` | #1F1A16 (16:1) | #F5EFE8 (15:1) | Texto principal |
| `text-muted` | #5C5249 (7:1) | #C2B8AC (9:1) | Secundario (nunca por debajo de este contraste) |
| `primary` | #B4361B (terracota, 5.9:1 con blanco) | #FF8A65 (con texto #14110F 8:1) | Acción principal, enlaces |
| `primary-pressed` | #8E2A14 | #FFA98F | Estado pulsado |
| `on-primary` | #FFFFFF | #14110F | Texto sobre primary |
| `success` | #1E6B3A | #6FD08C | Hecho, completa, comprado |
| `warning` | #8A5A00 (fondo #FFF1CC) | #F2C46D (fondo #3A2E10) | Borrador, offline |
| `danger` | #B3261E | #FF8F86 | Errores, borrar |
| `focus` | #0A5BD8 | #7FB0FF | Anillo de foco 3 px (teclado/PC) |

Modo oscuro: sigue el sistema por defecto (`prefers-color-scheme`), con selector Sistema/Claro/Oscuro en Perfil. Recomendado en cocina nocturna; el modo cocina usa además opción "Alto contraste" (texto 100 % `text` sobre `bg`).

Color nunca es el único portador de significado: todo estado lleva icono y texto.

### 3.3 Tipografía
- Fuente del sistema (SF Pro en iOS, Roboto en Android, system-ui en web): cero carga, nitidez nativa, respeta ajustes de tamaño de texto (Dynamic Type / escala de fuente).
- Escala (sp/pt, se escala con la preferencia del usuario hasta 200 % sin romper layout):

| Rol | Tamaño / interlineado | Peso |
|---|---|---|
| Título de pantalla | 28 / 34 | 700 |
| Título de tarjeta | 22 / 28 | 700 |
| Cuerpo | 17 / 26 | 400 |
| Cuerpo énfasis / botón | 17 / 24 | 600 |
| Secundario / etiqueta | 14 / 20 | 500 (mínimo absoluto 14; nada de 12 salvo etiquetas de barra inferior, 12-13) |
| **Modo cocina: paso** | **28-34 / 1.35** (ajustable) | 600 |
| **Modo cocina: ingredientes** | 22 / 30 | 500 |
| Números/tiempos | misma fuente con `tabular-nums` | 600 |

Líneas de texto largas: máx. ~65 caracteres en pantallas anchas (web PC: contenedor centrado, ancho máx. 720 px).

### 3.4 Espaciado y forma
- Rejilla de 4 px; espaciados 4/8/12/16/24/32. Margen lateral de pantalla 16 px (20 en tarjetas hero).
- Radio: 12 px tarjetas y campos; 999 px chips y botones principales de la zona inferior; 16 px hojas inferiores (parte superior).
- Elevación: 1 nivel (borde 1 px + sombra muy suave); en oscuro solo borde.
- Separación mínima entre dos objetivos táctiles: 8 px (prevención de toques erróneos con manos sucias).

### 3.5 Tamaños táctiles
| Elemento | Mínimo |
|---|---|
| General (HIG 44 pt / Material 48 dp) | **48 x 48** (área táctil; el icono puede ser menor) |
| Botón principal inferior | alto **56**, ancho completo menos márgenes |
| Chips de filtro | alto 44, relleno lateral 16 |
| Pestañas | 64 de alto, ancho = 1/5 |
| **Modo cocina**: botones de paso, temporizador | alto **72**, "Siguiente" ocupa ≥ 50 % de la anchura |
| Casillas de lista de compra / ingredientes | fila entera táctil, alto 56 |

### 3.6 Etiquetas e iconos
Las etiquetas del recetario se representan siempre con **emoji + texto** (el emoji solo es ambiguo y se renderiza distinto por plataforma). Fuente de verdad: `config/tags.ts` + `i18n/es.json`.

| Clave | Emoji | Texto | Color de acento (fondo chip claro / oscuro) |
|---|---|---|---|
| `training` | 💪 | Entreno | #FCE3DC / #4A2A22 |
| `diet` | 🥗 | Dieta | #DDF0E1 / #1F3A28 |
| `sick` | 🤒 | Enferma | #E4EAF8 / #26304A |
| `quick` | ⚡ | Rápida | #FFF1CC / #3A2E10 |
| `batch` | 🍱 | Batch | #EADFF5 / #35264A |
| `freezer` | ❄️ | Congela | #D9EEF7 / #1D3744 |

Texto del chip siempre `text` (contraste alto); el color de fondo solo distingue por familia, no es obligatorio verlo. Variantes de tamaño: chip pequeño en tarjetas (alto 28, solo informativo, no táctil) y chip de filtro (alto 44, táctil).

Iconos de interfaz: set lineal con trazo 2 px (SF Symbols en iOS vía equivalentes, Material Symbols en Android/web; en Expo, un único set vectorial para coherencia): Hoy (sol/plato), Recetas (libro), Menú (calendario), Añadir (más/chispa), Perfil (persona). Emoji de etiquetas no se mezclan con iconos de UI en la misma fila de acción.

Estados de receta (no confundir con etiquetas; siempre texto + icono lineal, no emoji):
| Estado | Marca visible | Notas |
|---|---|---|
| `own` Tuya | sin marca (es lo normal) | |
| `completed` Completada | pequeña insignia "Completada" gris (solo en detalle) | pensada para no saturar |
| `draft` Borrador 📝 | insignia ámbar con icono lápiz: **"Por completar"** | visible en tarjetas, lista y detalle |
| `ai_draft` Borrador IA | insignia ámbar con icono chispa: **"Revisar (IA)"** | |
| `web` Web | icono enlace + dominio | |

### 3.7 Componentes base
Boton (primario relleno, secundario contorno, texto, peligro; estados: normal, pulsado, deshabilitado con motivo, cargando con spinner y etiqueta conservada), Chip (filtro/selección), Tarjeta de receta, Tarjeta de propuesta (hero), Campo de texto (etiqueta visible arriba, nunca solo placeholder), Hoja inferior (sustituye a modales centrados: se alcanza con el pulgar), Toast/Snackbar inferior (con "Deshacer" 6 s, por encima de la barra), Banner (offline, error), Esqueleto de carga, Estado vacío, Interruptor, Casilla de verificación 28 px visual con área 48, Selector de días (7 chips).

Feedback háptico ligero (si disponible) en: "Siguiente" paso, marcar compra, aceptar propuesta. Es complemento, no sustituto del feedback visual.

## 4. Pantallas del MVP

Convención: estructura de arriba abajo; "Zona pulgar" = tercio inferior.

### 4.1 Login (magic link)
- **Objetivo**: entrar en < 15 s. **Acción principal**: "Enviarme el enlace".
- Estructura: logotipo y nombre; título "Entra en tu recetario"; campo email (autofocus, `inputmode=email`, autocompletar, recordado); botón principal ancho completo en zona pulgar; nota pequeña "Te enviaremos un enlace, sin contraseña".
- Estados: vacío (botón deshabilitado hasta email válido); enviando (botón con spinner "Enviando..."); **enviado** (pantalla "Revisa tu correo", email mostrado, botón "Abrir correo", botón texto "Reenviar" deshabilitado 30 s con cuenta atrás, "Usar otro email"); error de email no permitido (registro público desactivado): mensaje neutro "Este email no tiene acceso a esta app" (sin revelar nada más); enlace caducado: pantalla "El enlace ha caducado" con botón "Pedir otro" ; sin conexión: banner "Necesitas conexión para entrar".
- Sesión persistente (refresh token): el login es raro; si hay sesión y no hay red, se entra directo a modo lectura.

### 4.2 Hoy ("¿Qué cenamos hoy?") — pantalla de retención principal
- **Acción principal**: "Cocinar esta" (en la propuesta destacada).
- Estructura:
  1. Cabecera compacta: saludo + fecha ("Lunes · día de entreno" si aplica a `training_days`) y selector **Comida | Cena** (control segmentado, defecto según hora: antes de 16:00 comida, después cena). Alto 48.
  2. Chips de contexto rápidos (scroll horizontal, 44 alto): "⚡ Poco tiempo" (<= 25 min, o selector 15/30/45/60 al mantener tocado... evitar pulsación larga: al tocar abre hoja con opciones), "🤒 Estoy enferma/o", "Tengo...": ingredientes (abre hoja con chips de ingredientes habituales y campo de texto). Chips activos muestran "x" para quitar.
  3. Lista vertical de **1-3 tarjetas de propuesta** (por defecto 3; ajuste en Perfil a 1). Cada tarjeta:
     - Título (22 sp, 2 líneas máx.), tiempo ("25 min"), chips de etiqueta pequeños, insignia "Por completar" si procede.
     - **Línea "Por qué"** (siempre visible, 14-15 sp, icono de bombilla/info): p. ej. "Hoy entrenas · 💪 recupera · hace 12 días que no la haces". Máx. 2 líneas; se compone con señales reales del motor (misma fuente que la puntuación). Tocar la línea abre hoja "Por qué esta" con todas las señales en lista (+3 Entreno, -2 Borrador, etc.), para transparencia.
     - Botones: **"Cocinar esta"** (primario, ancho completo, 56) y secundario "Ver receta" (texto, 48).
  4. Botón **"Otra propuesta"**, pegado en la zona pulgar encima de la barra (secundario contorno, ancho completo, 56): sustituye la tarjeta de más abajo (o, si hay 1, esa) con animación breve (≤ 200 ms) y sin saltar el scroll. Con 3 tarjetas, la "otra" reemplaza la última; para sustituir una concreta, icono "↻ Cambiar" 48 px en la esquina de cada tarjeta. Sin repetir recetas (`excludeIds`).
- Reglas visuales de borradores: las recetas 📝 aparecen mucho menos; si salen, la tarjeta lleva insignia ámbar y la línea "Por qué" incluye "Receta incompleta" con botón texto "Completarla".
- **Estados**:
  - Cargando: 3 esqueletos de tarjeta (sin spinner a pantalla completa); desde caché local es casi instantáneo.
  - Sin recetas en la biblioteca: vacío con botón "Añadir mi primera receta".
  - **Se agotaron las propuestas** (tras muchas "otras" o filtros estrictos): mensaje "Ya no quedan más con estos filtros", botón "Relajar filtros" (quita tiempo/ingredientes) y botón "Ver todas mis recetas".
  - Ningún resultado por modo enferma: "No tienes recetas marcadas 🤒 Enferma que cumplan", acción "Ver sin ese filtro".
  - Alergia que deja pocas opciones: nota discreta "Se han excluido recetas con: marisco".
  - Error de carga (sin caché): banner de error con "Reintentar" (botón 48).
  - Offline: funciona con caché; banner fino "Sin conexión: ves tu recetario guardado"; "Cocinar esta" sigue disponible (ver 8).
- Pie: tarjeta suave de "Afina tus objetivos" (solo si perfil vacío) y enlace "Mis borradores (11)" (solo si hay).
- Tras elegir "Cocinar esta" se hace un solo toque; no hay pantalla de confirmación.

### 4.3 Biblioteca (Recetas)
- **Acción principal**: abrir una receta (la búsqueda está a mano). Botón de añadir va a la pestaña Añadir (no hay FAB duplicado).
- Estructura:
  1. Título "Recetas" + contador ("22 recetas").
  2. Tarjeta opcional "11 por completar" (aparece si hay borradores; toque filtra).
  3. Lista de recetas (una columna en móvil; 2 columnas en tablet; cuadrícula en web ancha). Tarjeta de lista: título (17 sp semibold, hasta 2 líneas), tiempo, momento (Comida/Cena/Postre...), chips de etiqueta pequeños, insignia de estado. Altura mínima 72, toda la tarjeta es táctil. Favorita: estrella 48 px a la derecha (toque directo).
  4. **Barra de búsqueda y filtros en la zona inferior** (sobre la barra de pestañas): campo "Buscar receta o ingrediente" (alto 48) + botón "Filtros" (48) con contador de filtros activos. Teclado abierto: la barra sube con él.
- **Filtros** (hoja inferior, 70 % de alto, con botón "Ver N recetas" fijo abajo y "Limpiar"):
  - **Etiqueta**: 6 chips con emoji + texto (multiselección; criterio "contiene todas"; texto de ayuda).
  - **Tiempo**: chips exclusivos "≤ 15", "≤ 30", "≤ 60", "Sin límite".
  - **Momento**: Comida, Cena, Brunch, Picoteo/Snack, Acompañamiento, Postre, Despensa.
  - **Estado**: Todas, Completas, Por completar, Web.
  - Orden: Alfabético / Más recientes / Hechas hace más tiempo.
  Los filtros activos se muestran como chips quitables sobre la lista.
- Búsqueda: coincidencia en título, notas e ingredientes (resalta el ingrediente coincidente en la tarjeta: "con garbanzos"). Tolerancia a tildes y mayúsculas.
- **Estados**: vacío (sin recetas) "Tu recetario está vacío" + "Añadir receta"; sin resultados "Nada con 'xyz'", sugerencias: "Quitar filtros" y "Buscar con IA" (si hay cupo); cargando: esqueletos de tarjeta; error: banner + reintento; offline: lista completa de caché, filtros y búsqueda funcionan (son locales), botón de editar/favorita deshabilitado con aviso.

### 4.4 Detalle de receta
- **Acción principal**: **"Cocinar"** (barra inferior fija, 56 de alto, ancho completo menos "más": menú de tres puntos en cabecera con Editar, Duplicar, Añadir al menú, Borrar, Exportar).
- Estructura (scroll vertical):
  1. Cabecera: Atrás, favorita (estrella), menú "···" (todos 48).
  2. Título (28 sp), insignia de estado, chips de etiqueta (tamaño grande), fila de datos: tiempo (+ `time_note` destacado si hay espera, p. ej. "Necesita 1 día de escurrir" con icono de reloj y color de aviso), raciones, momento.
  3. Si es borrador: **banner ámbar** "Receta incompleta: faltan pasos o cantidades. Se recomienda menos hasta completarla." + botón "Completar" (secundario).
  4. Pregunta abierta (`open_question`) si existe: tarjeta "Pendiente de decidir: ¿sartén o horno?" con botón "Responder" (abre edición de notas).
  5. Ingredientes por grupos (Relleno, Rebozado...), con casilla por línea (marcar "ya lo tengo"; estado local, no persistente tras salir del modo cocina). Ingredientes `added_by_ai` con etiqueta pequeña "añadido" y lo mismo en pasos.
  6. Pasos numerados (círculo con número 36 px + texto 17 sp), separados 16 px.
  7. Notas, enlace a la fuente (receta `web`), y "Se usa en / Usa": enlace a Limón encurtido (receta B) desde el salmón.
  8. Historial: "Cocinada 3 veces · última hace 12 días" (refuerzo de retención).
  9. Para recetas `web`: resumen + botón "Abrir original".
- **Estados**: cargando (esqueleto); error (receta no encontrada: "Esta receta ya no existe" + "Volver"); offline (completa; acciones de escritura deshabilitadas: favorita, editar, borrar con aviso "Necesitas conexión").

### 4.5 Modo cocina
Pantalla inmersiva para manos sucias. Se entra con "Cocinar". Mantiene la pantalla activa (**Screen Wake Lock API**, se re-solicita al volver a la pestaña; indicador "Pantalla activa" con icono, y fallback con aviso si el navegador no lo soporta: "Tu navegador puede apagar la pantalla; ajusta el tiempo de bloqueo").

Estructura (un solo paso por pantalla, orientación vertical, también válido en horizontal):
- **Cabecera mínima** (arriba, 48): "X" cerrar (con confirmación solo si queda un paso por hacer: hoja "¿Salir? Seguirás donde lo dejaste"), "Paso 3 de 5" y barra de progreso 4 px, botón "Ingredientes" (icono lista) que abre hoja inferior con ingredientes grandes y casillas.
- **Paso 0**: "Antes de empezar": ingredientes con casillas de fila entera (56) y avisos de tiempo de espera ("Esta receta necesita 1 día de escurrir; no estará lista hoy").
- **Paso actual**: texto 28-34 sp, peso 600, centrado verticalmente, máximo contraste. Números relevantes (tiempos, temperaturas, cantidades) en negrita y color `primary` (pero con negrita: no solo color). Si el paso contiene un tiempo ("10 min", "unos 20 min"), se detecta y aparece un **chip de temporizador**: "Poner 10 min" (alto 72).
- **Controles en la zona del pulgar** (barra inferior de 2 botones, alto 72): "Anterior" (secundario, 1/3 del ancho) y **"Siguiente"** (primario, 2/3). Además: tocar en la mitad derecha del texto = siguiente, mitad izquierda = anterior (zona amplia; se puede desactivar en Perfil por si se activa sin querer). Deslizar horizontalmente también cambia de paso (gesto amplio, no preciso).
- **Temporizadores**: múltiples simultáneos (hasta 3), visibles en una tira fija bajo la cabecera: nombre del paso + cuenta atrás grande (24 sp) + botones "+1 min" y "Parar" (alto 56). Al terminar: vibración + sonido + banner a pantalla completa "Tiempo cumplido" con botón gigante "Vale". Aviso honesto: en PWA las alarmas pueden fallar con la app en segundo plano; se muestra una nota la primera vez ("Mantén esta pantalla abierta") y no se promete notificación.
- Ajuste de tamaño de texto: botones "A-" "A+" (2 niveles) en la hoja de ingredientes/ajustes, recordado.
- Último paso: pantalla final "¡Listo!" con botón principal **"He cocinado esto"** (registra `cook_log`), opcional valoración de 1-5 estrellas con botones grandes (48 cada una, omisible) y "Anotar un cambio" (notas). Después vuelve a Hoy con toast "Registrado: no te la propondremos pronto".
- Atajos teclado en web PC: flechas izq/dcha y espacio.
- Estados: sin pasos (receta incompleta): mensaje "Esta receta aún no tiene pasos" + botón "Completar ahora"; offline: totalmente funcional (lee de caché); el registro de "He cocinado esto" requiere red (ver 8).

### 4.6 Crear / editar receta
- **Acción principal**: "Guardar" (barra inferior fija, 56). "Cancelar" arriba izquierda.
- Estructura en un formulario de una columna, con secciones colapsables para reducir la longitud: 
  1. Título (obligatorio).
  2. Momento (chips multiselección) y Etiquetas (chips con emoji, multiselección).
  3. Tiempo: campo numérico en minutos con botones +/− 5 y chips rápidos 15/30/45/60; nota de espera ("+ 1 día escurrir") opcional.
  4. Raciones (texto breve).
  5. Ingredientes: lista de filas editables; cada fila: campo de texto libre "400 g garbanzos cocidos" (se rellena `raw`; el `name` se sugiere automáticamente y es editable en un segundo nivel "Detalles"), botón borrar fila 48, arrastrar para reordenar con **botones subir/bajar** (alternativa a arrastre: accesibilidad), "Añadir ingrediente" al pie. Admite **pegar varias líneas** que se convierten en filas. Agrupar ("Añadir grupo").
  6. Pasos: filas multilínea numeradas, añadir/borrar/mover con botones; "Añadir paso".
  7. Notas, enlace fuente, pregunta abierta.
  8. Estado: interruptor "Está completa" (si se desactiva, queda `draft`). Se sugiere activarlo cuando hay ≥ 1 ingrediente y ≥ 1 paso.
- Ayudas de completitud: indicador "Faltan: pasos, cantidades" (cuenta) en la parte superior; las secciones incompletas muestran punto ámbar.
- Autoguardado de borrador local cada pocos segundos; al reabrir tras un cierre, aviso "Recuperamos lo que estabas escribiendo".
- Teclado: la barra de "Guardar" se queda visible encima del teclado.
- **Estados**: guardando (botón con spinner, campos bloqueados); error de red/servidor: banner no destructivo "No se pudo guardar. Tus cambios siguen aquí" con "Reintentar"; validación: error junto al campo con texto y icono, foco al primer error; salir con cambios sin guardar: hoja "¿Descartar cambios?" con botones "Seguir editando" (primario) y "Descartar" (peligro); borrar receta: hoja de confirmación con toast "Deshacer" 6 s (borrado diferido); **offline: formulario en modo lectura** con banner "Sin conexión: no se puede editar", y botón Guardar deshabilitado (el texto escrito se conserva localmente por si vuelve la red).

### 4.7 Añadir: inspiración IA y captura por texto/URL
Pestaña con tres tarjetas grandes táctiles (cada una un modo), ordenadas por frecuencia esperada:

1. **Pegar texto o enlace** (acción más frecuente): un campo grande que acepta cualquiera de los dos; detecta si es URL. Botón primario "Convertir en receta".
2. **Inspírame**: campo "¿Qué te apetece?" (500 caracteres, contador), chips de restricciones (⚡ ≤ 30 min, 💪, 🥗, ingredientes disponibles) y botón "Inventar una receta".
3. **Escribir a mano**: abre el formulario vacío.

Cabecera: indicador de **cupo IA restante** ("Te quedan 7 de 10 hoy") con barra fina; si es 0 el botón principal se deshabilita con motivo y hora de reinicio.

Importar por URL con JSON-LD cuesta 0 de cupo; el texto lo explica ("Los enlaces de la mayoría de webs de recetas no gastan cupo"), pero solo se confirma al responder (`usage`).

**Carga** (3-10 s): pantalla con progreso indeterminado y mensajes por fases ("Leyendo la página...", "Ordenando ingredientes..."), botón "Cancelar". No bloquear la navegación: si se sale, la petición se cancela.

**Revisión de borrador IA** (pantalla clave, evita guardar basura):
- Banner fijo: "Borrador generado por IA. Revísalo antes de guardar." (icono chispa, color de aviso).
- Es el mismo formulario de edición con **diferencias resaltadas**: campos que la IA rellenó llevan un marcador sutil y la etiqueta "añadido por la IA" en ingredientes y pasos (`added_by_ai`), alineado con la convención "(añadido)" del recetario. Campos vacíos (la IA no inventa) se marcan "Sin datos: complétalo".
- Para importación de URL: vista previa con la fuente y enlace "Comparar con la web".
- Barra inferior con **"Guardar como borrador"** (primario) y "Descartar" (texto). Un segundo interruptor "Ya la he revisado: marcar como completa" (apagado por defecto), que al activarse guarda como `completed` en lugar de `ai_draft`.
- Botón "Pedir otra" (solo en Inspírame) consume cupo; se avisa antes.
- **Errores** (mapeados a los códigos del endpoint):
  - 429 límite diario/mensual: "Has llegado al límite de hoy. Vuelve mañana o escribe la receta a mano" con botón "Escribir a mano"; si es el tope mensual: mensaje distinto.
  - 422 sin receta en la página: "No encontramos una receta en ese enlace. Prueba a pegar el texto" con botón "Pegar texto".
  - 400 entrada inválida: mensaje junto al campo (URL no válida, texto demasiado largo con contador).
  - 502 fallo del modelo: "No hemos podido generarla. No se ha gastado tu cupo" + "Reintentar".
  - 401 sesión caducada: ir a login conservando el texto escrito.
  - Offline: toda la pestaña muestra "La IA necesita conexión"; "Escribir a mano" sigue disponible pero guardará al volver la red (ver 8); el texto pegado se conserva.
- Texto de privacidad breve bajo el botón: "El texto o enlace se envía a la IA para convertirlo en receta."

### 4.8 Perfil / objetivos
- **Acción principal**: ninguna destructiva; los cambios se autoguardan. Evitamos un botón "Guardar" y sus errores (toast "Guardado").
- Estructura:
  1. Sección **Objetivos activos**: tarjetas-interruptor (alto 64) con icono y explicación breve: "Entreno" (más proteína+carbohidrato), "Perder grasa" (ligero y saciante), "Media maratón" (carbohidrato antes de tiradas, ligero en descanso). Multiselección. Texto de ayuda "Lo que eliges cambia qué recetas te proponemos".
  2. **Días de entreno**: 7 chips (L M X J V S D) alto 48, multiselección; interruptor opcional "Marcar día de tirada larga" (si aplica al motor; selector de un día).
  3. **Alergias e ingredientes a evitar**: campo de texto + "Añadir" con chips quitables; sugerencias: marisco, frutos secos, gluten, lactosa, huevo. Nota: "Se excluyen recetas que los contengan en el nombre del ingrediente; revisa tú siempre las etiquetas" (no es una garantía médica).
  4. Preferencias: número de propuestas en Hoy (1/2/3), tema (Sistema/Claro/Oscuro), tamaño de texto en modo cocina, "Tocar el lado de la pantalla para cambiar de paso" (sí/no).
  5. Datos: "Exportar mis recetas (JSON)", "Recetas por completar (11)", "Instalar en pantalla de inicio", "Cerrar sesión".
  6. Pie: versión y estado de sincronización ("Última sincronización: hace 2 min").
- **Estados**: vacío (sin objetivos: texto "Sin objetivos: te proponemos recetas variadas"); cargando: esqueleto; error al guardar: toast con "Reintentar" y el control vuelve a su valor anterior; offline: campos deshabilitados con banner "Sin conexión: no se pueden cambiar tus ajustes" (la lectura funciona).
- Límite (decisión): no se piden peso, edad ni macros; evita fricción y mantiene el MVP honesto.

### 4.9 Menú semanal
- **Acción principal**: "Lista de la compra" (barra inferior fija).
- Estructura: cabecera con semana ("Semana del 30 nov – 6 dic"), flechas semana anterior/siguiente (48), "Esta semana" para volver. Lista vertical de **7 tarjetas de día** (hoy resaltado y desplazado a la vista); cada día muestra dos filas: **Comida** y **Cena**, alto 64, cada fila totalmente táctil: si hay receta, título + tiempo + etiquetas pequeñas + icono de "batch" si procede; si no, "+ Añadir" en tono de texto secundario. Marca de día de entreno (💪) en la cabecera del día según el perfil.
- Al tocar una fila vacía o ocupada: **hoja inferior** con 3 botones grandes: "Sugerirme una" (usa el motor con contexto de ese día/slot, muestra 1 propuesta con "Otra" y "Poner aquí"), "Elegir de mis recetas" (lista con búsqueda, abierta), "Vaciar" (si hay).
- Apoyo batch/congela: cuando se asigna una receta 🍱 o ❄️, toast "Es batch: cocina doble y congela. ¿Repetirla otro día?" con botón "Repetir en..." (selector de día).
- Avisos de planificación: receta con espera larga (`time_note` con "+ 1 día") muestra icono de reloj y aviso "Empieza el día anterior".
- Sin interacciones de arrastrar y soltar (accesibilidad y manos sucias): mover entre días con "Mover a..." en la hoja.
- **Lista de la compra** (pantalla apilada): título con "Menú de 7 días"; ingredientes agrupados por nombre (cantidad sumada si las unidades son compatibles, resto como lista; cada línea muestra de qué recetas viene en texto secundario); fila entera táctil (56) con casilla; los comprados bajan al final con tachado y color atenuado (tachado + icono check, no solo color); botones: "Quitar comprados", "Compartir lista" (texto por la hoja de compartir del sistema) y "Copiar". Secciones por categoría fuera del MVP. Los checks se guardan localmente y **funcionan sin conexión** (el supermercado tiene mala cobertura).
- **Estados**: semana vacía "Todavía no has planificado esta semana" con botón "Rellenar con sugerencias" (confirma, no es automático); cargando: esqueletos; error: banner con reintento; offline: se ve el menú y la lista (caché), no se edita (celdas con candado y aviso), pero la lista de la compra (marcar comprados) sí; sin recetas asignadas: lista vacía con texto "Añade recetas al menú para generar la lista"; ingredientes sin cantidad ("sal, aceite"): se agrupan en "Despensa: revisa lo que tienes" colapsada por defecto (ingredientes básicos de `pantry-staples`).

## 5. Estados transversales

### 5.1 Carga
- Esqueleto con la forma final (tarjetas) en lugar de spinner a pantalla completa; animación de brillo suave, desactivada con "reducir movimiento".
- Spinner solo en botones y acciones puntuales (guardar, enviar).
- Si tarda > 8 s: mensaje "Tarda más de lo normal..." con "Reintentar".

### 5.2 Vacío
Cada vacío: icono simple, frase corta y **una** acción: ver 4.x. Tono práctico, sin humor forzado.

### 5.3 Error
- Siempre: qué ha pasado, qué se conserva, qué hacer. Banner inline (no alertas modales) con acción "Reintentar" de 48. Error de red genérico: "No hay conexión o el servidor no responde. Tus datos están a salvo."
- Errores de validación junto al campo, con icono y texto; foco programático al primero.
- Errores nunca solo en rojo.

### 5.4 Offline (solo lectura)
Principio: **avisar de lo que no se puede hacer antes de que se intente**, no después.
- Indicador persistente fino bajo la cabecera: icono nube tachada + "Sin conexión: puedes leer tus recetas" (fondo `warning`, 36 de alto). Al volver la red: banner "Conexión recuperada" 3 s.
- Funciona: Hoy (recomendación local con caché), biblioteca (búsqueda y filtros), detalle, modo cocina (completo, incluidos temporizadores), menú y lista de la compra (lectura y marcar comprados local).
- No funciona (botón visible pero deshabilitado, con un texto de motivo debajo o al tocar: toast "Necesitas conexión para esto"): crear/editar/borrar, favorita, guardar perfil, IA y captura, asignar menú, registrar "He cocinado esto".
- **Propuesta a validar con tech-architect (no está en el supuesto "offline solo lectura")**: guardar `cook_log` offline en una cola local mínima (una sola operación, sin conflictos posibles) y enviarla al volver la red; sin esto, cocinar sin wifi no deja huella y las recomendaciones se vuelven repetitivas. Si se rechaza, el modo cocina muestra al final "No se ha registrado (sin conexión)" con botón "Registrar al volver la red" que reintenta mientras la pestaña siga abierta.
- Primera carga sin datos en caché y sin red: pantalla "Abre la app con conexión una vez para guardar tus recetas".
- Caché desactualizada: "Última sincronización: hace 3 días" visible en Perfil.

## 6. Accesibilidad

- **Contraste**: texto >= 4.5:1, texto grande y bordes de campos >= 3:1; verificado en claro y oscuro (sección 3.2). Texto sobre fondos de color de chips siempre `text`.
- **Tamaños táctiles**: >= 48 px (cumple HIG 44 y Material 48), 56-72 en acciones principales y modo cocina; separación >= 8 px.
- **Texto escalable**: unidades relativas (sp/rem), diseño que soporta 200 % sin truncar contenido crítico (títulos admiten 2-3 líneas; barras inferiores pasan a icono + etiqueta apilada).
- **Etiquetas accesibles**: todo icono o botón sin texto tiene `accessibilityLabel`/`aria-label` en español ("Marcar como favorita", "Quitar filtro Entreno", "Siguiente paso, 3 de 5"); chips de etiqueta se leen como "Entreno" (el emoji se oculta del lector: `aria-hidden` en el emoji y texto presente); estados dichos explícitamente ("Seleccionado", "Comprado", "Por completar").
- **Roles y estados**: casillas con `role=checkbox` y `aria-checked`; chips de filtro `role=button` con `aria-pressed`; pestañas con `aria-selected`; hojas inferiores con foco atrapado y `aria-modal`; cambios dinámicos (nuevas propuestas, "otra", errores, toasts, temporizador al terminar) en regiones `aria-live` (polite; el fin del temporizador, assertive).
- **Orden de foco y teclado** (web PC): orden lógico, anillo de foco visible 3 px, atajos en modo cocina, Esc cierra hojas, sin trampas de teclado.
- **Lector de pantalla**: tarjeta de propuesta se lee como un bloque: "Salmón con tomate... 25 minutos. Etiquetas: Entreno, Dieta, Rápida. Por qué: ..., botones Cocinar y Ver receta".
- **Movimiento**: respetar "reducir movimiento" (sin animaciones de transición > 200 ms, sin esqueleto animado). Sin parpadeos.
- **Color no único**: estados con icono + texto (borrador, hecho, offline, error).
- **Gestos**: todo gesto (deslizar paso, tocar lateral) tiene alternativa de botón visible. Sin pulsación larga como única vía. Sin arrastrar para reordenar sin alternativa de botones.
- **Alternativas al toque**: el modo cocina permite avanzar con teclado (Bluetooth) y, a futuro, voz (fuera del MVP; el sistema operativo ya permite control por voz sobre botones etiquetados).
- **Daltonismo**: colores de chips distinguibles por texto; no se usa rojo/verde como única diferencia.
- **Sensibilidad y salud**: las alergias son una ayuda; texto de descargo breve (4.8).
- **Idioma**: `lang="es"` en el documento; el contenido del usuario puede estar en otro idioma sin afectar (atributo por receta opcional más adelante).

## 7. Diseño para uso con una mano y manos sucias (resumen de decisiones)

| Decisión | Beneficio |
|---|---|
| Barra de pestañas inferior; acción principal anclada abajo; búsqueda y filtros abajo | Todo al alcance del pulgar |
| Hojas inferiores en vez de modales centrados o menús desplegables | Alcanzables; cierre arrastrando o con botón "Cerrar" abajo |
| Modo cocina: un paso por pantalla, texto 28-34 sp, "Siguiente" = 2/3 del ancho, zonas laterales táctiles | Se puede avanzar con el nudillo o el dorso de la mano |
| Pantalla siempre activa (Wake Lock) y temporizadores integrados | No hay que desbloquear con manos manchadas |
| Cero confirmaciones que exijan teclear; "Deshacer" en vez de "¿Seguro?" cuando es reversible | Menos toques, menos errores |
| Casillas con fila entera táctil (56) en ingredientes y compra | Margen de error amplio |
| Sin drag & drop, sin pellizcar, sin pulsación larga obligatoria | Funciona con dedos húmedos o con guante de cocina |
| Alto contraste y opción de aumentar texto en modo cocina | Legible a 50-70 cm, con vapor o poca luz |
| Preferencia "tocar el lado de la pantalla" desactivable | Evita avances accidentales |
| Evitar superposición de toasts sobre botones de acción | No se tapa la acción principal |

## 8. Web y PC (adaptación, no al revés)
- Móvil primero; en anchos >= 768 px: navegación inferior pasa a **barra lateral izquierda** (iconos + texto), contenido en columna central de 720 px máx. (Hoy, Detalle) o cuadrícula de 2-3 columnas (Biblioteca); hojas inferiores pasan a paneles laterales o diálogos centrados.
- Edición de recetas más cómoda en PC (formulario a doble columna: datos a la izquierda, ingredientes/pasos a la derecha); atajos de teclado; ratón con hover/focus visibles.
- Modo cocina en tablet horizontal: pasos a la izquierda (texto grande) y ingredientes fijos a la derecha.
- PWA: `display: standalone`, `theme-color` por tema, iconos maskable, pantalla de carga con color de fondo (sin parpadeo blanco en modo oscuro), `viewport-fit=cover` y respetar safe areas.

## 9. Microcopy clave (español, tono directo)
- Botones: "Cocinar esta", "Otra propuesta", "Ver receta", "Siguiente", "Anterior", "He cocinado esto", "Guardar", "Guardar como borrador", "Convertir en receta", "Inventar una receta", "Lista de la compra".
- Por qué: plantillas compuestas con señales reales: "Hoy entrenas", "Es ligera y saciante", "Hace 12 días que no la haces", "Nunca la has cocinado", "Se hace en 25 min", "Receta incompleta".
- Borrador: "Por completar" / "Revisar (IA)" / "Receta incompleta: las recomendaremos menos hasta que la completes."
- Offline: "Sin conexión: puedes leer tus recetas."
- Todo vía `t('clave')` en `i18n/es.json` (regla de arquitectura).

## 10. Criterios de aceptación de diseño (para qa y dev)
1. Todas las acciones principales están a ≤ 1 toque desde Hoy salvo editar (≤ 2).
2. Todo elemento táctil ≥ 48 px (≥ 72 en modo cocina) y separación ≥ 8 px.
3. Modo cocina: pantalla activa, texto ≥ 28 sp, funciona offline, avanzar con un toque a ≥ 50 % del ancho.
4. Cada propuesta de Hoy muestra su "por qué" y su insignia de borrador cuando corresponde.
5. Contraste AA en ambos temas; funciona con texto al 200 %.
6. Cada pantalla tiene sus estados vacío, cargando, error y offline definidos aquí.
7. Ningún texto de UI hardcodeado.

## 11. Fuera de alcance / nota sobre paywall
- **Sin paywall ni pantallas de planes** (uso personal). Si más adelante se monetiza (requiere GO del market-researcher y UI en inglés), los puntos de enganche ya previstos serían: cupo de IA (4.7), menú semanal y límite de recetas; este documento deberá ampliarse con paywall y onboarding orientado a conversión en ese momento.
- No incluidos: macros, fotos con IA, voz, notificaciones push, social, multiusuario, categorías de la lista de la compra, edición offline.

## 12. Riesgos de diseño y preguntas abiertas
1. **Magic link en iOS PWA**: el enlace del correo suele abrirse en Safari y no en la PWA instalada (sesión separada). Mitigación: tras iniciar sesión en Safari, instrucciones de instalación y, si es necesario, código de un solo uso de 6 dígitos como alternativa al enlace (consultar a tech-architect/Supabase OTP).
2. **Wake Lock**: soporte en iOS 16.4+; si falla, aviso y recomendación al usuario.
3. **Temporizadores en segundo plano** en PWA: no fiables; se avisa y se mantiene la pantalla abierta.
4. **Emoji de etiquetas** cambian de aspecto según plataforma; mitigado porque siempre van con texto. Opcional: set SVG propio más adelante.
5. Validar con el usuario: (a) ¿aceptas que `cook_log` se guarde en cola local offline (5.4)?; (b) ¿3 propuestas por defecto o 1?; (c) ¿temporizadores en MVP o semana 5? (recomendado: sí, es lo que más se echa en falta con las manos ocupadas, pero si el plazo aprieta, se sacrifica antes que el menú semanal... decisión del product-lead).
6. Recomendación al product-lead de recorte si hace falta: mantener Hoy, Biblioteca, Detalle y Modo cocina como núcleo; el menú semanal puede simplificarse a "elegir recetas + lista de la compra" sin sugerencias automáticas.
