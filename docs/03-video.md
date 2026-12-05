# Video: «Los 33 agentes autoevolutivos de Pay Mex»

Este documento describe el video explicativo de 2 minutos (117.1 s, 1920×1080, 30 fps, con voz en off TTS). El video se genera con código a partir de la app real.

- **Reproductor en el navegador:** `/video.html` (en producción: `https://pay-mex-tendencias.vercel.app/video.html`).
- **Archivo renderizado:** `video/pay-mex-33-agentes.mp4`, con los subtítulos en `video/pay-mex-33-agentes.srt`.
- **Código:** `src/video/`. La línea de tiempo está en `timeline.ts`, las cifras en `facts.ts`, las escenas en `Scenes.tsx`, el grafo en `AgentGraph.tsx` y los estilos en `video.css`.
- **Pruebas:** `src/video/video.test.ts`. Verifican la duración, los subtítulos y el SRT. También verifican que cada cifra coincida con los módulos de dominio.

## 1. Principios de producción

1. **Interfaz real.** Cada toma de la app es una captura real de `docs/screenshots/`, animada con zoom lento (Ken Burns). El texto en pantalla dice «interfaz real».
2. **Datos DEMO.** Todas las cifras salen de `buildFacts()`. Esa función llama a los mismos módulos de dominio que la app: `opportunityFor`, `compareSuppliers`, `computeLandedCost`, `unitEconomics`, `backtest`, `rankCreators` y `SHIPMENT_STAGES`. Ninguna cifra está escrita a mano. Una etiqueta fija en pantalla dice «Interfaz real · datos DEMO».
3. **Agentes reales.** El grafo dibuja los 33 agentes de `src/data/agents.ts`, con sus IDs, capas y conexiones reales.
4. **Determinista.** Cada cuadro depende solo de su número. Por eso el render da siempre el mismo resultado.
5. **Sin inventar marca.** El video nunca dibuja un isotipo. Ver la sección 7.

## 2. Dirección de arte

| Uso | Color |
|---|---|
| Fondo del dashboard | `#0B0F19` / `#111827` |
| Acento IA (cian) | `#06B6D4` |
| Acento IA (morado) | `#8B5CF6` |
| Acento éxito (verde esmeralda) | `#10B981` |
| Vista móvil: fondo | `#FFFFFF` |
| Vista móvil: verde institucional | `#065F46` |
| Vista móvil: texto | `#111827` |
| Etiqueta DEMO / estado «en curso» | ámbar `#F59E0B` / `#FCD34D` |

- **Tipografía:** Inter (o la sans del sistema) para la interfaz y los subtítulos; monoespaciada del sistema para los IDs de agentes y las cifras.
- **Composición:** la pantalla se divide en dos o tres planos. Al frente va un teléfono blanco/esmeralda o una tarjeta. Al centro va el grafo. Atrás va una captura real enmarcada con brillo cian.
- **Movimiento:**
  - Cambio de escena: fundido de 0.45 s.
  - Entrada de elementos: 0.5 s con *ease-out*, desplazándose 30 px hacia arriba.
  - Capturas: zoom de 1.00 a 1.12 durante la toma.
  - Grafo: pulsos de luz que recorren las conexiones activas; las capas se encienden en secuencia.
- **Subtítulos:** van abajo y al centro, con texto blanco de 34 px sobre una banda oscura. Cambian frase por frase.
- **Encabezado fijo:** marca arriba a la izquierda, título y capas arriba al centro, «Interfaz real · datos DEMO» arriba a la derecha y barra de progreso abajo.

## 3. Guion final con tiempos

Cada escena dura lo que dura su locución real: la suma de sus frases TTS medidas, 0.25 s de silencio entre frases y 1.0 s de respiro al inicio y al final de la escena. Cada subtítulo aparece justo cuando empieza su frase. Sin locución medida, la línea de tiempo calcula 15 caracteres por segundo.

### Escena 1 — 0:00–0:19 · «La neta de hacer negocio hoy» · Núcleo AG-00

**Voz en off:**
«Te voy a decir la neta. Cuando un producto se hace viral, miles preguntan lo mismo: ¿cuánto cuesta y dónde lo compro? Si tú lo quieres vender, te topas con pared: traerlo de China sin que te vean la cara ni te ahogue el papeleo. Para eso está el cerebro de Pay Mex.»

