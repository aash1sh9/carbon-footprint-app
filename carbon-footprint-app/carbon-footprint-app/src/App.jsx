import { useState, useCallback } from "react";

// ── CONFIG ─────────────────────────────────────────────────────────────────
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "";

const EF = {
  transport: { car: 0.21, bike: 0.103, bus: 0.089, train: 0.041, walk: 0, flight: 0.255 },
  food:      { veg: 1.5, nonveg: 5.5, vegan: 0.9, mixed: 3.2 },
  energy:    { fan: 0.06, ac: 1.5, heater: 1.2, lights: 0.06, tv: 0.1, fridge: 0.15 },
  shopping:  { none: 0, groceries: 2, clothes: 10, electronics: 70, furniture: 40 },
};

const NAV = [
  { id: "dashboard", icon: "🌍", label: "Home" },
  { id: "transport", icon: "🚗", label: "Travel" },
  { id: "food",      icon: "🥗", label: "Food"  },
  { id: "energy",    icon: "⚡", label: "Energy" },
  { id: "shopping",  icon: "🛍️", label: "Shop"  },
  { id: "insights",  icon: "🤖", label: "AI Tips" },
];

const DEFAULT = {
  transport: { mode: "car", km: 10 },
  food:      { type: "mixed", meals: 3 },
  energy:    { devices: ["fan", "lights"], hours: 8 },
  shopping:  { item: "none", count: 0 },
};

// ── HELPERS ────────────────────────────────────────────────────────────────
function calcFP(a) {
  const t  = (EF.transport[a.transport.mode] || 0) * a.transport.km;
  const f  = (EF.food[a.food.type] || 0) * a.food.meals;
  const e  = a.energy.devices.reduce((s, d) => s + (EF.energy[d] || 0) * a.energy.hours, 0);
  const sh = (EF.shopping[a.shopping.item] || 0) * Math.max(a.shopping.count, 0);
  return {
    transport: +t.toFixed(2), food: +f.toFixed(2),
    energy: +e.toFixed(2), shopping: +sh.toFixed(2),
    total: +(t + f + e + sh).toFixed(2),
  };
}

function scoreColor(total) {
  if (total <= 3) return "var(--green)";
  if (total <= 8) return "var(--amber)";
  return "var(--red)";
}

function scoreLabel(total) {
  if (total <= 3) return "Low impact 🌿";
  if (total <= 8) return "Moderate impact ⚠️";
  return "High impact 🔴";
}

// ── UI ATOMS ───────────────────────────────────────────────────────────────
function Card({ children, style }) {
  return (
    <div style={{
      background: "var(--bg)", border: "1px solid var(--border)",
      borderRadius: "var(--radius)", padding: "16px",
      ...style
    }}>
      {children}
    </div>
  );
}

function OptionBtn({ label, active, color, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "10px 8px", borderRadius: "var(--radius-sm)", fontSize: 13,
      border: active ? `2px solid ${color}` : "1px solid var(--border)",
      background: active ? color + "18" : "var(--bg)",
      color: active ? color : "var(--text)", fontWeight: active ? 600 : 400,
    }}>
      {label}
    </button>
  );
}

function SliderRow({ label, value, unit, min, max, step = 1, onChange }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <label style={{ fontSize: 13, color: "var(--text-muted)" }}>{label}</label>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{value} {unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} />
    </div>
  );
}

function InfoChip({ text, color }) {
  return (
    <div style={{
      padding: "10px 14px", borderRadius: "var(--radius-sm)",
      background: color + "12", border: `1px solid ${color}30`,
      fontSize: 13, color: "var(--text)", lineHeight: 1.6,
    }} dangerouslySetInnerHTML={{ __html: text }} />
  );
}

