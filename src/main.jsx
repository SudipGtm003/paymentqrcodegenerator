import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { decodeBusiness, networkOf } from "./payment.js";
import Accounts from "./Accounts.jsx";
import Generate from "./Generate.jsx";
import Scanner from "./Scanner.jsx";

import Session from "./Session.jsx";
import "./session.css";
import {
  LayoutGrid,
  QrCode,
  ScanLine,
  History as Clock,
  Wallet,
  ChevronRight,
  ShieldCheck,
  Download,
  Menu,
  Store,
  Landmark,
  UserRound,
  Info,
  Mail,
  Layers,
  X,
  Sun,
  Moon,
  CalendarDays,
  ArrowLeft,
} from "lucide-react";
import "./app.css";
import WalletHome, { WalletRows } from "./Wallet.jsx";
import { Metrics, Ledger } from "./Desk.jsx";
import "./desk.css";
import "./wallet.css";
import "./theme.css";
const tabs = [
  ["Home", "Home", "Dashboard", LayoutGrid],
  ["Generate", "Create", "Create QR", QrCode],
  ["Reader", "Scan", "QR scanner", ScanLine],
  ["History", "History", "QR history", Clock],
  ["Settings", "Accounts", "Accounts", Wallet],
];
function Navigation({ mobile, view, go }) {
  return (mobile ? [tabs[0], tabs[2], tabs[1], tabs[3], tabs[4]] : tabs).map(([key, label, title, Icon]) => (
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
function route(fallback) {
  const hash = location.hash.slice(1);
  return tabs.some(([k]) => k.toLowerCase() === hash) ? hash : fallback;
}
const screenSize = matchMedia("(max-width:900px)");
function App({ data, commit, status, accountMenu, warning, user }) {
  const [mobile, resize] = useState(screenSize.matches);
  useEffect(() => {
    const sync = () => resize(screenSize.matches);
    screenSize.addEventListener("change", sync);
    return () => screenSize.removeEventListener("change", sync);
  }, []);
  function switchAccount(p) {
    setDraft(null);
    select(networkOf(p));
    setEditing(false);
    commit({ ...data, active: p.id });
  }
  const [open, toggle] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    const close = (e) => {
      if (!e.composedPath().some((el) => ["settingsMenuBtn", "mobileBrandMenu", "mobileProfileBtn", "settingsMenu"].includes(el.id)))
        { toggle(false); setProfileOpen(false); }
    };
    const escape = (e) => {
      if (e.key === "Escape") { toggle(false); setProfileOpen(false); }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  const [network, select] = useState(() =>
    networkOf(data.profiles.find((p) => p.id === data.active) || {}),
  );
  const [revision, bump] = useState(0);
  const [draft, setDraft] = useState(null);
  function setup(fields) {
    setDraft(fields?.amount !== undefined ? { ...fields, network } : null);
    go("settings");
  }
  const [editing, setEditing] = useState(false);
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
    if (next === "generate" && mobile) bump((n) => n + 1);
    setView(next);
    location.hash = next;
  }
  const [scannedProfile, setScannedProfile] = useState(null);
  // Accounts copies the scan into its draft on mount. Don't reuse it on later mounts.
  useEffect(() => {
    if (scannedProfile) setScannedProfile(null);
  }, [scannedProfile]);
  function importMerchant(raw) {
    let profile;
    try {
      profile = decodeBusiness(raw).profile;
    } catch (error) {
      throw new Error("Read only. " + error.message);
    }
    setDraft(null);
    setEditing(false);
    select(profile.network);
    setScannedProfile(profile);
    bump((v) => v + 1);
    go("settings");
  }
  function choose(next, stay = false) {
    setDraft(null);
    const p =
      next === network
        ? current
        : data.profiles.find((x) => networkOf(x) === next);
    select(next);
    setEditing(false);
    commit({ ...data, active: p?.id || "" });
    if (!stay) go(p ? "generate" : "settings");
  }
  async function save(p) {
    const saved = await commit({
      ...data,
      profiles: [...data.profiles.filter((x) => x.id !== p.id), p],
      active: p.id,
    });
    if (!saved) return;
    bump((v) => v + 1);
    setEditing(false);
    go(mobile ? "generate" : "home");
  }
  function manage(action) {
    if (action === "edit") {
      setEditing(!editing);
      window.scrollTo(0, 0);
      return;
    }
    if (!confirm("Delete this account and its QR history?")) return;
    setEditing(false);
    commit({
      profiles: data.profiles.filter((p) => p !== current),
      active: profiles.find((p) => p !== current)?.id || "",
      history: data.history.filter((x) => x.profile !== current.id),
    });
  }
  function deleteHistory(rows) {
    if (!rows.length || !confirm("Delete " + rows.length + " QR history record(s)?")) return;
    const ids = new Set(rows.map((x) => x.bill));
    return commit({ ...data, history: data.history.filter((x) => !ids.has(x.bill)) });
  }
  const items = data.history.filter((x) => x.profile === current?.id);
  const title = tabs.find(([key]) => key.toLowerCase() === view)[2];
  const dashboard = !mobile && view === "home";
  const generator = dashboard || view === "generate";
  useEffect(() => {
    window.scrollTo(0, 0);
    toggle(false);
    setProfileOpen(false);
    document.title = title + " · Pay Profile";
  }, [view]);
  const install = () => {
    toggle(false);
    window.dispatchEvent(new Event("pay-profile-install"));
  };
  const selectors = (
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
  );
  return (
    <div className={mobile ? "wallet" : "desk"}>
      {!mobile && (
        <aside className="sidebar">
          <Brand />
          <small>WORKSPACE</small>
          <nav aria-label="Workspace">
            <Navigation view={view} go={go} />
          </nav>
          <div className="more">
            <small>RESOURCES</small>
            <Links />
          </div>
          <div className="device">
            <ShieldCheck />
            <div>
              <strong>{user ? status : "Stored locally"}</strong>
              <small>
                {user
                  ? "Accounts and history sync with Google sign-in."
                  : "Accounts and QR history stay in this browser."}
              </small>
            </div>
          </div>
        </aside>
      )}
      <div className="workspace">
        <header>
          {mobile ? (
            <button id="mobileBrandMenu" className="brand" type="button" aria-label="Pay Profile menu" aria-expanded={open} onClick={() => { setProfileOpen(false); toggle(!open); }} style={{background:"transparent", color:"inherit", padding:0, border:0}}>
              <span><QrCode size={25} strokeWidth={2.6} /></span> Pay Profile
            </button>
          ) : (
            <>
              <div className="crumb">
                Workspace
                <ChevronRight />
                <strong>{title}</strong>
              </div>
              <div className="today">
                <CalendarDays />
                {new Intl.DateTimeFormat("en-GB", {
                  dateStyle: "medium",
                }).format(new Date())}
              </div>
            </>
          )}
          <div className="tools">
            {!mobile && <span className="syncState" role="status">
              {status}
            </span>}
            {!mobile && (
              <button className="install" onClick={install}>
                <Download />
                Install app
              </button>
            )}
            <button type="button" className="themeToggle">
              <span className="night" title="Switch to dark mode">
                <Moon aria-hidden="true" />
                <span>Dark mode</span>
              </span>
              <span className="day" title="Switch to light mode">
                <Sun aria-hidden="true" />
                <span>Light mode</span>
              </span>
            </button>
            {mobile ? <button id="mobileProfileBtn" type="button" aria-label={user ? "Google profile" : "Guest profile"} aria-expanded={profileOpen} onClick={() => { toggle(false); setProfileOpen(!profileOpen); }} style={{display:"flex",alignItems:"center",gap:4,color:"inherit",background:"transparent",border:0,padding:0}}>{user?.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" style={{width:32,height:32,borderRadius:"50%"}} /> : <UserRound size={25} />}<small>{user ? "Google" : "Guest"}</small></button> : <button
              id="settingsMenuBtn"
              aria-label="More options"
              aria-expanded={open}
              onClick={() => toggle(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>}
            {profileOpen && mobile && <div id="settingsMenu" className="open">{user?.displayName && <strong>{user.displayName}</strong>}{accountMenu}</div>}
            {open && (
              <div id="settingsMenu" className="open" style={mobile ? {position:"fixed",left:12,right:"auto",top:"calc(65px + env(safe-area-inset-top))"} : undefined}>
                {!mobile && accountMenu}
                <button onClick={install}>
                  <Download />
                  Install app
                </button>
                {!mobile && <button
                  onClick={() => {
                    toggle(false);
                    go("settings");
                  }}
                >
                  <Wallet />
                  Manage accounts
                </button>}
                {mobile ? <>
                  <a href="about.html"><Info /> About</a>
                  <a href="contact.html"><Mail /> Contact</a>
                </> : <Links />}
              </div>
            )}
          </div>
        </header>
        <main>
          {warning && (
            <p className="syncWarning" role="alert">
              {warning}
            </p>
          )}
          {!mobile && (
            <div className="pageTitle between">
              <h1>{dashboard ? "Payment overview" : title}</h1>
              {view !== "reader" && (
                <button
                  className="btn secondary"
                  id="homeScan"
                  onClick={() => go("reader")}
                >
                  <ScanLine />
                  Scan QR
                </button>
              )}
            </div>
          )}
          {dashboard && <Metrics data={data} />}
          {mobile && view === "home" && (
            <WalletHome
              {...{ current, items, data, choose, network, go, switchAccount }}
            />
          )}
          {(view === "settings" || (mobile && view === "history")) && selectors}
          <Accounts
            key={[network, JSON.stringify(current), editing, revision].join(
              "-",
            )}
            network={network}
            current={current}
            active={view === "settings"}
            initialProfile={scannedProfile}
            edit={editing ? current : null}
            save={save}
            manage={manage}
          />
          <Generate
            key={[network, JSON.stringify(current, current ? Object.keys(current).sort() : undefined), revision].join("-")}
            active={generator}
            mobile={mobile}
            network={network}
            selectors={generator ? selectors : null}
            profile={current}
            setup={setup}
            draft={draft?.network === network ? draft : null}
            clearDraft={() => setDraft(null)}
            record={(x) =>
              commit({ ...data, history: [x, ...data.history].slice(0, 100) })
            }
          />
          {view === "reader" && (
            <section className="panel" id="readerPanel">
              <h2>Read a merchant QR</h2>
              <p>
                Upload a photo, use the camera or paste QR text. Images stay on
                this device. Static Fonepay and NepalPay merchant QRs fill in a new account for review.
              </p>
              <Scanner active onRead={importMerchant} />
              <p className="small">
                Verify ownership with the bank or payment network.
              </p>
            </section>
          )}

          {dashboard && <Ledger compact go={go} data={data} />}
          {view === "history" &&
            (mobile ? (
              <>
                <button className="btn secondary" disabled={!items.length} onClick={() => deleteHistory(items)}>Clear account history</button>
                <WalletRows items={items} onDelete={(x) => deleteHistory([x])} />
                <p className="caption">
                  QR history for the selected account. Payments are not
                  verified.
                </p>
              </>
            ) : (
              <Ledger data={data} go={go} onDelete={deleteHistory} />
            ))}
        </main>
      </div>
      {mobile && (
        <nav className="bottom" aria-label="Mobile navigation">
          <Navigation mobile view={view} go={go} />
        </nav>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Session View={App} />);
