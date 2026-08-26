import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bot, LayoutDashboard, Wallet } from "lucide-react";
import { loadDocument, saveDocument } from "./lib/storage.js";
import { createEmptyDocument, SECTIONS } from "./lib/schema.js";
import { fetchCryptoPrices } from "./lib/coingecko.js";
import { fetchFundPrices } from "./lib/funds.js";
import { summarizePortfolio } from "./lib/portfolio.js";
import { generateId } from "./lib/id.js";

import Ticker from "./components/Portfolio/Ticker.jsx";
import PortfolioSummary from "./components/Portfolio/PortfolioSummary.jsx";
import PortfolioSection from "./components/Portfolio/PortfolioSection.jsx";
import RemindersSection from "./components/Reminders/RemindersSection.jsx";
import ImportantDatesSection from "./components/ImportantDates/ImportantDatesSection.jsx";
import EmailsSection from "./components/Emails/EmailsSection.jsx";
import CalendarSection from "./components/Calendar/CalendarSection.jsx";
import GoogleSyncPanel from "./components/GoogleSync/GoogleSyncPanel.jsx";
import ImportExportPanel from "./components/ImportExport/ImportExportPanel.jsx";

const PRICE_REFRESH_MS = 60_000;
const SAVE_DEBOUNCE_MS = 500;

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "investments", label: "Inversiones", icon: Wallet },
];

export default function App() {
  const [doc, setDoc] = useState(null);
  const [livePrices, setLivePrices] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [view, setView] = useState("dashboard");
  const saveTimer = useRef(null);
  const isFirstLoad = useRef(true);

  useEffect(() => {
    loadDocument().then((d) => setDoc(d));
  }, []);

  // Guarda en disco con debounce cada vez que cambia el documento
  // (salvo la propia carga inicial).
  useEffect(() => {
    if (!doc) return;
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveDocument(doc).catch((err) => console.error("No se pudo guardar agent-state.json:", err));
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(saveTimer.current);
  }, [doc]);

  const refreshPrices = useCallback(async () => {
    if (!doc) return;
    const cryptoSymbols = doc.holdings.filter((h) => h.type === "crypto" && h.symbol).map((h) => h.symbol);
    const fundHoldings = doc.holdings.filter((h) => h.type === "fund" && h.symbol);
    if (cryptoSymbols.length === 0 && fundHoldings.length === 0) return;
    setIsRefreshing(true);
    try {
      const [cryptoPrices, fundPrices] = await Promise.all([
        cryptoSymbols.length > 0 ? fetchCryptoPrices(cryptoSymbols) : Promise.resolve({}),
        fundHoldings.length > 0 ? fetchFundPrices(fundHoldings) : Promise.resolve({}),
      ]);
      setLivePrices({ ...cryptoPrices, ...fundPrices });
    } catch (err) {
      console.error("No se pudieron actualizar los precios en vivo:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [doc]);

  useEffect(() => {
    if (!doc) return;
    refreshPrices();
    const interval = setInterval(refreshPrices, PRICE_REFRESH_MS);
    return () => clearInterval(interval);
    // Solo re-arma el intervalo cuando cambia el conjunto de símbolos/bolsas, no en cada tick de guardado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.holdings.map((h) => `${h.symbol}:${h.exchange || ""}`).join(",")]);

  function patch(section, updater) {
    setDoc((d) => ({ ...d, [section]: updater(d[section]) }));
  }

  function handleImport(sectionPatch, mode) {
    setDoc((d) => {
      const next = { ...d };
      for (const section of SECTIONS) {
        if (!(section in sectionPatch)) continue;
        next[section] = mode === "replace" ? sectionPatch[section] : [...d[section], ...sectionPatch[section]];
      }
      return next;
    });
  }

  if (!doc) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        Cargando agent-state.json...
      </div>
    );
  }

  const { rows } = summarizePortfolio(doc.holdings, livePrices);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-2">
            <Bot className="text-amber-500" size={22} />
            <h1 className="text-lg font-semibold">Agente Personal</h1>
          </div>
          <nav className="flex items-center gap-1 rounded-lg bg-slate-950/60 p-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    active ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  <Icon size={14} /> {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <Ticker rows={rows} />

      {view === "dashboard" && (
        <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <PortfolioSummary
              holdings={doc.holdings}
              livePrices={livePrices}
              onOpenInvestments={() => setView("investments")}
            />
          </div>

          <RemindersSection
            reminders={doc.reminders}
            onAdd={(r) => patch("reminders", (list) => [...list, r])}
            onUpdate={(r) => patch("reminders", (list) => list.map((x) => (x.id === r.id ? r : x)))}
            onDelete={(id) => patch("reminders", (list) => list.filter((x) => x.id !== id))}
          />

          <ImportantDatesSection
            importantDates={doc.importantDates}
            onAdd={(d) => patch("importantDates", (list) => [...list, d])}
            onDelete={(id) => patch("importantDates", (list) => list.filter((x) => x.id !== id))}
          />

          <EmailsSection
            importantEmails={doc.importantEmails}
            onDismiss={(id) => patch("importantEmails", (list) => list.filter((x) => x.id !== id))}
            onSnooze={(email, dueAt) => {
              patch("reminders", (list) => [
                ...list,
                {
                  id: generateId(),
                  content: `Correo: ${email.subject}`,
                  dueAt: dueAt || null,
                  done: false,
                  createdAt: new Date().toISOString(),
                },
              ]);
              patch("importantEmails", (list) => list.filter((x) => x.id !== email.id));
            }}
          />

          <CalendarSection calendarEvents={doc.calendarEvents} />

          <div className="lg:col-span-2">
            <GoogleSyncPanel onSynced={() => loadDocument().then(setDoc)} />
          </div>

          <div className="lg:col-span-2">
            <ImportExportPanel doc={doc} onImport={handleImport} />
          </div>
        </main>
      )}

      {view === "investments" && (
        <main className="mx-auto max-w-6xl px-4 py-6">
          <PortfolioSection
            holdings={doc.holdings}
            livePrices={livePrices}
            isRefreshing={isRefreshing}
            onRefreshPrices={refreshPrices}
            onAdd={(h) => patch("holdings", (list) => [...list, h])}
            onUpdate={(h) => patch("holdings", (list) => list.map((x) => (x.id === h.id ? h : x)))}
            onDelete={(id) => patch("holdings", (list) => list.filter((x) => x.id !== id))}
          />
        </main>
      )}
    </div>
  );
}