// ── SCORE RING ─────────────────────────────────────────────────────────────
function ScoreRing({ total }) {
  const max = 30;
  const pct = Math.min(total / max, 1);
  const r = 60, circ = 2 * Math.PI * r;
  const color = scoreColor(total);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <svg width={148} height={148} viewBox="0 0 148 148">
        <circle cx={74} cy={74} r={r} fill="none" stroke="var(--border)" strokeWidth={10} />
        <circle cx={74} cy={74} r={r} fill="none" stroke={color} strokeWidth={10}
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round" transform="rotate(-90 74 74)"
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1), stroke 0.4s" }} />
        <text x={74} y={70} textAnchor="middle" fontSize={28} fontWeight={700}
          fill="var(--text)" fontFamily="Space Grotesk, sans-serif">{total}</text>
        <text x={74} y={90} textAnchor="middle" fontSize={12} fill="var(--text-muted)">kg CO₂ / day</text>
      </svg>
      <span style={{
        fontSize: 13, fontWeight: 500, padding: "4px 16px",
        borderRadius: 99, background: color + "18", color,
      }}>
        {scoreLabel(total)}
      </span>
    </div>
  );
}

// ── BAR CHART ──────────────────────────────────────────────────────────────
function BreakdownBars({ fp }) {
  const cats = [
    { key: "transport", label: "Travel", color: "var(--blue)" },
    { key: "food",      label: "Food",   color: "var(--green)" },
    { key: "energy",    label: "Energy", color: "var(--amber)" },
    { key: "shopping",  label: "Shop",   color: "var(--purple)" },
  ];
  const max = Math.max(...cats.map(c => fp[c.key]), 0.1);
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "flex-end", height: 90, padding: "0 8px" }}>
      {cats.map(({ key, label, color }) => (
        <div key={key} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text)" }}>{fp[key]}</span>
          <div style={{
            width: "100%", borderRadius: "4px 4px 0 0", background: color,
            height: Math.max((fp[key] / max) * 64, 4),
            transition: "height 0.6s cubic-bezier(.4,0,.2,1)"
          }} />
          <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{label}</span>
        </div>
      ))}
    </div>
  );
}

// ── DASHBOARD ──────────────────────────────────────────────────────────────
function Dashboard({ fp }) {
  const stats = [
    { label: "Travel",  val: fp.transport, color: "var(--blue)",   icon: "🚗" },
    { label: "Food",    val: fp.food,      color: "var(--green)",  icon: "🥗" },
    { label: "Energy",  val: fp.energy,    color: "var(--amber)",  icon: "⚡" },
    { label: "Shopping",val: fp.shopping,  color: "var(--purple)", icon: "🛍️" },
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <ScoreRing total={fp.total} />
      </div>
      <Card>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 14 }}>Breakdown by category</p>
        <BreakdownBars fp={fp} />
      </Card>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {stats.map(({ label, val, color, icon }) => (
          <div key={label} style={{
            background: color + "10", border: `1px solid ${color}30`,
            borderRadius: "var(--radius)", padding: "12px 14px",
          }}>
            <div style={{ fontSize: 18, marginBottom: 4 }}>{icon}</div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color, fontFamily: "Space Grotesk, sans-serif" }}>{val}</div>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>kg CO₂</div>
          </div>
        ))}
      </div>
      <Card style={{ background: "var(--bg-secondary)" }}>
        <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.7 }}>
          🌏 Average Indian emits <strong>~7 kg CO₂/day</strong>. Global sustainable target is <strong>~2.3 kg/day</strong>.
          {fp.total <= 2.3 && " 🎉 You're below the global target today!"}
          {fp.total > 2.3 && fp.total <= 7 && " You're doing better than average — keep going!"}
          {fp.total > 7 && " Let's work on reducing your footprint with AI tips!"}
        </p>
      </Card>
    </div>
  );
}