**Visual y animación UI:**
- **Izquierda:** teléfono con un feed ilustrativo. Muestra el producto héroe (Mini licuadora portátil USB-C), el caption real del creador DEMO y comentarios reales del dataset DEMO. Los comentarios de intención de compra se resaltan en verde. Debajo va la nota «Ilustración con publicaciones y comentarios ficticios de la demo».
- **Derecha:** primero entra la marca. Después se abre el dashboard real (captura 01). Al final se enciende el botón «▶ Ejecutar», y un anillo que pulsa muestra «33 agentes · 6 capas».

### Escena 2 — 0:19–0:43 · «Los sabuesos digitales» · Capas A y B · AG-01 a AG-14

**Voz en off:**
«Son 33 agentes en seis capas. Las capas A y B son los sabuesos: leen redes y marketplaces por APIs autorizadas. No les importan los seguidores; buscan intención de compra real, como cuando alguien pregunta dónde lo compra o pide el link. Con eso, cada producto recibe un Opportunity Score que te explica el porqué.»

**Visual y animación UI:**
- El grafo de 33 nodos entra a pantalla completa. La capa A (AG-01 a AG-08) se enciende y luego la capa B (AG-09 a AG-14). Al lado aparece el conteo de agentes por capa.
- Corte a la captura real de Influencers (22). Encima aparecen dos tarjetas:
  - el creador #1 del ranking (`@demo_cocina_rapida`, score 82) con su porcentaje de comentarios de alta intención;
  - chips de comentarios clasificados: intención, pregunta, objeción y elogio.
- Corte a la captura del Radar (20). Las barras de los pesos reales del Opportunity Score se llenan en orden. Los pesos son `DEFAULT_WEIGHTS` y suman 100.

### Escena 3 — 0:43–1:02 · «Directo a la fábrica» · Capas C y D · AG-15 a AG-25

**Voz en off:**
«Luego entran los agentes de proveedores. Buscan fábricas en China, Hong Kong, Vietnam, India y Bangladesh, revisan su evidencia y las comparan por costo total puesto en México, no por el precio más bajo. Ellos preparan la cotización; tú la apruebas antes de que salga.»

**Visual y animación UI:**
- En el grafo se encienden las capas C y D. Pulsan AG-21 (descubrimiento de proveedores), AG-22 (verificación y KYC), AG-23 (precio y MOQ) y AG-25 (costo puesto).
- Chips de los países de origen del dataset DEMO.
- Captura real de Proveedores (24b). Encima aparece una tarjeta opaca del producto con datos de `buildFacts()`:
  - score 57;
  - proveedor ganador: China, EXW, US$4.20, MOQ 1,000;
  - costo puesto estimado: $230.62 MXN por pieza;
  - margen bruto estimado: 41 %.
- Insignia «RFQ: requiere aprobación humana».

### Escena 4 — 1:02–1:24 · «El escudo contra la burocracia» · AG-25 · Capa E · AG-31

**Voz en off:**
«Y lo que a todos nos da miedo: la aduana. El AG-25 te desglosa IGI, DTA, IVA, flete y despacho antes de que compres, con los supuestos a la vista. Tu agente aduanal confirma la fracción, y cada etapa del envío queda con evidencia y con un responsable. Sin sorpresas escondidas.»

**Visual y animación UI:**
- **Izquierda:** teléfono blanco/esmeralda con la pantalla «Despacho / Aduana». Las 8 líneas del costo puesto aparecen una por una:
  - valor de la mercancía;
  - fletes, seguro y origen;
  - IGI;
  - DTA;
  - IVA de importación;
  - agente aduanal y maniobras;
  - transporte nacional y última milla;
  - pago, divisa y contingencia.
- Al final, el teléfono muestra el total de $230,620 MXN ($230.62 por pieza, estimado). Debajo dice: «Calculado por AG-25 con supuestos visibles. La fracción arancelaria la confirma tu agente aduanal».
- **Centro:** grafo con las capas E y F encendidas.
- **Derecha:** captura real de Pagos y logística (27b). Debajo, el tracker de las 9 etapas reales de `SHIPMENT_STAGES`. Las etapas cumplidas se marcan «✓ evidencia» en verde. La etapa actual aparece «en curso» en ámbar y las demás «pendiente».

