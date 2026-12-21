import { QrCode, Share2, Download } from "lucide-react";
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
      if (matchMedia("(max-width:620px)").matches)
        requestAnimationFrame(() =>
          canvas.current
            ?.closest(".preview")
            .scrollIntoView({ block: "start" }),
        );
      const { amount, remarks, bill } = result;
      record({ profile: p.id, amount, remarks, bill });
      status("Generated locally. Verify the recipient in the payment app.");
    } catch (e) {
      setQR(null);
      status(e.message);
    }
  }
  const [amount, setAmount] = useState("");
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
  return (
    <section className="panel" id="generatePanel" hidden={!active}>
      {!p ? (
        <button className="btn wide" onClick={setup}>
          Add an account first
        </button>
      ) : (
        <>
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    name="amount"
                    inputMode="decimal"
                    placeholder="0.00"
                  />
                </label>
                <div className="presets">
                  {[100, 500, 1000, 2000].map((value) => (
                    <button
                      key={value}
                      type="button"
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
              <div className={qr ? "preview ready" : "preview"}>
                {!qr && <QrCode aria-hidden="true" />}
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
                <Download /> Download QR PNG
              </button>
              {qr && navigator.share && (
                <button
                  type="button"
                  className="btn wide share"
                  onClick={share}
                >
                  <Share2 />
                  Share QR
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