// ── TRANSPORT ──────────────────────────────────────────────────────────────
function TransportSection({ activity, onChange }) {
  const a = activity.transport;
  const modes = ["car", "bike", "bus", "train", "walk", "flight"];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>How did you travel today?</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Select your primary mode of transport</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {modes.map(m => (
          <OptionBtn key={m} label={m.charAt(0).toUpperCase() + m.slice(1)}
            active={a.mode === m} color="var(--blue)"
            onClick={() => onChange({ ...activity, transport: { ...a, mode: m } })} />
        ))}
      </div>
      <SliderRow label="Distance covered" value={a.km} unit="km" min={0} max={200}
        onChange={v => onChange({ ...activity, transport: { ...a, km: v } })} />
      <InfoChip color="var(--blue)"
        text={`🚗 Your travel today contributes <strong>${((EF.transport[a.mode] || 0) * a.km).toFixed(2)} kg CO₂</strong>. ${a.mode === "walk" ? "Walking = zero emissions. Amazing! 🌿" : a.mode === "train" ? "Train is one of the cleanest options! 👍" : "Consider public transport to cut emissions."}`} />
    </div>
  );
}

// ── FOOD ───────────────────────────────────────────────────────────────────
function FoodSection({ activity, onChange }) {
  const a = activity.food;
  const types = { veg: "🥦 Vegetarian", nonveg: "🍖 Non-Veg", vegan: "🌱 Vegan", mixed: "🍽️ Mixed" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>What did you eat today?</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Diet has a huge impact on your footprint</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {Object.entries(types).map(([t, l]) => (
          <OptionBtn key={t} label={l} active={a.type === t} color="var(--green)"
            onClick={() => onChange({ ...activity, food: { ...a, type: t } })} />
        ))}
      </div>
      <SliderRow label="Number of meals" value={a.meals} unit="meals" min={1} max={6}
        onChange={v => onChange({ ...activity, food: { ...a, meals: v } })} />
      <InfoChip color="var(--green)"
        text={`🥗 Your food today contributes <strong>${((EF.food[a.type] || 0) * a.meals).toFixed(2)} kg CO₂</strong>. ${a.type === "vegan" ? "Vegan is the most planet-friendly choice! 💚" : a.type === "nonveg" ? "Meat-heavy diets emit 5x more than vegan. Try a veggie day!" : "Great choice! Plant-based is better for the planet."}`} />
    </div>
  );
}

// ── ENERGY ─────────────────────────────────────────────────────────────────
function EnergySection({ activity, onChange }) {
  const a = activity.energy;
  const devices = { fan: "🌀 Fan", ac: "❄️ AC", heater: "🔥 Heater", lights: "💡 Lights", tv: "📺 TV", fridge: "🧊 Fridge" };
  const toggle = d => {
    const devs = a.devices.includes(d) ? a.devices.filter(x => x !== d) : [...a.devices, d];
    onChange({ ...activity, energy: { ...a, devices: devs } });
  };
  const energyCO2 = a.devices.reduce((s, d) => s + (EF.energy[d] || 0) * a.hours, 0).toFixed(2);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Appliances used today</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Select all that apply</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {Object.entries(devices).map(([d, l]) => (
          <OptionBtn key={d} label={l} active={a.devices.includes(d)} color="var(--amber)"
            onClick={() => toggle(d)} />
        ))}
      </div>
      <SliderRow label="Average hours used" value={a.hours} unit="hrs" min={0} max={24}
        onChange={v => onChange({ ...activity, energy: { ...a, hours: v } })} />
      <InfoChip color="var(--amber)"
        text={`⚡ Energy use today: <strong>${energyCO2} kg CO₂</strong>. ${a.devices.includes("ac") ? "AC is the biggest energy hog — try setting it 2°C higher to save ~0.3 kg CO₂." : "Good job keeping energy use low!"}`} />
    </div>
  );
}

