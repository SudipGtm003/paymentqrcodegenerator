import { useState, useRef } from "react";
import { drawQR, randomHex, buildPayload } from "./payment.js";
export default function Generate({ profile: p, record, active, setup }) {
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
      const { amount, remarks, bill } = result;
      record({ profile: p.id, amount, remarks, bill });
      status("Generated locally. Verify the recipient in the payment app.");
    } catch (e) {
      setQR(null);
      status(e.message);
    }
  }
  function download() {
    const a = document.createElement("a");
    a.href = canvas.current.toDataURL();
    a.download = qr.bill + ".png";
    a.click();
  }
  return (
    <section className="panel" id="generatePanel" hidden={!active}>
      <h2>Create a QR</h2>
      {!p ? (
        <button className="btn wide" onClick={setup}>
          Add an account first
        </button>
      ) : (
        <>
          <p id="activeRecipient">Active account · {p.name}</p>
          <div className="generator-grid">
            <div>
              <div className="notice">
                {display
                  ? "Sanima shares account details only. Enter amount and remarks manually in the payment app."
                  : personal
                    ? "Global IME auto-fill varies by payment app."
                    : p.network === "NepalPay"
                      ? "Live NepalPay compatibility remains unverified. Check all details."
                      : "Check the amount and recipient before paying."}{" "}
                QR history does not confirm payment.
              </div>
              <form
                id="paymentForm"
                onSubmit={generate}
                onInput={() => {
                  setQR(null);
                  status("");
                }}
              >
                <label>
                  Amount (NPR){display && " · display only"}
                  <input
                    id="amount"
                    name="amount"
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </label>
                <label>
                  Remarks{display && " · display only"}
                  <input
                    id="remarks"
                    name="remarks"
                    maxLength={25}
                    placeholder="e.g. bag"
                  />
                </label>
                <p className="small">
                  1–25 English letters, digits, spaces or hyphens.
                </p>
                <button className="btn wide" id="generate">
                  Generate {display && "account "}QR
                </button>
              </form>
            </div>
            <div>
              <div className="preview">
                <p>{p.name}</p>
                <div className="big">
                  {display && "Requested "}NPR {qr?.amount || "—"}
                </div>
                <p>{qr?.remarks}</p>
                <canvas
                  id="qrCanvas"
                  ref={canvas}
                  hidden={!qr}
                  aria-label="Generated QR"
                />
                {qr && (
                  <p className="small">
                    {personal ? "Local reference (not encoded)" : "Bill"} ·{" "}
                    {qr.bill}
                  </p>
                )}
                <p id="paymentStatus" role="status">
                  {msg}
                </p>
              </div>
              <button
                className="btn secondary wide"
                id="download"
                disabled={!qr}
                onClick={download}
              >
                Download QR PNG
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
