# Agente Personal — Dashboard

Dashboard personal (portafolio, recordatorios, fechas importantes, correos y
agenda) con persistencia real del documento de estado. Servicios de
terceros, todos sin cuenta ni API key: la API pública de CoinGecko para
precios de cripto y la cotización pública de Yahoo Finance para precios de
fondos/ETFs (ver abajo). Si despliegas en Vercel, además el Supabase ya
conectado a ese proyecto para guardar el documento (ver abajo).

La app tiene dos vistas: **Dashboard** (resumen del portafolio + gráfico
general, recordatorios, fechas importantes, correos, agenda) e
**Inversiones** (gestión completa de posiciones: alta/edición/borrado,
gráficos por tipo de activo).

## Arrancar en local

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. No hace falta backend aparte: `vite.config.js`
añade un middleware de desarrollo que expone `GET/POST /api/state` y
lee/escribe directamente `data/agent-state.json` en disco.

`data/agent-state.json` está en `.gitignore` (son tus datos reales: saldos,
recordatorios, etc.). El repo trae `data/agent-state.example.json` como
referencia de la forma del documento; el fichero real se crea solo la
primera vez que guardas algo desde la UI.

## Persistencia en Vercel (opcional)

El middleware de `vite.config.js` es solo de desarrollo — un build estático
de Vercel no tiene ese servidor ni filesystem persistente entre peticiones.
Para que la app también guarde datos cuando la despliegas ahí, `api/state.js`
implementa el mismo contrato (`GET/POST /api/state`) usando el **Supabase ya
conectado al proyecto de Vercel** (excepción explícita a "nada de Supabase"
del planteamiento original: no es un servicio nuevo, es el que ya estaba
conectado desde la versión anterior).

Solo hace falta para persistencia en el deploy, no para usar la app en
local. Para activarlo:

1. En el SQL editor de Supabase, crea la tabla:

   ```sql
   create table if not exists agent_state (
     id text primary key default 'default',
     data jsonb not null,
     updated_at timestamptz not null default now()
   );
   ```