// ── SHOPPING ───────────────────────────────────────────────────────────────
function ShoppingSection({ activity, onChange }) {
  const a = activity.shopping;
  const items = { none: "🚫 Nothing", groceries: "🛒 Groceries", clothes: "👕 Clothes", electronics: "📱 Electronics", furniture: "🪑 Furniture" };
  const shopCO2 = ((EF.shopping[a.item] || 0) * Math.max(a.count, 0)).toFixed(2);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>Did you buy anything?</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Manufacturing & shipping have a big footprint</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {Object.entries(items).map(([it, l]) => (
          <OptionBtn key={it} label={l} active={a.item === it} color="var(--purple)"
            onClick={() => onChange({ ...activity, shopping: { ...a, item: it } })} />
        ))}
      </div>
      {a.item !== "none" && (
        <SliderRow label="Quantity" value={a.count} unit="items" min={0} max={10}
          onChange={v => onChange({ ...activity, shopping: { ...a, count: v } })} />
      )}
      <InfoChip color="var(--purple)"
        text={`🛍️ Shopping today: <strong>${shopCO2} kg CO₂</strong>. ${a.item === "electronics" ? "Electronics have one of the highest carbon footprints per item — buy second-hand when possible!" : a.item === "none" ? "Not buying = best for the planet! 🌿" : "Consider quality over quantity for long-term impact."}`} />
    </div>
  );
}