### Escena 5 — 1:24–1:45 · «Un cerebro que aprende» · Capa F · AG-32

**Voz en off:**
«¿Por qué autoevolutivo? Porque el AG-32 compara cada predicción con lo que de verdad pasó. Si el mercado cambia, entrena un modelo candidato aparte y lo prueba con datos que nunca vio. Una persona lo aprueba, y si algo falla, regresa a la versión anterior con un clic.»

**Visual y animación UI:**
- Grafo con la capa F y el núcleo encendidos.
- Captura real de Aprendizaje (28b).
- Chips del ciclo, que se encienden en orden: Registrar, Medir error, Drift, Entrenar aislado, Backtest, Aprobación humana, Despliegue y Rollback.
- Tarjeta del backtest fuera de muestra con cifras reales del módulo `governance`:
  - Brier 0.251 → 0.156 (menor es mejor);
  - PR-AUC 0.713 → 0.932.
- Cierre de la escena con la ilustración de entrega: cajas que llegan y un teléfono en «Mis pedidos» con «✓ Entregado · Etapa 9 de 9». La toma lleva la nota «Ilustración».

### Escena 6 — 1:45–1:57 · «Tú decides» · Pay Mex

**Voz en off:**
«Así de simple. La demanda ya está en la calle. Los agentes hacen la chamba pesada; tú decides. Pay Mex: el mundo conectado en tus manos.»

**Visual y animación UI:**
- Fondo claro y limpio con la marca al centro.
- Teléfono blanco/esmeralda con el texto de la usuaria: «Compra barato. Haz lana con PayMex BTC. Aquí el mexicano no compra caro: vende en mayoreo.»
- Línea final: «Pay Mex: el mundo conectado en tus manos.»
- Nota legal: «Interfaz real · cifras y perfiles DEMO · Pay Mex no es banco ni custodia fondos.»

## 4. Cambios respecto al prompt original y por qué

El prompt pedía mostrar «la interfaz real del sistema». El guion se ajustó para que el video no diga nada que la app no haga ni muestre cifras que la app no calcula.

| Prompt original | Video | Motivo |
|---|---|---|
| «73 influencers», «2.3 millones de mexicanos», mapa de calor geolocalizado | Se eliminaron. El gancho habla de «miles preguntan lo mismo» y muestra comentarios DEMO reales. | Ninguna de esas cifras existe en los datos. La app no geolocaliza audiencias. |
| Licuadora con score 62, $195, margen 37 %, MOQ 300 | Score 57, $230.62 por pieza, margen 41 %, MOQ 1,000 | Son las cifras que calcula la app para ese producto. |
| Precisión 0.78 y `trend-v1.4` | Brier 0.251 → 0.156 y PR-AUC 0.713 → 0.932 del backtest | Son las métricas reales del módulo de gobernanza. |
| AG-20 Asia Supplier Discovery, AG-21 KYC, AG-22 Price & MOQ, AG-23 Quality, AG-24 Landed Cost, AG-25 Logistics | AG-21, AG-22, AG-23, AG-24, AG-25 y AG-26 respectivamente | En `src/data/agents.ts` los IDs están corridos en uno respecto al prompt. |
| «AG-10 Niche Discovery» | Capa B completa (AG-09 a AG-14) | Ese agente no existe. AG-10 es Influencer Quality Analyst. |
| Capa C = sourcing en Asia; capa D = aduanas | Capas C y D = producto y proveedores; AG-25 = costo puesto; capa E = logística y comercio; capa F = cumplimiento y aprendizaje | Es la asignación real de capas. |
| «Negocian el precio», «arman los pedimentos», «dejan todo en regla», «cero dolores de cabeza» | «Preparan la cotización; tú la apruebas», «tu agente aduanal confirma la fracción», «sin sorpresas escondidas» | La app no negocia ni presenta pedimentos. Toda RFQ pasa por aprobación humana, y la fracción la confirma un agente aduanal con patente. |
| «Escanean en tiempo real», «mientras duermes» | «Leen redes y marketplaces por APIs autorizadas» | Los conectores requieren credenciales. Sin ellas, la app usa datos DEMO. |
| «El cerebro ajusta sus propios algoritmos» | «Entrena un candidato aparte, lo prueba fuera de muestra, una persona lo aprueba y hay rollback» | Así funciona AG-32: mejora controlada, no autoajuste sin supervisión. |
| Grafo neuronal 3D | Proyección 2D del mismo grafo | En 1080p los 33 IDs se leen mejor en 2D. El grafo 3D interactivo sigue en la app, pestaña «Agentes». |
| «Haz lana con PayMex BTC» | Se conserva como texto de la usuaria en el teléfono de cierre | Ojo: los rieles de stablecoin y bitcoin están en la app solo como opcionales, desacoplados y sin implementar. El motor no depende de ellos. |

