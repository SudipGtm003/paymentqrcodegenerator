import { ImageUp, Camera } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { decodeBusiness, readerShow } from "./payment.js";
async function scanImage(image, sizes) {
  // The provided reader uses jsQR and retries several image sizes. Bundle it locally.
  const w = image.videoWidth || image.naturalWidth || image.width,
    h = image.videoHeight || image.naturalHeight || image.height;
  if (!w || !h) return [];
  if (typeof jsQR === "function") {
    const c = document.createElement("canvas"),
      g = c.getContext("2d", { willReadFrequently: true });
    if (g)
      for (const max of sizes) {
        const k = Math.min(1, max / Math.max(w, h));
        c.width = Math.max(1, Math.round(w * k));
        c.height = Math.max(1, Math.round(h * k));
        g.drawImage(image, 0, 0, c.width, c.height);
        const hit = jsQR(
          g.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
          { inversionAttempts: "attemptBoth" },
        );
        if (hit?.data) return [{ rawValue: hit.data }];
      }
  }
  if (typeof BarcodeDetector !== "undefined") {
    try {
      return await new BarcodeDetector({ formats: ["qr_code"] }).detect(image);
    } catch (_) {}
  }
  return [];
}
export default function Scanner({
  active,
  importing = false,
  initialRaw = "",
  onRead,
  onReset,
  manual,
}) {
  const [raw, setRaw] = useState(initialRaw),
    [rows, setRows] = useState([]),
    [msg, setMsg] = useState(""),
    [live, setLive] = useState(false);
  const video = useRef(),
    session = useRef(0),
    stream = useRef();
  function stop() {
    session.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setLive(false);
  }
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    if (!active) stop();
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
    };
  }, [active]);
  function reset(value = "") {
    stop();
    setRaw(value);
    setRows([]);
    setMsg("");
    onReset?.();
  }
  function read(text, extract = false) {
    reset(text);
    try {
      const result = readerShow(text);
      setRows(result);
      if (extract) {
        onRead(decodeBusiness(text).profile);
      } else {
        setMsg("QR scanned. Select Extract QR details to fill the form.");
      }
    } catch (e) {
      setMsg(e.message);
    }
  }
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    reset();
    const id = session.current,
      url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const hits = await scanImage(img, [1600, 1000, 700, 2400, 3200]);
      if (id !== session.current) return;
      if (hits.length !== 1)
        throw Error("Crop closer to a single QR or paste its text.");
      read(hits[0].rawValue);
    } catch (e) {
      if (id === session.current) setMsg(e.message);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  async function start() {
    reset();
    const id = session.current;
    setLive(true);
    try {
      const camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      if (id !== session.current) {
        camera.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = camera;
      const v = video.current;
      v.srcObject = camera;
      await v.play();
      while (id === session.current) {
        const hits = await scanImage(v, [1000, 700]);
        if (id !== session.current) return;
        if (hits.length === 1) {
          read(hits[0].rawValue);
          return;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch {
      if (id === session.current) {
        stop();
        setMsg(
          "Camera unavailable. Use HTTPS, allow access or upload a photo.",
        );
      }
    }
  }
  const fileId = importing ? "qrPhoto" : "readerFile";
  return (
    <div className="recipient">
      <button
        type="button"
        onClick={() => document.getElementById(fileId).click()}
        className="btn secondary file-label"
      >
        <ImageUp /> Choose QR image
      </button>
      <input
        hidden
        id={fileId}
        type="file"
        accept="image/*"
        onChange={upload}
      />
      <div className="actions">
        <button
          className="btn secondary"
          type="button"
          onClick={live ? stop : start}
        >
          <Camera />
          {live ? "Stop camera" : "Open camera"}
        </button>
      </div>
      <video
        hidden={!live}
        playsInline
        muted
        ref={video}
        style={{ width: "100%" }}
      />
      <label>
        Or paste decoded QR text
        <textarea
          id={importing ? "qrRaw" : "readerRaw"}
          value={raw}
          maxLength={4096}
          onChange={(e) => reset(e.target.value)}
        />
      </label>
      <div className="actions">
        <button
          type="button"
          id={importing ? "parseQR" : "readerGo"}
          className="btn secondary"
          disabled={!raw.trim() || live}
          onClick={() => read(raw, true)}
        >
          Extract QR details
        </button>
        {manual && (
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              reset();
              manual();
            }}
          >
            Use manual entry
          </button>
        )}
      </div>
      <p className="status" role="status">
        {msg}
      </p>
      {rows.length > 0 && (
        <div id={importing ? "readDetails" : "readerOut"}>
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