// ── AI INSIGHTS ────────────────────────────────────────────────────────────
async function fetchInsights(fp, activity) {
  if (!GEMINI_API_KEY) throw new Error("NO_KEY");
  const prompt = `You are a friendly carbon footprint advisor helping a young Indian tech student.
Activity today:
- Transport: ${activity.transport.km}km by ${activity.transport.mode} → ${fp.transport} kg CO₂
- Food: ${activity.food.meals} ${activity.food.type} meals → ${fp.food} kg CO₂
- Energy: ${activity.energy.devices.join(", ")} for ${activity.energy.hours} hours → ${fp.energy} kg CO₂
- Shopping: ${activity.shopping.item} × ${activity.shopping.count} → ${fp.shopping} kg CO₂
- TOTAL: ${fp.total} kg CO₂/day

Give exactly 3 specific, actionable, encouraging tips. Be conversational and practical — like a knowledgeable friend, not a lecture.
Respond ONLY with valid JSON, no markdown:
{"summary":"one short encouraging sentence","tips":[{"title":"short title","desc":"2-sentence practical tip","saving":"~X kg CO₂"},{"title":"...","desc":"...","saving":"..."},{"title":"...","desc":"...","saving":"..."}]}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
    { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) }
  );
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

function InsightsSection({ fp, activity }) {
  const [state, setState] = useState({ status: "idle", data: null, error: "" });
  const tipColors = ["var(--blue)", "var(--green)", "var(--amber)"];

  const getInsights = useCallback(async () => {
    setState({ status: "loading", data: null, error: "" });
    try {
      const data = await fetchInsights(fp, activity);
      setState({ status: "done", data, error: "" });
    } catch (e) {
      const isNoKey = e.message === "NO_KEY";
      setState({ status: "error", data: null,
        error: isNoKey
          ? "Add your Gemini API key in .env file as VITE_GEMINI_API_KEY to unlock AI insights."
          : "Could not fetch insights. Check your API key and try again." });
    }
  }, [fp, activity]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 4 }}>AI-powered insights</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)" }}>Powered by Google Gemini</p>
      </div>

      <Card style={{ background: "var(--bg-secondary)", textAlign: "center" }}>
        <div style={{ fontSize: 32, marginBottom: 8, fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, color: scoreColor(fp.total) }}>{fp.total}</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>kg CO₂ today — {scoreLabel(fp.total)}</div>
      </Card>

      {state.status === "idle" && (
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <p style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>
            Log your activities above, then get personalized tips from Gemini AI.
          </p>
          <button onClick={getInsights} style={{
            padding: "12px 28px", borderRadius: "var(--radius-sm)",
            background: "var(--green)", color: "#fff", border: "none",
            fontSize: 14, fontWeight: 600, letterSpacing: 0.3,
          }}>
            🤖 Get AI Insights
          </button>
        </div>
      )}

      {state.status === "loading" && (
        <div style={{ textAlign: "center", padding: "32px 0", color: "var(--text-muted)", fontSize: 13 }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>⏳</div>
          Gemini is analyzing your carbon footprint...
        </div>
      )}

      {state.status === "error" && (
        <div>
          <div style={{ padding: "12px 16px", borderRadius: "var(--radius-sm)", background: "#ef444415", border: "1px solid #ef444430", fontSize: 13, color: "var(--text)", marginBottom: 12 }}>
            ⚠️ {state.error}
          </div>
          <button onClick={getInsights} style={{
            padding: "10px 20px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)",
            background: "var(--bg)", fontSize: 13, color: "var(--text)"
          }}>Try again</button>
        </div>
      )}

      {state.status === "done" && state.data && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ padding: "12px 16px", borderRadius: "var(--radius-sm)", background: "var(--green)12", border: "1px solid var(--green)30", fontSize: 13, color: "var(--text)", lineHeight: 1.6 }}>
            💚 {state.data.summary}
          </div>
          {state.data.tips?.map((tip, i) => (
            <div key={i} style={{
              background: "var(--bg)", border: "1px solid var(--border)",
              borderLeft: `4px solid ${tipColors[i]}`,
              borderRadius: "0 var(--radius) var(--radius) 0",
              padding: "14px 16px",
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{tip.title}</span>
                <span style={{
                  fontSize: 11, padding: "2px 10px", borderRadius: 99, whiteSpace: "nowrap", marginLeft: 8,
                  background: tipColors[i] + "18", color: tipColors[i], fontWeight: 500,
                }}>{tip.saving}</span>
              </div>
              <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0, lineHeight: 1.65 }}>{tip.desc}</p>
            </div>
          ))}
          <button onClick={getInsights} style={{
            padding: "9px 18px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)",
            background: "var(--bg)", fontSize: 12, color: "var(--text-muted)",
          }}>🔄 Refresh insights</button>
        </div>
      )}
    </div>
  );
}

// ── ROOT APP ───────────────────────────────────────────────────────────────
export default function App() {
  const [section, setSection] = useState("dashboard");
  const [activity, setActivity] = useState(DEFAULT);
  const fp = calcFP(activity);

  const sections = {
    dashboard: <Dashboard fp={fp} />,
    transport: <TransportSection activity={activity} onChange={setActivity} />,
    food:      <FoodSection activity={activity} onChange={setActivity} />,
    energy:    <EnergySection activity={activity} onChange={setActivity} />,
    shopping:  <ShoppingSection activity={activity} onChange={setActivity} />,
    insights:  <InsightsSection fp={fp} activity={activity} />,
  };

  return (
    <div style={{
      width: "100%", maxWidth: 480, minHeight: "100vh",
      display: "flex", flexDirection: "column",
      background: "var(--bg-secondary)",
    }}>
      {/* Header */}
      <div style={{
        padding: "14px 18px", background: "var(--bg)",
        borderBottom: "1px solid var(--border)",
        display: "flex", alignItems: "center", gap: 12, position: "sticky", top: 0, zIndex: 10,
      }}>
        <div style={{
          width: 34, height: 34, borderRadius: 9, background: "var(--green)",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flexShrink: 0,
        }}>🌿</div>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, fontFamily: "Space Grotesk, sans-serif" }}>CarbonTrack</div>
          <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Know your impact. Change your habits.</div>
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <div style={{ fontSize: 18, fontWeight: 700, fontFamily: "Space Grotesk, sans-serif", color: scoreColor(fp.total) }}>{fp.total}</div>
          <div style={{ fontSize: 9, color: "var(--text-muted)" }}>kg CO₂ today</div>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, padding: "20px 16px", overflowY: "auto" }}>
        {sections[section]}
      </div>

      {/* Bottom Nav */}
      <div style={{
        background: "var(--bg)", borderTop: "1px solid var(--border)",
        display: "flex", padding: "8px 0 max(12px, env(safe-area-inset-bottom))",
        position: "sticky", bottom: 0,
      }}>
        {NAV.map(({ id, icon, label }) => {
          const active = section === id;
          return (
            <button key={id} onClick={() => setSection(id)} style={{
              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
              border: "none", background: "transparent", padding: "4px 2px",
              color: active ? "var(--green)" : "var(--text-muted)",
            }}>
              <span style={{ fontSize: 18, lineHeight: 1 }}>{icon}</span>
              <span style={{ fontSize: 9, fontWeight: active ? 600 : 400 }}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