## 5. Prompts de B-roll para video IA (Runway Gen-3 / Kling / Sora)

Estas tomas son opcionales. Sirven para sustituir o complementar la ilustración de entrega de la escena 5 y para el cierre. Todas comparten la misma biblia visual para que se vean coherentes entre sí y con el video.

**Biblia visual común** (pegarla al inicio de cada prompt):

> Cinematic realistic footage, Mexico, contemporary. 16:9, 24 fps look, shallow depth of field, natural soft daylight with subtle teal (#06B6D4) and emerald (#10B981) color accents in practical lights and props, deep navy shadows (#0B0F19). Clean modern grade, slight film grain. No visible brand names, no logos, no text on screen, no watermarks. Ordinary, non-famous people; natural, unposed expressions.

**Toma A — Emprendedora recibe mercancía (5–6 s)**

> [Biblia visual] Medium shot inside a small, tidy home-business storefront in a Mexico City neighborhood. A Mexican woman in her early 30s, casual work clothes, receives three plain brown cardboard boxes from a delivery courier at the doorway. She signs on the courier's handheld device, smiles, and carries one box to a wooden counter. Camera: slow dolly-in from the street side, ending on her opening the box and seeing neatly packed small kitchen blenders without brand markings. Warm late-afternoon light through the door.

**Toma B — Contenedores en puerto (5–6 s)**

> [Biblia visual] Aerial drone shot at golden hour over a busy Mexican Pacific container port, similar to Manzanillo. Stacked shipping containers in muted navy, teal and white with no company logos. A gantry crane lifts one container onto a truck chassis. Camera: slow forward glide descending toward the crane, then a gentle tilt down to the truck. Calm sea and soft haze in the background.

**Toma C — Celular en la calle (4–5 s)**

> [Biblia visual] Close-up over-the-shoulder shot on a lively street market sidewalk in Guadalajara. A Mexican man in his late 20s holds a smartphone. The screen shows an abstract white-and-emerald app interface with simple cards and a green check mark, with no readable text and no logos. He taps once and nods. Background: blurred market stalls, papel picado in teal and green, passing pedestrians. Camera: handheld, subtle, rack focus from the phone to his face.

**Toma D (opcional) — Caja en el negocio, cierre (3–4 s)**

> [Biblia visual] Static wide shot of a small Mexican shop counter at dusk. An opened cardboard box sits next to a smartphone face-up showing a white screen with a green check mark. Teal neon practical light in the background. Slow push-in. No people, no text, no logos.

**Recomendaciones:**
- **Runway Gen-3:** usar la toma como *image-to-video* partiendo de un fotograma clave generado con la misma biblia. Duración de 5 s.
- **Kling:** modo profesional y *negative prompt* «text, logo, watermark, brand, distorted hands».
- **Sora:** pegar la biblia y la toma tal cual, y pedir 1080p.
- No pedir el logotipo de Pay Mex a ningún generador de video. El logo se compone encima en edición con el SVG original (sección 7).

## 6. Audio: voz en off TTS

El MP4 trae la locución completa en español de México, generada con [Piper](https://github.com/rhasspy/piper). Piper es un TTS de código abierto que corre en local: no usa API ni llaves.

- **Voz:** `es_MX-claude-high`, de las voces de Piper. Su licencia es Apache-2.0, así que se puede usar comercialmente. Se descartó `es_MX-ald-medium` porque se entendía peor en frases cortas.
- **Ritmo:** `length_scale` 0.96, un 4 % más rápido que el normal, con 0.25 s entre frases.
- **Volumen:** normalizado a −16 LUFS, con pico de −1.5 dBTP. Va en AAC estéreo a 160 kbps y 48 kHz.
- **Música:** el video no trae música de fondo.

### Pronunciación

El subtítulo muestra el texto original. El TTS recibe una versión corregida (`ttsText` en `src/video/timeline.ts`):

| Texto | Lo que lee el TTS | Motivo |
|---|---|---|
| `AG-25` | «a ge 25» | Sin el cambio decía «ag». |
| `Pay Mex` | «Pey Mex» | Sin el cambio decía «pai meks». |
| `capas A y B` | «capas: A, y B,» | Las letras se encimaban. |
| `«` `»` | se quitan | Las comillas no se leen. |

Se reescribieron dos frases del guion porque el TTS las pronunciaba mal:
- «Te la voy a decir sin rodeos» pasó a «Te voy a decir la neta».
- «como «¿dónde lo compro?» o «pasen el link»» pasó a «como cuando alguien pregunta dónde lo compra o pide el link».

También «con evidencia y responsable» pasó a «con evidencia y con un responsable», porque se oía «irresponsable».

Las 23 frases se verificaron transcribiéndolas con Whisper (modelo *small*). En el MP4 final, cada frase arranca entre 0.04 y 0.10 s después de su subtítulo.

### Cómo regenerar la voz

Los pasos van en este orden: la duración de las escenas depende del audio.

1. Instala Piper y descarga la voz (archivos `.onnx` y `.onnx.json` de `rhasspy/piper-voices`, ruta `es/es_MX/claude/high`):

```bash
pip install piper-tts
```

2. Sintetiza. Este paso escribe los WAV por frase y `src/video/voTimings.ts` con las duraciones medidas:

```bash
python scripts/voiceover.py synth --voice es_MX-claude-high.onnx --clips vo-clips --length-scale 0.96 --gap 0.25
```

3. Compila y renderiza el video sin audio (sección 8), por ejemplo a `silent.mp4`.

4. Mezcla. Este paso coloca cada clip en el segundo de su subtítulo, normaliza y agrega el audio al MP4:

```bash
python scripts/voiceover.py mix --clips vo-clips --video silent.mp4 --out video/pay-mex-33-agentes.mp4 --audio-out public/audio/pay-mex-voz.m4a
```

`--audio-out` guarda además solo el audio. El reproductor web `/video.html` lo carga y lo usa como reloj, para que la voz y los subtítulos vayan juntos.

Si cambias el guion, repite los cuatro pasos. Si las duraciones guardadas ya no cuadran con el número de frases de una escena, esa escena vuelve a calcularse con caracteres por segundo, y una prueba falla para avisarte.

Para usar una voz humana en lugar del TTS, graba cada frase por separado con el nombre que usa `synth` (`gancho-00.wav`, etc.). Los WAV deben ser mono de 16 bits. Luego ajusta `voTimings.ts` con sus duraciones, o escribe un paso que las mida, y sigue en el paso 3.

## 7. Logotipo original

No se recibió el archivo del logotipo. Por eso el video muestra solo el nombre en texto («PAY MEX / LIVING NEURAL BRAIN»), igual que el encabezado de la app. No se dibujó ningún isotipo, para no inventar ni deformar la marca.

Para usar el logo original:

1. Guarda el SVG exacto como `public/brand/paymex-logo.svg`.
2. Vuelve a compilar y a renderizar (sección 8). El video detecta el archivo y lo usa en la esquina, en el gancho y en el cierre.

## 8. Cómo renderizar

```bash
npm run build
```

```bash
npx vite preview --port 4173
```

```bash
node scripts/render-video.cjs http://localhost:4173 video/pay-mex-33-agentes.mp4
```

El script abre `video.html?render=1` en Chromium (Playwright). Captura los 3,513 cuadros y los codifica con ffmpeg (H.264, CRF 24, yuv420p, *faststart*). También escribe el `.srt` junto al MP4. Termina con código 1 si la página reporta errores.

Para revisar cuadros sueltos sin renderizar todo:

```bash
node scripts/render-video.cjs http://localhost:4173 carpeta-salida --stills 13,41.3,82.3
```
