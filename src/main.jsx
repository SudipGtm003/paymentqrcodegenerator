import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { networkOf } from "./payment.js";
import Accounts from "./Accounts.jsx";
import Generate from "./Generate.jsx";
import Scanner from "./Scanner.jsx";

const store = "payProfile.manual.v1";
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(store));
    if (Array.isArray(data?.profiles) && Array.isArray(data.history))
      return data;
  } catch {}
  return { profiles: [], active: "", history: [] };
}
const tabs = [
  ["Home", "Home", "⌂"],
  ["Generate", "Create", "QR"],
  ["Reader", "Scan", "SC"],
  ["History", "History", "HI"],
  ["Settings", "Accounts", "AC"],
];
function Navigation({ mobile, view, go }) {
  return tabs.map(([key, label, icon], i) => (
    <button
      key={key}
      id={(mobile ? "nav" : "webNav") + key}
      aria-current={view === key.toLowerCase() ? "page" : undefined}
      onClick={() => go(key.toLowerCase())}
    >
      {mobile ? (
        <>
          <span className="nav-ico">{icon}</span>
          <span>{label}</span>
        </>
      ) : (
        ["Home", "Generate QR", "QR Reader", "History", "Account settings"][i]
      )}
    </button>
  ));
}
function Home({ go, current }) {
  return (
    <section className="panel app-home" id="homePanel">
      <div className="home-hero">
        <p className="eyebrow">pay profile.</p>
        <h1>
          Receive payments,
          <br />
          simply.
        </h1>
        <p className="hero-copy">Create a payment QR</p>
        <div className="hero-actions">
          <button
            className="btn wide"
            type="button"
            id="homeCreate"
            onClick={() => go(current ? "generate" : "settings")}
          >
            Create a payment QR
          </button>
          <button
            className="btn secondary wide"
            type="button"
            id="homeScan"
            onClick={() => go("reader")}
          >
            Scan a QR
          </button>
        </div>
      </div>
      <div className="quick-grid">
        <a className="quick-card" href="#generate">
          <span className="quick-icon">QR</span>
          <strong>Generate</strong>
          <small>Create a QR</small>
        </a>
        <a className="quick-card" href="#reader">
          <span className="quick-icon">SC</span>
          <strong>Scan</strong>
          <small>Add a business QR</small>
        </a>
        <a className="quick-card" href="#history">
          <span className="quick-icon">HI</span>
          <strong>History</strong>
          <small>QR history</small>
        </a>
        <a className="quick-card" href="#settings">
          <span className="quick-icon">AC</span>
          <strong>Accounts</strong>
          <small>Account settings</small>
        </a>
      </div>
    </section>
  );
}
function History({ items }) {
  return (
    <section className="panel" id="historyPanel">
      <h2>History</h2>
      <p className="muted">
        Recent QR codes for this account. Payments are not verified.
      </p>
      <div id="history">
        {items.length
          ? items.slice(0, 12).map((x) => (
              <div key={x.bill} className="history-item">
                <span>
                  {x.remarks} · {x.bill}
                </span>
                <b>NPR {x.amount}</b>
              </div>
            ))
          : "No QR generated for this account."}
      </div>
    </section>
  );
}
function route(fallback) {
  const hash = location.hash.slice(1);
  return tabs.some(([k]) => k.toLowerCase() === hash) ? hash : fallback;
}
function App() {
  const [open, toggle] = useState(false);
  useEffect(() => {
    const close = (e) => {
      if (!e.target.closest?.("#settingsMenuBtn")) toggle(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") toggle(false);
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const [data, setData] = useState(load);
  const [network, select] = useState(() =>
    networkOf(data.profiles.find((p) => p.id === data.active) || {}),
  );
  const [revision, bump] = useState(0);
  const [editing, setEditing] = useState(false),
    [warning, warn] = useState("");
  const profiles = data.profiles.filter((p) => networkOf(p) === network);
  const current = profiles.find((p) => p.id === data.active) || profiles[0];
  const defaultView = matchMedia("(max-width:900px)").matches
    ? "home"
    : current
      ? "generate"
      : "settings";
  const [view, setView] = useState(() => route(defaultView));
  useEffect(() => {
    function change() {
      setView(route(defaultView));
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, [defaultView]);
  function go(next) {
    setView(next);
    location.hash = next;
  }
  function commit(next) {
    setData(next);
    try {
      localStorage.setItem(store, JSON.stringify(next));
      warn("");
    } catch {
      warn(
        "Storage unavailable. Changes will be lost when you close this page.",
      );
    }
  }
  function changeNetwork(e) {
    const next = e.target.value,
      p = data.profiles.find((x) => networkOf(x) === next);
    select(next);
    setEditing(false);
    commit({ ...data, active: p?.id || "" });
    go(p ? "generate" : "settings");
  }
  function save(p) {
    bump((v) => v + 1);
    commit({
      ...data,
      profiles: [...data.profiles.filter((x) => x.id !== p.id), p],
      active: p.id,
    });
    setEditing(false);
    go("generate");
  }
  function manage(action) {
    if (action === "edit") {
      setEditing(!editing);
      return;
    }
    if (!confirm("Delete this account and its local history?")) return;
    setEditing(false);
    commit({
      profiles: data.profiles.filter((p) => p !== current),
      active: profiles.find((p) => p !== current)?.id || "",
      history: data.history.filter((x) => x.profile !== current.id),
    });
  }
  return (
    <>
      <nav className="site-nav" aria-label="Primary navigation">
        <a className="brand" href="index.html">
          Pay Profile
        </a>
        <div className="site-nav-links">
          <a href="index.html" aria-current="page">
            Home
          </a>
          <a href="about.html">About</a>
          <a href="services.html">Services</a>
          <a href="contact.html">Contact</a>
        </div>
      </nav>

      <header className="web-header">
        <div>
          <h1>Pay Profile</h1>
          <p>Business &amp; Personal QR generator</p>
        </div>
        <span className="web-header-tag">Local QR studio</span>
      </header>

      <div className="app-shell">
        <aside className="web-sidebar" aria-label="Workspace navigation">
          <Navigation view={view} go={go} />
        </aside>

        <div className="app-topbar">
          <span className="app-brand">pay profile.</span>
          <span className="app-topbar-tag">Local QR studio</span>
        </div>

        <div className="network-setting">
          <label className="network-title" htmlFor="networkSelect">
            Payment network
          </label>
          <select
            id="networkSelect"
            name="networkSelect"
            value={network}
            onChange={changeNetwork}
          >
            <option value="Fonepay">Fonepay (Business QR)</option>
            <option value="NepalPay">NepalPay (Business QR)</option>
            <option value="Personal">Personal (Bank account)</option>
          </select>
        </div>

        <div className="activebar saved-row">
          <div className="nav-settings">
            <button
              type="button"
              className="settings-btn"
              id="settingsMenuBtn"
              aria-label="Settings"
              aria-haspopup="true"
              aria-expanded={open}
              onClick={() => toggle(!open)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.55V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1.03H3a2 2 0 0 1 0-4h.09A1.7 1.7 0 0 0 4.64 8.86a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1z"></path>
              </svg>
            </button>
            <div
              className={open ? "settings-menu open" : "settings-menu"}
              id="settingsMenu"
              role="menu"
              aria-label="Settings menu"
            >
              <a role="menuitem" href="#home">
                Home
              </a>
              <a role="menuitem" href="#generate">
                Generate QR
              </a>
              <a role="menuitem" href="#settings">
                Account settings
              </a>
              <a role="menuitem" href="#reader">
                QR Reader
              </a>
              <a role="menuitem" href="#history">
                History
              </a>
            </div>
          </div>
          <label htmlFor="profiles">Saved account</label>
          <select
            id="profiles"
            value={current?.id || ""}
            onChange={(e) => {
              setEditing(false);
              commit({ ...data, active: e.target.value });
            }}
          >
            {profiles.length ? (
              profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            ) : (
              <option value="">No accounts saved</option>
            )}
          </select>
        </div>
        <main>
          {warning && <p role="alert">{warning}</p>}
          {view === "home" && <Home go={go} current={current} />}
          <Accounts
            key={[network, current?.id, editing, revision].join("-")}
            network={network}
            current={current}
            active={view === "settings"}
            edit={editing ? current : null}
            save={save}
            manage={manage}
          />
          <Generate
            key={[network, current?.id, revision].join("-")}
            active={view === "generate"}
            profile={current}
            setup={() => go("settings")}
            record={(x) =>
              commit({ ...data, history: [x, ...data.history].slice(0, 100) })
            }
          />
          {view === "reader" && (
            <section className="panel" id="readerPanel">
              <h2>Scan or upload</h2>
              <p>Read a merchant QR. Images stay on this device.</p>
              <Scanner active />
              <p className="small">
                Verify ownership with the bank or payment network.
              </p>
            </section>
          )}
          {view === "history" && (
            <History
              items={data.history.filter((x) => x.profile === current?.id)}
            />
          )}
        </main>
      </div>
      <nav className="app-bottom-nav" aria-label="App navigation">
        <Navigation mobile view={view} go={go} />
      </nav>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
