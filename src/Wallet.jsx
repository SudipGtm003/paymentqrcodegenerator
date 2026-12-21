import { useRef } from "react";
import {
  Wallet,
  ChevronDown,
  ArrowUpRight,
  Plus,
  History,
  ScanLine,
  QrCode,
  UserRound,
  Landmark,
  Store,
  Check,
  ArrowRight,
  X,
  ReceiptText,
  Trash2,
} from "lucide-react";
import { networkOf } from "./payment.js";

function Himalaya() {
  return (
    <svg
      className="mountains"
      viewBox="0 0 420 225"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#fff4ab" />
          <stop offset="1" stopColor="#ffc850" />
        </linearGradient>
        <linearGradient id="shade">
          <stop stopColor="#007564" />
          <stop offset="1" stopColor="#007564" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="#eefbea" opacity=".14">
        <circle cx="339" cy="83" r="79" />
        <circle cx="339" cy="83" r="56" />
      </g>
      <circle cx="339" cy="83" r="35" fill="url(#sun)" />
      <path
        fill="#72ccb4"
        d="M0 163L76 94l32 22 54-35 37 36 37-23 13 8 23-22 33 24 25-14 35 12 55-43v166H0Z"
      />
      <path
        fill="#349e8c"
        d="M87 173l90-42 32 5 58-36 14-4 30-32 12 13 9 3 43 44 45-30v131H87Z"
      />
      <path
        fill="#e2fae8"
        d="M246 113l21-13 14-4 30-32 12 13 9 3 30 31-34-20-4 4-13-20-9 23-5-8-19 24 3-10Z"
      />
      <path fill="#137c70" d="M311 75l39 46-32-10 8 24-16-9-10-14Z" />
      <path
        fill="#006456"
        d="M128 203l51-45 46-11 43-24 27 12 58-27 14 4 53-26v139H0Z"
      />
      <path fill="#004f48" d="M0 125q85 5 151 32l51 21q120-4 218-54v101H0Z" />
      <g fill="#004f48">
        {Array.from({ length: 27 }, (_, i) => (
          <path
            key={i}
            transform={
              "translate(" +
              (255 + i * 6.5) +
              " " +
              (178 - i * i * 0.078) +
              ") scale(" +
              (0.5 + ((i * 7) % 9) / 9) +
              ")"
            }
            d="M0-26L-5-12H-3L-8-3H-2V1H2V-3H8L3-12H5Z"
          />
        ))}
      </g>
      <path fill="url(#shade)" d="M0 0h275v225H0z" />
      <g stroke="#f2ffdd" strokeWidth="1.5" fill="none" strokeLinecap="round">
        <path d="M240 46q6-2 11 4 2-7 9-8M263 56q4-1 7 3 2-5 6-5M281 30q4-2 7 2 2-4 6-5" />
      </g>
    </svg>
  );
}
export default function WalletHome({
  data,
  current,
  go,
  choose,
  switchAccount,
  items,
  network,
}) {
  const sheet = useRef(null);
  function create() {
    go(current ? "generate" : "settings");
  }
  return (
    <div id="homePanel" className="walletHome">
      <section className="pass">
        <Himalaya />
        <button className="switch" onClick={() => sheet.current.showModal()}>
          <Wallet />
          {current ? network : "My accounts"}
          <ChevronDown />
        </button>
        <h1>{current?.name || "Welcome!"}</h1>
        <p>{current ? "Ready to receive by QR" : "Set up your QR"}</p>
        <button className="gold" id="homeCreate" onClick={create}>
          {current ? <QrCode /> : <Plus />}
          {current ? "Create QR" : "Add account"}
        </button>
      </section>
      <div className="shortcuts">
        <button onClick={create}>
          <span>
            <QrCode />
          </span>
          Create QR
        </button>
        <button id="homeScan" onClick={() => go("reader")}>
          <span>
            <ScanLine />
          </span>
          Read QR
        </button>
        <button onClick={() => sheet.current.showModal()}>
          <span>
            <Wallet />
          </span>
          Accounts
        </button>
        <button onClick={() => go("history")}>
          <span>
            <History />
          </span>
          History
        </button>
      </div>
      <section className="walletBlock">
        <h2>Receive with</h2>
        <div className="channels">
          {[
            ["Fonepay", Store],
            ["NepalPay", Landmark],
            ["Personal", UserRound],
          ].map(([name, Icon]) => (
            <button key={name} onClick={() => choose(name)}>
              <span>
                <Icon />
              </span>
              {name}
            </button>
          ))}
        </div>
      </section>
      <section className="walletBlock">
        <div className="between">
          <h2>Recent activity</h2>
          <button className="link" onClick={() => go("history")}>
            See all <ArrowRight />
          </button>
        </div>
        <WalletRows items={items.slice(0, 3)} />
      </section>
      <dialog
        ref={sheet}
        className="accountSheet"
        aria-label="Choose account"
        onClick={(e) => {
          if (e.target === sheet.current) sheet.current.close();
        }}
      >
        <div>
          <div className="between">
            <h2>My accounts</h2>
            <button aria-label="Close" onClick={() => sheet.current.close()}>
              <X />
            </button>
          </div>
          {data.profiles.map((p) => (
            <button
              className="accountChoice"
              key={p.id}
              onClick={() => {
                switchAccount(p);
                sheet.current.close();
              }}
            >
              <Wallet />
              <span>
                {p.name}
                <small>{networkOf(p)}</small>
              </span>
              {p.id === current?.id && <Check />}
            </button>
          ))}
          <button className="btn wide" onClick={() => go("settings")}>
            <Plus />
            Add account
          </button>
        </div>
      </dialog>
    </div>
  );
}
export function WalletRows({ items, onDelete }) {
  return (
    <div className="walletRows">
      {items.length ? (
        items.map((x) => (
          <div className="history-item" key={x.bill}>
            <span className="mini">
              <ArrowUpRight />
            </span>
            <div>
              <strong>{x.remarks}</strong>
              <small>{x.bill}</small>
            </div>
            <b>NPR {x.amount}</b>
            {onDelete && <button className="link" aria-label="Delete QR record" onClick={() => onDelete(x)}><Trash2 /></button>}
          </div>
        ))
      ) : (
        <div className="quiet">
          <span>
            <ReceiptText />
          </span>
          <div>
            <strong>No QR codes yet</strong>
            <small>New QR codes will appear here.</small>
          </div>
        </div>
      )}
    </div>
  );
}
