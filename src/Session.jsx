import { useEffect, useState, useRef } from "react";
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import { QrCode, LogIn, UserRound, LogOut, CloudUpload } from "lucide-react";
import { empty, merge, importGuest } from "./sync.js";

// Public web app identifiers. Firestore rules enforce access on the server.
const app = initializeApp({
  apiKey: "AIzaSyAXfweZarBpvhniZ_21UzZfhv_GAM2tGu8",
  authDomain: "pay-profile.firebaseapp.com",
  projectId: "pay-profile",
  appId: "1:800873048760:web:c5ae877178751b3eba224d",
});
const auth = initializeAuth(app, { persistence: browserSessionPersistence });
const store = "payProfile.manual.v1";
const guestMode = "payProfile.guestMode";
function rememberedGuest() {
  try { return localStorage.getItem(guestMode) === "1"; } catch { return false; }
}
function rememberGuest(enabled) {
  try {
    if (enabled) localStorage.setItem(guestMode, "1");
    else localStorage.removeItem(guestMode);
  } catch {}
}
function local() {
  try {
    const data = JSON.parse(localStorage.getItem(store));
    if (Array.isArray(data?.profiles) && Array.isArray(data.history))
      return data;
  } catch {}
  return empty;
}
function Gate({ children }) {
  return (
    <main className="welcome">
      <section>
        <div className="appMark">
          <QrCode size={36} />
        </div>
        <h1>Pay Profile</h1>
        {children}
      </section>
    </main>
  );
}
export default function Session({ View }) {
  const [user, setUser] = useState(undefined),
    [guest, setGuest] = useState(rememberedGuest),
    [busy, setBusy] = useState(false),
    [issue, error] = useState("");
  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        if (u) {
          rememberGuest(false);
          setGuest(false);
        }
        setBusy(false);
      }),
    [],
  );
  async function login() {
    setBusy(true);
    error("");
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider, browserPopupRedirectResolver);
    } catch (e) {
      error(
        e.code === "auth/popup-blocked"
          ? "Allow pop-ups for Google sign-in."
          : e.code === "auth/popup-closed-by-user"
            ? "Sign-in cancelled."
            : "Google sign-in failed. Check your connection or continue as guest.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function leave() {
    if (user) await signOut(auth);
    rememberGuest(false);
    setGuest(false);
    error("");
    location.hash = "home";
  }
  if (user || (user === null && guest))
    return <Workspace key={user?.uid || "guest"} {...{ View, user, leave }} />;
  return (
    <Gate>
      <p>
        Generate and scan payment QR codes for your business or personal
        accounts.
      </p>
      {user === undefined ? (
        <p role="status">Opening your workspace…</p>
      ) : (
        <>
          <button className="googleLogin" disabled={busy} onClick={login}>
            <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285f4"
                d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.3h6a5 5 0 0 1-2.2 3.3v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2"
              />
              <path
                fill="#34a853"
                d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8a6.7 6.7 0 0 1-10-3.5H2.1v2.8A11 11 0 0 0 12 23"
              />
              <path
                fill="#fbbc05"
                d="M5.8 14.1a7 7 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 10z"
              />
              <path
                fill="#ea4335"
                d="M12 5.4c1.7 0 3.2.6 4.4 1.7l3.2-3.2A11 11 0 0 0 2.1 7l3.7 2.9A6.6 6.6 0 0 1 12 5.4"
              />
            </svg>
            {busy ? "Signing in…" : "Continue with Google"}
          </button>
          <small>
            Automatically sync saved bank and merchant details and your last 100
            QR records across devices with Firebase.
          </small>
          <button disabled={busy} onClick={() => { rememberGuest(true); setGuest(true); }}>
            <UserRound />
            Continue as guest
          </button>
          <small>
            Keep data only in this browser. Anyone with access to this browser
            can see guest data.
          </small>
          {issue && <p role="alert">{issue}</p>}
        </>
      )}
    </Gate>
  );
}
function Workspace({ View, user, leave }) {
  const [data, setData] = useState(() => (user ? null : local())),
    [warning, warn] = useState(""),
    [busy, setBusy] = useState(false),
    [offline, setOffline] = useState(false),
    [failed, fail] = useState(false),
    [attempt, retry] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (!warning) return;
    const timer = setTimeout(() => warn(""), 8500);
    return () => clearTimeout(timer);
  }, [warning]);
  const [ref] = useState(() =>
    user ? doc(getFirestore(app), "wallets", user.uid) : null,
  );
  useEffect(() => {
    if (!ref) return;
    return onSnapshot(
      ref,
      { includeMetadataChanges: true },
      (s) => {
        setOffline(s.metadata.fromCache);
        if (!s.metadata.fromCache && !s.metadata.hasPendingWrites)
          setData(s.data() || empty);
      },
      () => fail(true),
    );
  }, [ref, attempt]);
  async function exit() {
    try {
      await leave();
    } catch {
      warn("Sign out failed. Please try again.");
    }
  }
  if (!data || failed)
    return (
      <Gate>
        <p role="status">
          {failed
            ? "Could not open cloud data."
            : offline
              ? "Waiting for a connection…"
              : "Loading your accounts…"}
        </p>
        {failed && (
          <button
            onClick={() => {
              fail(false);
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
        <button onClick={exit}>Sign out</button>
        {warning}
      </Gate>
    );
  async function commit(next) {
    if (lock.current) return false;
    warn("");
    if (!ref) {
      setData(next);
      try {
        localStorage.setItem(store, JSON.stringify(next));
      } catch {
        warn("Guest storage unavailable. Changes will be lost when you leave.");
      }
      return true;
    }
    if (offline || !navigator.onLine) {
      warn("No connection. Changes were not saved. Reconnect and try again.");
      return false;
    }
    lock.current = true;
    setBusy(true);
    try {
      const clean = JSON.parse(JSON.stringify(next));
      await runTransaction(
        ref.firestore,
        async (tx) => {
          const latest = (await tx.get(ref)).data() || empty;
          const updated = merge(data, clean, latest);
          tx.set(ref, updated);
        },
        { maxAttempts: 3 },
      );
      return true;
    } catch (e) {
      warn(
        e.message === "conflict"
          ? "This account changed on another device. Check the latest details and retry."
          : e.message === "limit"
            ? "Cloud storage supports up to 100 accounts."
            : "Cloud save failed. Check your connection and try again.",
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function transfer() {
    const source = local();
    if (!source.profiles.length)
      return warn("No guest accounts in this browser.");
    if (
      confirm(
        "Copy " +
          source.profiles.length +
          " guest account(s) and up to " +
          Math.min(source.history.length, 100) +
          " QR records, including bank details, to " +
          user.email +
          "? Existing cloud accounts take priority. Guest copies stay here.",
      )
    )
      commit(importGuest(data, source));
  }
  const status = user
    ? busy
      ? "Saving…"
      : offline
        ? "Offline"
        : "Synced"
    : "Guest";
  const accountMenu = (
    <>
      <div className="identity">
        {user?.email || "Guest mode"}
        <br />
        {user ? status : "Only in this browser"}
      </div>
      {user && (
        <button onClick={transfer}>
          <CloudUpload />
          Import guest data
        </button>
      )}
      <button onClick={exit} disabled={busy}>
        {user ? <LogOut /> : <LogIn />}
        {user ? "Sign out" : "Sign in with Google"}
      </button>
    </>
  );
  return (
    <>
      {busy && (
        <div className="saving" role="status">
          Saving to cloud…
        </div>
      )}
      <div inert={busy}>
        <View {...{ data, commit, status, accountMenu, warning, user }} />
      </div>
    </>
  );
}
