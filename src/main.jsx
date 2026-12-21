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
import {
  LayoutGrid,
  QrCode,
  ScanLine,
  History as Clock,
  Wallet,
  ArrowRight,
  ChevronRight,
  Plus,
  ShieldCheck,
  Download,
  Menu,
  Store,
  Landmark,
  UserRound,
  Info,
  Mail,
  Layers,
  ReceiptText,
  Check,
  X,
  Sparkle,
} from "lucide-react";
import "./app.css";
const tabs = [
  ["Home", "Home", "Dashboard", LayoutGrid],
  ["Generate", "Create", "Create QR", QrCode],
  ["Reader", "Scan", "QR scanner", ScanLine],
  ["History", "History", "QR history", Clock],
  ["Settings", "Accounts", "Accounts", Wallet],
];
function Navigation({ mobile, view, go }) {
  return tabs.map(([key, label, title, Icon]) => (
    <button
      key={key}
      id={(mobile ? "nav" : "webNav") + key}
      aria-current={view === key.toLowerCase() ? "page" : undefined}
      onClick={() => go(key.toLowerCase())}
    >
      <span>
        <Icon />
      </span>
      {mobile ? label : title}
    </button>
  ));
}
function Brand() {
  return (
    <a className="brand" href="#home">
      <span>
        <QrCode size={25} strokeWidth={2.6} />
      </span>
      Pay Profile
    </a>
  );
}
function Links() {
  return (
    <>
      <a href="about.html">
        <Info />
        About
      </a>
      <a href="services.html">
        <Layers />
        Services
      </a>
      <a href="contact.html">
        <Mail />
        Contact
      </a>
    </>
  );
}
const networks = [
  ["Fonepay", "Business QR", Store],
  ["NepalPay", "Business QR", Landmark],
  ["Personal", "Bank account", UserRound],
];
function Artwork() {
  return (
    <div className="art" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <Sparkle />
      <Sparkle />
      <Sparkle />
      <div className="glass" />
      <div className="ticket">
        <div>
          <QrCode size={134} strokeWidth={1.75} />
        </div>
        <b />
        <b />
      </div>
      <div className="seal">
        <Check size={36} strokeWidth={3.5} />
      </div>
    </div>
  );
}
function Home({ go, current, choose, items, network }) {
  return (
    <div id="homePanel">
      <section className="hero">
        <Artwork />
        <div className="copy">
          <span className="eyebrow">
            <span />{" "}
            {current ? network + " · " + current.name : "Payment QR generator"}
          </span>
          <h2>
            Receive payments
            <br />
            with a QR code
          </h2>
          <div className="heroBtns">
            <button
              className="btn"
              id="homeCreate"
              onClick={() => go(current ? "generate" : "settings")}
            >
              <Plus />
              Create QR
            </button>
            <button className="btn" id="homeScan" onClick={() => go("reader")}>
              <ScanLine />
              Scan QR
            </button>
          </div>
        </div>
      </section>
      <section>
        <div className="sectionHead">
          <h2>Payment networks</h2>
        </div>
        <div className="networks">
          {networks.map(([name, sub, Icon]) => (
            <button key={name} onClick={() => choose(name)}>
              <span className="badge">
                <Icon />
              </span>
              <span>
                <strong>{name}</strong>
                <small>{sub}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </div>
      </section>
      <section>
        <div className="sectionHead">
          <h2>Recent QR codes</h2>
          <button onClick={() => go("history")}>
            View all <ArrowRight />
          </button>
        </div>
        <Rows items={items.slice(0, 3)} compact />
      </section>
    </div>
  );
}
function Rows({ items, compact = false }) {
  return (
    <div className="rows" id="history">
      {items.length ? (
        items.map((x) => (
          <div className="history-item" key={x.bill}>
            <span className="badge">
              <QrCode />
            </span>
            <span>
              <strong>{x.remarks}</strong>
              <small>{x.bill}</small>
            </span>
            <b>NPR {x.amount}</b>
          </div>
        ))
      ) : (
        <div className="empty">
          <span>
            <ReceiptText />
          </span>
          <div>
            <strong>No QR codes yet</strong>
            <p>
              {compact
                ? "Your recent QR codes will appear here."
                : "Create a QR code to see it in this account’s history."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
function History({ items }) {
  return (
    <section id="historyPanel">
      <p>
        QR codes generated for this account. This history does not confirm
        payment.
      </p>
      <Rows items={items} />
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
      if (!e.composedPath().some((el) => el.id === "settingsMenuBtn"))
        toggle(false);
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
  const defaultView = "home";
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
  function choose(next, stay = false) {
    const p =
      next === network
        ? current
        : data.profiles.find((x) => networkOf(x) === next);
    select(next);
    setEditing(false);
    commit({ ...data, active: p?.id || "" });
    if (!stay) go(p ? "generate" : "settings");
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
      window.scrollTo(0, 0);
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
  const items = data.history.filter((x) => x.profile === current?.id);
  const title = tabs.find(([key]) => key.toLowerCase() === view)[2];
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
    document.title = title + " · Pay Profile";
  }, [view]);
  const install = () => {
    toggle(false);
    window.dispatchEvent(new Event("pay-profile-install"));
  };
  return (
    <>
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Workspace">
          <Navigation view={view} go={go} />
        </nav>
        <div className="more">
          <Links />
        </div>
        <div className="device">
          <ShieldCheck />
          <div>
            <strong>Stored locally</strong>
            <small>Accounts and QR history stay in this browser.</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <Brand />
          <h1>{title}</h1>
          <div className="tools">
            <button className="install" onClick={install}>
              <Download />
              Install app
            </button>
            <button
              id="settingsMenuBtn"
              aria-label="More options"
              aria-expanded={open}
              onClick={() => toggle(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
            {open && (
              <div id="settingsMenu" className="open">
                <button onClick={install}>
                  <Download />
                  Install app
                </button>
                <button
                  onClick={() => {
                    toggle(false);
                    go("settings");
                  }}
                >
                  <Wallet />
                  Manage accounts
                </button>
                <Links />
              </div>
            )}
          </div>
        </header>
        <main>
          {view !== "home" && <h1 className="mobileTitle">{title}</h1>}
          {!["home", "reader"].includes(view) && (
            <div className="selectors">
              <label>
                Payment network
                <select
                  id="networkSelect"
                  value={network}
                  onChange={(e) => choose(e.target.value, true)}
                >
                  {networks.map(([name]) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                Saved account
                <select
                  id="profiles"
                  disabled={!profiles.length}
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
                    <option value="">No accounts</option>
                  )}
                </select>
              </label>
            </div>
          )}
          {warning && <p role="alert">{warning}</p>}
          {view === "home" && (
            <Home {...{ go, current, network, choose, items }} />
          )}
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
              <h2>Read a merchant QR</h2>
              <p>
                Upload a photo, use the camera or paste QR text. Images stay on
                this device.
              </p>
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
      <nav className="bottom" aria-label="Mobile navigation">
        <Navigation mobile view={view} go={go} />
      </nav>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