2. Confirma que el proyecto de Vercel tiene estas variables de entorno (las
   pone la integración Supabase↔Vercel automáticamente si está bien
   conectada): `SUPABASE_URL` (o `NEXT_PUBLIC_SUPABASE_URL`) y
   `SUPABASE_SERVICE_ROLE_KEY` (o `SUPABASE_ANON_KEY` /
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
3. Redeploy.

Sin la tabla o sin esas variables, `/api/state` en Vercel devuelve error
(revisa los runtime logs del deployment para ver cuál falta) y la app se
comporta como si no hubiera nada guardado — el `localStorage`/
`window.storage` sigue sin usarse en ningún caso.

## Sincronizar con Google (opcional, solo en Vercel)

Excepción explícita a "nada de integración en vivo con Gmail/Calendar" del
planteamiento original — se activó a petición expresa después de valorar
el coste (OAuth propio, credenciales de Google, una tabla nueva). Es
**solo lectura** (`gmail.readonly`, `calendar.readonly`) y **manual**: no
sincroniza sola, hace falta pulsar "Sincronizar ahora" en el dashboard, y
cada sincronización *reemplaza* por completo "Correos importantes" y
"Agenda" con lo último de tu cuenta (es un espejo puntual, no un
histórico). Solo funciona en el deploy de Vercel; en local sigue siendo
solo lectura manual/JSON como antes.

Para activarlo:

1. **Google Cloud Console** (5 min, tienes que hacerlo tú — no puedo crear
   estas credenciales por ti):
   - Crea o elige un proyecto en [console.cloud.google.com](https://console.cloud.google.com).
   - **APIs y servicios → Pantalla de consentimiento OAuth**: tipo "Externa",
     estado "Pruebas" (Testing), añádete a ti mismo como usuario de prueba.
     Ámbitos: `.../auth/gmail.readonly` y `.../auth/calendar.readonly`.
   - **APIs y servicios → Credenciales → Crear credenciales → ID de cliente
     de OAuth**, tipo "Aplicación web". En "URIs de redirección
     autorizados" añade exactamente:
     `https://agente-personal-dashboard-claude-personal-assistant.vercel.app/api/auth/google/callback`
     (el dominio de producción real del proyecto en Vercel).
   - Habilita las APIs "Gmail API" y "Google Calendar API" para el proyecto.
   - Copia el **Client ID** y el **Client Secret**.

2. En el proyecto de Vercel, añade estas variables de entorno:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REDIRECT_URI` = la misma URL exacta que registraste arriba
     (si la omites, se calcula sola a partir del dominio de la petición,
     pero fijarla evita sorpresas si el proyecto tiene varios dominios).

3. La tabla `google_tokens` en Supabase ya existe (fila única con el
   `refresh_token`, misma política de acceso que `agent_state`).

4. Redeploy. En el dashboard, sección "Sincronizar con Google" → "Conectar
   con Google" → inicias sesión y aceptas los permisos una vez.

Sin conectar, la sección solo muestra el botón de conexión y el resto de
la app sigue funcionando igual (correos/agenda vacíos o con lo que hayas
metido a mano).

## Precios en vivo de fondos/ETFs con Yahoo Finance (solo en Vercel)

Excepción explícita a "sin API fiable gratuita para fondos" del
planteamiento original — se activó a petición expresa. Usa la cotización
pública de Yahoo Finance (`query1.finance.yahoo.com`), que no pide cuenta
ni API key: nada que configurar. Autocompleta el nombre del fondo mientras
escribes y, si el resultado trae ticker (con la bolsa como sufijo, ej.
`VWCE.DE`), lo rellena y precarga un precio manual de respaldo con la
cotización actual. Con el ticker guardado, el precio se refresca en vivo
igual que con cripto — si la consulta falla o el fondo no cotiza en EUR y
no se puede convertir, cae al `manualPrice` y la UI lo marca "manual".

**Aviso**: es un endpoint público no oficial/no documentado de Yahoo, no
una API con contrato estable — puede cambiar de forma o bloquear
peticiones sin aviso. Por eso todo el flujo (`api/funds/search.js`,
`api/funds/quote.js`) está hecho para degradar sin romper nada: si Yahoo
falla, el autocompletado devuelve lista vacía y el precio se queda en
manual, exactamente como si la función no existiera.

Solo funciona en el deploy de Vercel (los proxies `api/funds/*` evitan el
bloqueo de CORS del navegador); en local (`npm run dev`) el precio de
fondos siempre es manual.

## Esquema de datos (documento único versionado)

Todo el estado vive en un solo documento, `schemaVersion: 5`:

```json
{
  "schemaVersion": 6,
  "holdings": [
    { "id": "...", "type": "fund|crypto", "name": "...",
      "symbol": "... (ticker Yahoo con sufijo de bolsa para fondos, ej. VWCE.DE)",
      "priceMode": "totalValue|perUnit", "manualPrice": "...",
      "lots": [
        { "id": "...", "date": "...", "note": "...", "units": "...", "costBasis": "..." }
      ],
      "screenshot": "data:image/...;base64,... | null" }
  ],
  "reminders": [
    { "id": "...", "content": "...", "dueAt": "...", "done": false, "createdAt": "..." }
  ],
  "importantDates": [
    { "id": "...", "label": "...", "date": "YYYY-MM-DD",
      "recurring": "once|yearly", "notes": "...", "createdAt": "..." }
  ],
  "importantEmails": [
    { "id": "...", "subject": "...", "from": "...", "snippet": "...",
      "receivedAt": "...", "link": "...", "source": "gmail", "addedAt": "..." }
  ],
  "calendarEvents": [
    { "id": "...", "title": "...", "start": "...", "end": "...",
      "location": "...", "notes": "...", "calendarName": "...", "addedAt": "..." }
  ]
}
```

**Regla fija**: si cambias esta forma (campo nuevo, renombrado o eliminado),
el cambio tiene que tocar a la vez:

1. `SCHEMA_VERSION` en `src/lib/schema.js`.
2. Los valores por defecto en `createEmptyDocument()`.
3. Las funciones de lectura/escritura de esa sección (`src/lib/storage.js`,
   `src/App.jsx`).
4. La UI que la renderiza (componente de esa sección).

Nunca uno sin los otros.

## Convenciones

- **Moneda**: toda la UI muestra euros (`Intl`/`toLocaleString` con
  `currency: "EUR"`). Los precios de cripto se piden a CoinGecko ya en
  EUR (`vs_currencies=eur`); los de fondos se convierten a EUR en el
  proxy de Yahoo Finance si el instrumento cotiza en otra divisa. No hay
  conversión de divisa en el cliente.
- **Fondos indexados**: sin `symbol` (ticker Yahoo) guardado, o si la
  consulta a Yahoo Finance falla, el precio es manual — si no conoces el
  número real de participaciones, usa `units = 1` y `manualPrice = valor
  total actual` de la posición. Con un ticker válido, el precio se
  refresca en vivo igual que cripto (ver sección de Yahoo Finance arriba).
- **Cripto**: precio en vivo vía CoinGecko (`/simple/price`, sin API key).
  Si la API falla o el símbolo no se resuelve, se usa `manualPrice` como
  respaldo y la UI lo marca con la etiqueta "manual". Símbolos no incluidos
  en el mapeo fijo (`src/lib/coingecko.js`) se resuelven vía `/search` y se
  cachean en memoria durante la sesión.
- **`lots`** son los lotes de compra de una posición (una o varias
  compras independientes, cada una con sus propias `units`/`costBasis`/
  `date`/`note`). Las unidades y el coste totales de la posición son la
  suma de todos sus lotes. Un holding sin `lots` (formato plano
  anterior, con `units`/`costBasis` a nivel de holding) se migra solo al
  cargarlo, envolviéndolo en un único lote — ver `normalizeDocument()`
  en `src/lib/schema.js`.
- **`priceMode`** decide cómo se usa el precio (en vivo o `manualPrice`):
  `"perUnit"` (cripto) lo multiplica por las unidades totales del
  holding; `"totalValue"` (fondos, por la falta de API fiable de
  participaciones reales) lo trata ya como el valor total de la
  posición, sin multiplicar — es la convención `units = 1, manualPrice =
  valor total` formalizada como campo explícito. Se deriva del `type`
  del holding, no es elegible a mano en el formulario.
- **`screenshot`** (opcional) es un pantallazo de referencia de la app de
  inversión, guardado como data URI dentro del propio holding (máx. 4 MB).
  Es solo de apoyo visual — nadie lo lee automáticamente, sigues rellenando
  el resto de campos a mano.
- **Correos y agenda**: de solo lectura en cuanto a su contenido. Se
  alimentan a mano pegando JSON en Importar/Exportar, o —si conectas
  Google (ver arriba)— con el botón "Sincronizar ahora", que trae lo
  último de Gmail y Calendar bajo demanda. En ningún caso hay
  sincronización automática en segundo plano. Sobre cada correo puedes
  "Descartarlo" (lo quita de la lista) o "Recordar más adelante" (crea un
  recordatorio con su asunto y quita el correo de la lista).
- **Importar/Exportar** acepta el documento completo o solo alguna de las 5
  secciones. Modo "Añadir" concatena con lo existente; modo "Reemplazar"
  sustituye esa sección entera.
- IDs generados con `crypto.randomUUID()` cuando está disponible, con
  fallback propio (timestamp + random) si no.

## Lo que deliberadamente NO incluye

- Ningún consejo o recomendación de inversión automatizada: solo
  monitorización y datos.
- Ninguna sincronización automática en segundo plano con Google (el sync
  es manual, bajo demanda) ni acceso de escritura a Gmail/Calendar (solo
  lectura).
- Nada de `localStorage`/`window.storage` como almacén principal: el
  estado vive en `data/agent-state.json` en disco (local) o en Supabase
  (Vercel).
