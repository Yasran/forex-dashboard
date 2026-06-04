import { useState, useEffect } from "react";
import {
  PAIRS,
  type Pair,
  type PairColors,
  type BasePrices,
  type JournalEntry,
  type Snapshot,
  type MiniSparklineProps,
  parseSavedPairs,
  parseJournal,
  parseSnapshots,
} from "../types/forex";

const PAIR_COLORS: PairColors = {
  "EUR/USD": "#00E5FF",
  "GBP/USD": "#76FF03",
  "USD/JPY": "#FF6D00",
  "USD/CHF": "#E040FB",
  "AUD/USD": "#FFD740",
  "USD/CAD": "#FF4081",
  "NZD/USD": "#64FFDA",
  "EUR/GBP": "#40C4FF",
  "EUR/JPY": "#CCFF90",
  "GBP/JPY": "#FF6E40",
};

const BASE_PRICES: BasePrices = {
  "EUR/USD": 1.0842,
  "GBP/USD": 1.2634,
  "USD/JPY": 149.87,
  "USD/CHF": 0.8923,
  "AUD/USD": 0.6521,
  "USD/CAD": 1.3612,
  "NZD/USD": 0.5987,
  "EUR/GBP": 0.8583,
  "EUR/JPY": 162.45,
  "GBP/JPY": 189.34,
};

const DEFAULT_SAVED: Pair[] = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"];

function getSimulatedPrice(pair: Pair, seed: number): number {
  const base = BASE_PRICES[pair];
  const volatility = pair.includes("JPY") ? 0.15 : 0.0008;
  const noise =
    Math.sin(seed * 7.3 + pair.length * 13.7) * 0.5 +
    Math.cos(seed * 3.1 + pair.length * 5.2) * 0.5;
  return parseFloat(
    (base + noise * volatility).toFixed(pair.includes("JPY") ? 3 : 5),
  );
}

function formatPrice(pair: Pair, price: number): string {
  return pair.includes("JPY") ? price.toFixed(3) : price.toFixed(5);
}

