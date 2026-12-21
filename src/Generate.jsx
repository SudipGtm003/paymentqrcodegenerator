import {
  QrCode,
  Share2,
  Download,
  Plus,
  ArrowLeft,
  Scan,
  ShieldCheck,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { drawQR, randomHex, buildPayload } from "./payment.js";
export default function Generate({
  profile: p,
  record,
  active,
  setup,
  mobile,
  selectors,
  network,
  draft,
  clearDraft,
}) {
  const [qr, setQR] = useState(null),
    [msg, status] = useState("");
  const canvas = useRef();
  const display = p?.bankName === "sanima",
    personal = p?.type === "personal";
  function generate(e) {
    e.preventDefault();
    try {
      const form = new FormData(e.currentTarget);
      const result = buildPayload(
        p,
        form.get("amount"),
        form.get("remarks"),
        "BILL" + randomHex(8),
      );
      drawQR(canvas.current, result.payload);
      setQR(result);
      if (mobile)
        requestAnimationFrame(() =>
          canvas.current
            ?.closest(".preview")
            .scrollIntoView({ block: "center" }),
        );
      const { amount, remarks, bill } = result;
      record({ profile: p.id, amount, remarks, bill });
      status("Generated locally. Verify the recipient in the payment app.");
    } catch (e) {
      setQR(null);
      status(e.message);
    }
  }
  const [amount, setAmount] = useState(draft?.amount || "");
  const [remarks, setRemarks] = useState(draft?.remarks || "");
  useEffect(() => {
    if (active && draft && p) clearDraft();
  }, [active, draft, p, clearDraft]);
  function addAccount() {
    setup(!p ? { amount, remarks } : null);
  }
  async function share() {
    const blob = await new Promise((resolve) => canvas.current.toBlob(resolve));
    if (!blob) {
      status("Could not prepare the image. Download the PNG instead.");
      return;
    }
    const files = [new File([blob], qr.bill + ".png", { type: "image/png" })];
    try {
      if (!navigator.canShare?.({ files })) {
        status("File sharing is unavailable. Download the PNG instead.");
        return;
      }
      await navigator.share({ files });
    } catch (e) {
      if (e.name !== "AbortError")
        status("Could not share. Download the PNG instead.");
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = canvas.current.toDataURL();
    a.download = qr.bill + ".png";
    a.click();
  }
  const hint = display
    ? "Sanima shares account details only. Enter amount and remarks in the payment app."
    : personal
      ? "Global IME auto-fill varies by payment app."
      : p?.network === "NepalPay"
        ? "Live NepalPay compatibility is unverified. Check all details."
        : "Verify the recipient and amount before paying.";
  const editing = !mobile || !qr;
  return (
    <section id="generatePanel" hidden={!active}>
      <section className="panel composer" hidden={!editing}>
        {!mobile && (
          <div className="between">
            <h2>Create payment QR</h2>
            <button className="link" id="homeCreate" onClick={addAccount}>
              <Plus />
              Add account
            </button>
          </div>
        )}
        {selectors}
        {!p && mobile ? (
          <button id="addFirst" className="btn wide" onClick={addAccount}>
            <Plus />
            Add {network} account
          </button>
        ) : (
          <>
            <form
              id="paymentForm"
              onSubmit={
                p
                  ? generate
                  : (e) => {
                      e.preventDefault();
                      addAccount();
                    }
              }
              onInput={() => {
                setQR(null);
                status("");
              }}
            >
              <label className="amountLabel">
                Amount{display && " (display only)"}
                <span className="money">
                  <b>NPR</b>
                  <input
                    id="amount"
                    autoComplete="off"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    inputMode="decimal"
                    name="amount"
                    placeholder="0.00"
                    maxLength={13}
                  />
                </span>
              </label>
              <div className="presets">
                {[100, 500, 1000, 2000].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={amount === String(value)}
                    onClick={() => {
                      setAmount(String(value));
                      setQR(null);
                      status("");
                    }}
                  >
                    {value.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
              <label>
                Remarks{display && " (display only)"}
                <input
                  name="remarks"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  id="remarks"
                  maxLength="25"
                  placeholder="e.g. Order 1024"
                  autoComplete="off"
                />
              </label>
              <small>Up to 25 letters, digits, spaces or hyphens.</small>
              {p ? (
                <button className="btn wide" id="generate">
                  <QrCode />
                  Generate {display && "account "}QR
                </button>
              ) : (
                <button className="btn wide" type="button" onClick={addAccount}>
                  <Plus />
                  Set up {network} to continue
                </button>
              )}
            </form>
            {mobile && <p className="caption">{hint}</p>}
          </>
        )}
        {!qr && msg && <p role="alert">{msg}</p>}
      </section>
      <section className="panel result" hidden={mobile && !qr}>
        <div className="between">
          <h2>{mobile ? "Your QR code" : "QR preview"}</h2>
          {mobile ? (
            <button
              className="link"
              onClick={() => {
                setQR(null);
                status("");
                window.scrollTo(0, 0);
              }}
            >
              <ArrowLeft /> Edit
            </button>
          ) : (
            <span className="tag">{network}</span>
          )}
        </div>
        <div className={qr ? "preview ready" : "preview"}>
          {!qr && (
            <>
              <div className="placeholder">
                <Scan />
                <QrCode />
              </div>
              <strong>Your QR will appear here</strong>
              <small>
                {p
                  ? "Enter an amount and remarks to generate a QR."
                  : "Add a receiving account to get started."}
              </small>
            </>
          )}
          <canvas
            id="qrCanvas"
            hidden={!qr}
            ref={canvas}
            aria-label="Generated QR"
          />
          {qr && (
            <>
              <b className="total">
                {display && "Requested "}NPR {qr.amount}
              </b>
              <strong>{p.name}</strong>
              <p>{qr.remarks}</p>
              <small>
                {personal ? "Local reference" : "Bill"} · {qr.bill}
              </small>
            </>
          )}
        </div>
        {qr && (
          <>
            <p id="paymentStatus" role="status">
              {msg}
            </p>
            <div className="qrActions">
              <button
                id="download"
                className="btn secondary"
                onClick={download}
              >
                <Download />
                Download PNG
              </button>
              {mobile && navigator.share && (
                <button className="btn" onClick={share}>
                  <Share2 /> Share QR
                </button>
              )}
            </div>
          </>
        )}
        {!qr && (
          <p className="caption">
            <ShieldCheck />
            Generated locally on this device
          </p>
        )}
        {(!mobile || qr) && <small>{hint}</small>}
      </section>
    </section>
  );
}
