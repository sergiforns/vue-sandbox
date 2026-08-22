# Agente Personal — Dashboard

Dashboard personal (portafolio, recordatorios, fechas importantes, correos y
agenda) con persistencia en un fichero JSON real en disco. Sin servicios de
terceros más allá de la API pública de CoinGecko para precios de cripto.

## Arrancar en local

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`. No hace falta backend aparte: `vite.config.js`
añade un middleware de desarrollo que expone `GET/POST /api/state` y
lee/escribe directamente `data/agent-state.json`. Esa API solo existe en
`npm run dev` (no en `npm run build`), porque esto es una herramienta
personal para uso local, no una app desplegable con backend propio.

`data/agent-state.json` está en `.gitignore` (son tus datos reales: saldos,
recordatorios, etc.). El repo trae `data/agent-state.example.json` como
referencia de la forma del documento; el fichero real se crea solo la
primera vez que guardas algo desde la UI.

## Esquema de datos (documento único versionado)

Todo el estado vive en un solo documento, `schemaVersion: 2`:

```json
{
  "schemaVersion": 2,
  "holdings": [
    { "id": "...", "type": "fund|crypto", "name": "...", "symbol": "...",
      "units": "...", "costBasis": "...", "manualPrice": "...", "since": "..." }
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

- **Fondos indexados**: sin API fiable gratuita → precio siempre manual. Si
  no conoces el número real de participaciones, usa `units = 1` y
  `manualPrice = valor total actual` de la posición.
- **Cripto**: precio en vivo vía CoinGecko (`/simple/price`, sin API key).
  Si la API falla o el símbolo no se resuelve, se usa `manualPrice` como
  respaldo y la UI lo marca con la etiqueta "manual". Símbolos no incluidos
  en el mapeo fijo (`src/lib/coingecko.js`) se resuelven vía `/search` y se
  cachean en memoria durante la sesión.
- **`costBasis`** es el coste total invertido en esa posición (no por
  unidad). El valor de la posición es siempre `units * precio_por_unidad`.
- **Correos y agenda son de solo lectura**: no hay integración en vivo con
  Gmail/Google Calendar (requeriría OAuth y backend propio). Se alimentan a
  mano o pegando JSON en el panel de Importar/Exportar.
- **Importar/Exportar** acepta el documento completo o solo alguna de las 5
  secciones. Modo "Añadir" concatena con lo existente; modo "Reemplazar"
  sustituye esa sección entera.
- IDs generados con `crypto.randomUUID()` cuando está disponible, con
  fallback propio (timestamp + random) si no.

## Lo que deliberadamente NO incluye

- Ninguna base de datos ni servicio externo nuevo (solo CoinGecko, público
  y sin key).
- Ningún consejo o recomendación de inversión automatizada: solo
  monitorización y datos.
- Ninguna integración en vivo con Gmail/Google Calendar dentro del
  frontend.
- Nada de `localStorage`/`window.storage` como almacén principal: el
  estado vive en `data/agent-state.json` en disco.