function MiniSparkline({ data, color }: MiniSparklineProps) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 0.0001;
  const w = 80;
  const h = 28;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x},${y}`;
    })
    .join(" ");
  const gradientId = `g-${color.replace("#", "")}`;
  return (
    <svg width={w} height={h} style={{ display: "block" }}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type TabId = "dashboard" | "journal" | "snapshots";

export default function ForexJournal() {
  const [tick, setTick] = useState(0);
  const [prices, setPrices] = useState<Partial<Record<Pair, number>>>({});
  const [history, setHistory] = useState<Partial<Record<Pair, number[]>>>({});
  const [savedPairs, setSavedPairs] = useState<Pair[]>(() => {
    try {
      return parseSavedPairs(
        JSON.parse(localStorage.getItem("fx_saved_pairs") ?? "null"),
      );
    } catch {
      return DEFAULT_SAVED;
    }
  });
  const [journal, setJournal] = useState<JournalEntry[]>(() => {
    try {
      return parseJournal(
        JSON.parse(localStorage.getItem("fx_journal") ?? "null"),
      );
    } catch {
      return [];
    }
  });
  const [snapshots, setSnapshots] = useState<Partial<Record<Pair, Snapshot>>>(
    () => {
      try {
        return parseSnapshots(
          JSON.parse(localStorage.getItem("fx_snapshots") ?? "null"),
        );
      } catch {
        return {};
      }
    },
  );
  const [noteInput, setNoteInput] = useState("");
  const [selectedPair, setSelectedPair] = useState<Pair>("EUR/USD");
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Use default saved pairs when parsed result is empty
  useEffect(() => {
    if (savedPairs.length === 0) setSavedPairs(DEFAULT_SAVED);
  }, [savedPairs.length]);

  useEffect(() => {
    const interval = setInterval(() => {
      setTick((t) => t + 1);
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const newPrices: Partial<Record<Pair, number>> = {};
    const newHistory: Partial<Record<Pair, number[]>> = { ...history };
    savedPairs.forEach((pair) => {
      const price = getSimulatedPrice(pair, tick + pair.length);
      newPrices[pair] = price;
      const prev = newHistory[pair] ?? [];
      newHistory[pair] = [...prev.slice(-40), price];
    });
    setPrices(newPrices);
    setHistory(newHistory);
    setLastUpdate(new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, savedPairs]);

  useEffect(() => {
    try {
      localStorage.setItem("fx_saved_pairs", JSON.stringify(savedPairs));
    } catch {
      /* quota exceeded */
    }
  }, [savedPairs]);

  useEffect(() => {
    try {
      localStorage.setItem("fx_journal", JSON.stringify(journal));
    } catch {
      /* quota exceeded */
    }
  }, [journal]);

  useEffect(() => {
    try {
      localStorage.setItem("fx_snapshots", JSON.stringify(snapshots));
    } catch {
      /* quota exceeded */
    }
  }, [snapshots]);

  const getChange = (pair: Pair): number => {
    const h = history[pair];
    if (!h || h.length < 2) return 0;
    return ((h[h.length - 1] - h[0]) / h[0]) * 100;
  };

  const addNote = () => {
    if (!noteInput.trim()) return;
    const currentPrice = prices[selectedPair];
    const entry: JournalEntry = {
      id: Date.now(),
      pair: selectedPair,
      price: currentPrice ? formatPrice(selectedPair, currentPrice) : "N/A",
      change: getChange(selectedPair).toFixed(4),
      note: noteInput,
      time: new Date().toLocaleString(),
    };
    setJournal((prev) => [entry, ...prev]);
    setNoteInput("");
  };

  const saveSnapshot = (pair: Pair) => {
    const snap: Snapshot = {
      price: prices[pair] ?? 0,
      time: new Date().toLocaleString(),
      change: getChange(pair).toFixed(4),
    };
    setSnapshots((prev) => ({ ...prev, [pair]: snap }));
  };

  const removePair = (pair: Pair) => {
    setSavedPairs((prev) => prev.filter((p) => p !== pair));
  };

  const addPair = (pair: Pair) => {
    if (!savedPairs.includes(pair)) setSavedPairs((prev) => [...prev, pair]);
    setShowAddPanel(false);
  };

  const deleteJournalEntry = (id: number) => {
    setJournal((prev) => prev.filter((e) => e.id !== id));
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#080C14",
        fontFamily: "'DM Mono', 'Courier New', monospace",
        color: "#E8EDF5",
        overflowX: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Bebas+Neue&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0D1220; }
        ::-webkit-scrollbar-thumb { background: #1E2D4A; border-radius: 2px; }
        .pair-card { transition: all 0.2s ease; cursor: pointer; }
        .pair-card:hover { transform: translateY(-2px); }
        .pulse-dot { animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.3; } }
        .glow-text { text-shadow: 0 0 20px currentColor; }
        .tab-btn { transition: all 0.2s; border: none; cursor: pointer; font-family: inherit; }
        .snap-btn { transition: all 0.15s; }
        .snap-btn:hover { opacity: 0.8; }
        .del-btn { transition: all 0.15s; opacity: 0.4; }
        .del-btn:hover { opacity: 1; }
        @keyframes fadeIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
        .fade-in { animation: fadeIn 0.3s ease forwards; }
        .ticker-bar { animation: ticker 40s linear infinite; }
        @keyframes ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        input, textarea { font-family: inherit; }
        input::placeholder, textarea::placeholder { color: #3A4A6A; }
      `}</style>

      {/* Header */}
      <div
        style={{
          borderBottom: "1px solid #131E33",
          padding: "0 32px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 64,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 32,
              height: 32,
              background: "linear-gradient(135deg, #00E5FF, #0066FF)",
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            ₣
          </div>
          <span
            style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 22,
              letterSpacing: 3,
              color: "#00E5FF",
            }}
          >
            FOREX JOURNAL
          </span>
          <span
            style={{
              fontSize: 10,
              color: "#3A5070",
              letterSpacing: 2,
              paddingTop: 3,
            }}
          >
            LAUNCHPAD
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div
              className="pulse-dot"
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: "#00FF88",
              }}
            />
            <span
              style={{ fontSize: 10, color: "#00FF88", letterSpacing: 1 }}
            >
              LIVE
            </span>
          </div>
          <span style={{ fontSize: 10, color: "#3A5070" }}>
            {lastUpdate.toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Ticker strip */}
      <div
        style={{
          background: "#0A1020",
          borderBottom: "1px solid #131E33",
          padding: "8px 0",
          overflow: "hidden",
        }}
      >
        <div
          className="ticker-bar"
          style={{
            display: "flex",
            gap: 48,
            whiteSpace: "nowrap",
            width: "200%",
          }}
        >
          {[...savedPairs, ...savedPairs].map((pair, i) => {
            const ch = getChange(pair);
            const isUp = ch >= 0;
            return (
              <span
                key={i}
                style={{
                  fontSize: 11,
                  color: "#4A6080",
                  display: "inline-flex",
                  gap: 10,
                }}
              >
                <span style={{ color: PAIR_COLORS[pair] }}>{pair}</span>
                <span>
                  {prices[pair] ? formatPrice(pair, prices[pair]!) : "---"}
                </span>
                <span style={{ color: isUp ? "#00FF88" : "#FF4060" }}>
                  {isUp ? "▲" : "▼"} {Math.abs(ch).toFixed(4)}%
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div
        style={{
          padding: "0 32px",
          display: "flex",
          gap: 4,
          borderBottom: "1px solid #131E33",
          background: "#080C14",
        }}
      >
        {(["dashboard", "journal", "snapshots"] as const).map((tab) => (
          <button
            key={tab}
            className="tab-btn"
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "14px 20px",
              fontSize: 11,
              letterSpacing: 2,
              textTransform: "uppercase",
              background: "none",
              color: activeTab === tab ? "#00E5FF" : "#3A5070",
              borderBottom:
                activeTab === tab
                  ? "2px solid #00E5FF"
                  : "2px solid transparent",
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 1400, margin: "0 auto" }}>
        {/* DASHBOARD TAB */}
        {activeTab === "dashboard" && (
          <div className="fade-in">
            {/* Stats row */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: 16,
                marginBottom: 28,
              }}
            >
              {[
                {
                  label: "Tracked Pairs",
                  value: savedPairs.length,
                  color: "#00E5FF",
                },
                {
                  label: "Gainers",
                  value: savedPairs.filter((p) => getChange(p) >= 0).length,
                  color: "#00FF88",
                },
                {
                  label: "Losers",
                  value: savedPairs.filter((p) => getChange(p) < 0).length,
                  color: "#FF4060",
                },
                {
                  label: "Snapshots",
                  value: Object.keys(snapshots).length,
                  color: "#FFD740",
                },
              ].map((s, i) => (
                <div
                  key={i}
                  style={{
                    background: "#0D1220",
                    border: "1px solid #131E33",
                    borderRadius: 10,
                    padding: "16px 20px",
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      color: "#3A5070",
                      letterSpacing: 2,
                      marginBottom: 8,
                    }}
                  >
                    {s.label.toUpperCase()}
                  </div>
                  <div
                    style={{
                      fontFamily: "'Bebas Neue'",
                      fontSize: 36,
                      color: s.color,
                      lineHeight: 1,
                    }}
                  >
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Pair cards grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
                gap: 16,
              }}
            >
              {savedPairs.map((pair) => {
                const price = prices[pair];
                const change = getChange(pair);
                const isUp = change >= 0;
                const color = PAIR_COLORS[pair];
                const snap = snapshots[pair];
                return (
                  <div
                    key={pair}
                    className="pair-card fade-in"
                    onClick={() => setSelectedPair(pair)}
                    style={{
                      background:
                        selectedPair === pair ? "#0E1A2E" : "#0A1020",
                      border: `1px solid ${selectedPair === pair ? color + "55" : "#131E33"}`,
                      borderRadius: 12,
                      padding: "20px",
                      boxShadow:
                        selectedPair === pair
                          ? `0 0 20px ${color}18`
                          : "none",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            color,
                            letterSpacing: 2,
                            marginBottom: 4,
                          }}
                        >
                          {pair}
                        </div>
                        <div
                          style={{
                            fontFamily: "'Bebas Neue'",
                            fontSize: 30,
                            color: "#E8EDF5",
                            lineHeight: 1,
                          }}
                        >
                          {price !== undefined
                            ? formatPrice(pair, price)
                            : "loading..."}
                        </div>
                      </div>
                      <button
                        className="del-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePair(pair);
                        }}
                        style={{
                          background: "none",
                          border: "none",
                          color: "#FF4060",
                          fontSize: 14,
                          cursor: "pointer",
                          padding: 4,
                        }}
                      >
                        ✕
                      </button>
                    </div>

                    <MiniSparkline data={history[pair]} color={color} />

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginTop: 12,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <span
                          style={{
                            color: isUp ? "#00FF88" : "#FF4060",
                            fontSize: 11,
                          }}
                        >
                          {isUp ? "▲" : "▼"}
                        </span>
                        <span
                          style={{
                            color: isUp ? "#00FF88" : "#FF4060",
                            fontSize: 12,
                            fontWeight: 500,
                          }}
                        >
                          {Math.abs(change).toFixed(4)}%
                        </span>
                      </div>
                      <button
                        className="snap-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          saveSnapshot(pair);
                        }}
                        style={{
                          background: "#131E33",
                          border: "none",
                          color: "#FFD740",
                          fontSize: 10,
                          letterSpacing: 1,
                          padding: "4px 10px",
                          borderRadius: 4,
                          cursor: "pointer",
                        }}
                      >
                        📌 SNAP
                      </button>
                    </div>

                    {snap && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: "8px 10px",
                          background: "#0D1628",
                          borderRadius: 6,
                          fontSize: 10,
                          color: "#4A6080",
                          borderLeft: "2px solid #FFD740",
                        }}
                      >
                        📌 {formatPrice(pair, snap.price)} ·{" "}
                        {parseFloat(snap.change) > 0 ? "+" : ""}
                        {snap.change}% · {snap.time}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Add pair card */}
              <div
                className="pair-card"
                onClick={() => setShowAddPanel(!showAddPanel)}
                style={{
                  background: "#0A1020",
                  border: "1px dashed #1E2D4A",
                  borderRadius: 12,
                  padding: 20,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  minHeight: 160,
                  color: "#2A3D5A",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 28, marginBottom: 8 }}>+</div>
                <div style={{ fontSize: 10, letterSpacing: 2 }}>ADD PAIR</div>
              </div>
            </div>

            {/* Add pair panel */}
            {showAddPanel && (
              <div
                className="fade-in"
                style={{
                  marginTop: 20,
                  background: "#0D1220",
                  border: "1px solid #131E33",
                  borderRadius: 12,
                  padding: 20,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: "#3A5070",
                    letterSpacing: 2,
                    marginBottom: 14,
                  }}
                >
                  SELECT PAIR TO TRACK
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {PAIRS.filter((p) => !savedPairs.includes(p)).map((pair) => (
                    <button
                      key={pair}
                      onClick={() => addPair(pair)}
                      style={{
                        background: "#0A1020",
                        border: `1px solid ${PAIR_COLORS[pair]}44`,
                        color: PAIR_COLORS[pair],
                        padding: "8px 16px",
                        borderRadius: 6,
                        fontSize: 12,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        letterSpacing: 1,
                      }}
                    >
                      {pair}
                    </button>
                  ))}
                  {PAIRS.filter((p) => !savedPairs.includes(p)).length ===
                    0 && (
                    <span style={{ fontSize: 11, color: "#3A5070" }}>
                      All pairs are already tracked.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* JOURNAL TAB */}
        {activeTab === "journal" && (
          <div className="fade-in">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1.4fr",
                gap: 24,
              }}
            >
              {/* Entry form */}
              <div
                style={{
                  background: "#0D1220",
                  border: "1px solid #131E33",
                  borderRadius: 12,
                  padding: 24,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: "#3A5070",
                    letterSpacing: 2,
                    marginBottom: 20,
                  }}
                >
                  NEW ENTRY
                </div>
                <div style={{ marginBottom: 14 }}>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#3A5070",
                      letterSpacing: 1,
                      marginBottom: 6,
                    }}
                  >
                    PAIR
                  </div>
                  <select
                    value={selectedPair}
                    onChange={(e) => setSelectedPair(e.target.value as Pair)}
                    style={{
                      width: "100%",
                      background: "#080C14",
                      border: "1px solid #1E2D4A",
                      color: PAIR_COLORS[selectedPair],
                      padding: "10px 14px",
                      borderRadius: 6,
                      fontSize: 13,
                      fontFamily: "inherit",
                      outline: "none",
                    }}
                  >
                    {savedPairs.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                    marginBottom: 14,
                  }}
                >
                  <div
                    style={{
                      background: "#080C14",
                      border: "1px solid #1E2D4A",
                      borderRadius: 6,
                      padding: "12px 14px",
                    }}
                  >
                    <div
                      style={{ fontSize: 10, color: "#3A5070", marginBottom: 4 }}
                    >
                      CURRENT PRICE
                    </div>
                    <div
                      style={{
                        color: PAIR_COLORS[selectedPair],
                        fontSize: 14,
                        fontWeight: 500,
                      }}
                    >
                      {prices[selectedPair]
                        ? formatPrice(selectedPair, prices[selectedPair]!)
                        : "---"}
                    </div>
                  </div>
                  <div
                    style={{
                      background: "#080C14",
                      border: "1px solid #1E2D4A",
                      borderRadius: 6,
                      padding: "12px 14px",
                    }}
                  >
                    <div
                      style={{ fontSize: 10, color: "#3A5070", marginBottom: 4 }}
                    >
                      % CHANGE
                    </div>
                    <div
                      style={{
                        color:
                          getChange(selectedPair) >= 0
                            ? "#00FF88"
                            : "#FF4060",
                        fontSize: 14,
                        fontWeight: 500,
                      }}
                    >
                      {getChange(selectedPair) >= 0 ? "+" : ""}
                      {getChange(selectedPair).toFixed(4)}%
                    </div>
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div
                    style={{
                      fontSize: 10,
                      color: "#3A5070",
                      letterSpacing: 1,
                      marginBottom: 6,
                    }}
                  >
                    NOTES / ANALYSIS
                  </div>
                  <textarea
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Market conditions, trade thesis, key levels..."
                    style={{
                      width: "100%",
                      background: "#080C14",
                      border: "1px solid #1E2D4A",
                      color: "#E8EDF5",
                      padding: "12px 14px",
                      borderRadius: 6,
                      fontSize: 12,
                      outline: "none",
                      resize: "vertical",
                      minHeight: 100,
                      lineHeight: 1.6,
                    }}
                  />
                </div>
                <button
                  onClick={addNote}
                  style={{
                    width: "100%",
                    background:
                      "linear-gradient(135deg, #00E5FF22, #0066FF22)",
                    border: "1px solid #00E5FF44",
                    color: "#00E5FF",
                    padding: "12px",
                    borderRadius: 6,
                    fontSize: 12,
                    letterSpacing: 2,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  + LOG ENTRY
                </button>
              </div>

              {/* Journal entries */}
              <div>
                <div
                  style={{
                    fontSize: 11,
                    color: "#3A5070",
                    letterSpacing: 2,
                    marginBottom: 16,
                  }}
                >
                  TRADE LOG · {journal.length} ENTRIES
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    maxHeight: 520,
                    overflowY: "auto",
                    paddingRight: 4,
                  }}
                >
                  {journal.length === 0 && (
                    <div
                      style={{
                        color: "#2A3D5A",
                        fontSize: 12,
                        padding: 20,
                        textAlign: "center",
                        border: "1px dashed #1E2D4A",
                        borderRadius: 10,
                      }}
                    >
                      No entries yet. Start logging your trades.
                    </div>
                  )}
                  {journal.map((entry) => (
                    <div
                      key={entry.id}
                      className="fade-in"
                      style={{
                        background: "#0A1020",
                        border: `1px solid ${(PAIR_COLORS[entry.pair] ?? "#131E33") + "33"}`,
                        borderRadius: 10,
                        padding: "14px 16px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: 8,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                          }}
                        >
                          <span
                            style={{
                              color: PAIR_COLORS[entry.pair],
                              fontSize: 12,
                              fontWeight: 500,
                            }}
                          >
                            {entry.pair}
                          </span>
                          <span style={{ color: "#4A6080", fontSize: 11 }}>
                            {entry.price}
                          </span>
                          <span
                            style={{
                              color:
                                parseFloat(entry.change) >= 0
                                  ? "#00FF88"
                                  : "#FF4060",
                              fontSize: 11,
                            }}
                          >
                            {parseFloat(entry.change) >= 0 ? "+" : ""}
                            {entry.change}%
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            gap: 10,
                            alignItems: "center",
                          }}
                        >
                          <span style={{ color: "#2A3D5A", fontSize: 10 }}>
                            {entry.time}
                          </span>
                          <button
                            className="del-btn"
                            onClick={() => deleteJournalEntry(entry.id)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "#FF4060",
                              cursor: "pointer",
                              fontSize: 12,
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                      <div
                        style={{
                          color: "#8A9CB5",
                          fontSize: 12,
                          lineHeight: 1.6,
                        }}
                      >
                        {entry.note}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SNAPSHOTS TAB */}
        {activeTab === "snapshots" && (
          <div className="fade-in">
            <div
              style={{
                fontSize: 11,
                color: "#3A5070",
                letterSpacing: 2,
                marginBottom: 20,
              }}
            >
              SAVED PRICE SNAPSHOTS
            </div>
            {Object.keys(snapshots).length === 0 ? (
              <div
                style={{
                  color: "#2A3D5A",
                  fontSize: 12,
                  padding: 40,
                  textAlign: "center",
                  border: "1px dashed #1E2D4A",
                  borderRadius: 12,
                }}
              >
                No snapshots saved yet. Click 📌 SNAP on any pair card to save
                a price point.
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(280px, 1fr))",
                  gap: 16,
                }}
              >
                {(
                  Object.entries(snapshots) as [Pair, Snapshot | undefined][]
                ).map(([pair, snap]) => {
                  if (!snap) return null;
                  const current = prices[pair];
                  const color = PAIR_COLORS[pair];
                  const diff =
                    current !== undefined && snap.price
                      ? (
                          ((current - snap.price) / snap.price) *
                          100
                        ).toFixed(4)
                      : null;
                  const isUp = diff !== null && parseFloat(diff) >= 0;
                  return (
                    <div
                      key={pair}
                      className="fade-in"
                      style={{
                        background: "#0D1220",
                        border: `1px solid ${color}33`,
                        borderRadius: 12,
                        padding: 20,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          marginBottom: 14,
                        }}
                      >
                        <span
                          style={{
                            color,
                            fontSize: 13,
                            letterSpacing: 2,
                          }}
                        >
                          {pair}
                        </span>
                        <button
                          onClick={() =>
                            setSnapshots((prev) => {
                              const n = { ...prev };
                              delete n[pair];
                              return n;
                            })
                          }
                          style={{
                            background: "none",
                            border: "none",
                            color: "#FF4060",
                            cursor: "pointer",
                            fontSize: 12,
                            opacity: 0.5,
                          }}
                        >
                          ✕
                        </button>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 10,
                          marginBottom: 10,
                        }}
                      >
                        <div
                          style={{
                            background: "#080C14",
                            borderRadius: 6,
                            padding: "10px 12px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: 9,
                              color: "#3A5070",
                              marginBottom: 4,
                              letterSpacing: 1,
                            }}
                          >
                            SNAPPED AT
                          </div>
                          <div style={{ color: "#FFD740", fontSize: 13 }}>
                            {formatPrice(pair, snap.price)}
                          </div>
                        </div>
                        <div
                          style={{
                            background: "#080C14",
                            borderRadius: 6,
                            padding: "10px 12px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: 9,
                              color: "#3A5070",
                              marginBottom: 4,
                              letterSpacing: 1,
                            }}
                          >
                            CURRENT
                          </div>
                          <div style={{ color, fontSize: 13 }}>
                            {current !== undefined
                              ? formatPrice(pair, current)
                              : "---"}
                          </div>
                        </div>
                      </div>
                      {diff !== null && (
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "8px 12px",
                            background: "#080C14",
                            borderRadius: 6,
                          }}
                        >
                          <span
                            style={{ fontSize: 10, color: "#3A5070" }}
                          >
                            MOVE SINCE SNAP
                          </span>
                          <span
                            style={{
                              color: isUp ? "#00FF88" : "#FF4060",
                              fontSize: 13,
                              fontWeight: 500,
                            }}
                          >
                            {isUp ? "+" : ""}
                            {diff}%
                          </span>
                        </div>
                      )}
                      <div
                        style={{
                          marginTop: 10,
                          fontSize: 10,
                          color: "#2A3D5A",
                        }}
                      >
                        Saved: {snap.time}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
