import { useState } from "react";
import {
  validateProfile,
  ensureMatchingSource,
  inspectBusiness,
  decodeBusiness,
  randomHex,
} from "./payment.js";
import Scanner from "./Scanner.jsx";

const fields = [
  ["merchantId", "Merchant payment identifier", 40],
  ["terminalId", "Registered terminal ID", 25],
  ["mcc", "Merchant category code (MCC)", 4],
  ["city", "Business city / location", 15],
];
export default function Accounts({
  network,
  current,
  active,
  save,
  manage,
  edit,
  initialProfile,
}) {
  const personal = network === "Personal";
  const [draft, setDraft] = useState(edit || initialProfile || {}),
    [blocked, setBlocked] = useState(false),
    [confirmed, confirm] = useState(false),
    [message, status] = useState("");
  const bank = draft.bankName || "global",
    global = bank === "global";
  function update(next, block = false, msg = "") {
    setDraft(next);
    setBlocked(block);
    confirm(false);
    status(msg);
  }
  function read(raw) {
    const data = inspectBusiness(raw);
    if (data.profile.network !== network)
      throw Error(
        "Select " + data.profile.network + " first, then import again.",
      );
    try {
      decodeBusiness(raw);
    } catch (e) {
      update(data.profile, true, e.message);
      return;
    }
    update(
      data.profile,
      false,
      "Check the recipient and identifiers before saving.",
    );
  }
  function input([key, label, max]) {
    return (
      <div key={key}>
        <label htmlFor={key}>{label}</label>
        <input
          id={key}
          name={key}
          maxLength={max}
          autoComplete="off"
          inputMode={
            ["accountNumber", "mcc"].includes(key) ? "numeric" : "text"
          }
          value={draft[key] || ""}
          onChange={(e) => update({ ...draft, [key]: e.target.value }, blocked)}
        />
      </div>
    );
  }
  function submit(e) {
    e.preventDefault();
    try {
      if (blocked)
        throw Error("Import an original static QR or choose manual entry.");
      if (!confirmed) throw Error("Confirm the verified account details.");
      const profile = validateProfile({
        ...draft,
        id: edit?.id || randomHex(12),
        ...(personal
          ? {
              type: "personal",
              bankName: bank,
              bankCode: global ? "GLBBNPKA" : "SNMANPKA",
            }
          : { type: "business", network }),
      });
      if (!personal) ensureMatchingSource(profile);
      save(profile);
    } catch (e) {
      status(e.message);
    }
  }
  return (
    <section id="settingsPanel" className="panel" hidden={!active}>
      <h2>{edit ? "Edit account" : network + " account settings"}</h2>
      {current && (
        <button
          type="button"
          className="manageLink"
          onClick={() =>
            document
              .getElementById("manage")
              .scrollIntoView({ block: "center" })
          }
        >
          Manage {current.name} ↓
        </button>
      )}
      <form id="profileForm" onSubmit={submit}>
        {!personal && (
          <>
            {draft.source && !edit && !blocked && (
              <p role="status">{network} QR detected. Review the details below before saving.</p>
            )}
            <strong>Scan original {network} QR</strong>
            <p className="muted">
              {network === "NepalPay"
                ? "Original static QR required."
                : "Import a static QR or enter verified details manually."}{" "}
              Transaction QRs are read-only.
            </p>
            <Scanner
              active={active}
              importing
              onReset={() => update({}, true)}
              onRead={read}
              manual={network === "Fonepay" ? () => update({}) : null}
            />
          </>
        )}
        {input([
          "name",
          personal ? "Account holder name" : "Business name",
          personal ? 70 : 25,
        ])}
        {personal ? (
          <>
            <label>
              Bank
              <select
                id="bankName"
                value={bank}
                onChange={(e) =>
                  update({ bankName: e.target.value, name: draft.name })
                }
              >
                <option value="global">Global IME Bank</option>
                <option value="sanima">Sanima Bank</option>
              </select>
            </label>
            <label>
              Bank QR code identifier
              <input
                id="bankCode"
                readOnly
                value={global ? "GLBBNPKA" : "SNMANPKA"}
              />
            </label>
            {input([
              "accountNumber",
              global ? "Account number (14 digits)" : "Account number",
              30,
            ])}
            {!global &&
              input(["accountType", "Account type / product name", 70])}
          </>
        ) : (
          <>
            <label>
              Payment network
              <input id="network" readOnly value={network} />
            </label>
            {fields.map(input)}
          </>
        )}
        <label className="confirm">
          <input
            type="checkbox"
            id="permission"
            checked={confirmed}
            onChange={(e) => confirm(e.target.checked)}
          />
          I own or am authorized to use this account and have verified the
          entered payment identifiers.
        </label>
        <button className="btn wide">
          {edit ? "Save changes" : "Save account"}
        </button>
        <p role="status" id="setupStatus">
          {message}
        </p>
      </form>
      <div className="section" id="manage" hidden={!current}>
        <h2>Manage selected account</h2>
        <p>
          Guest data stays in this browser. Signed-in accounts sync to Firebase.
          Never enter PINs or passwords.
        </p>
        <div className="actions">
          <button
            id="edit"
            className="btn secondary"
            disabled={!current}
            onClick={() => manage("edit")}
          >
            {edit ? "Cancel editing" : "Edit"}
          </button>
          <button
            id="remove"
            className="btn danger"
            disabled={!current}
            onClick={() => manage("delete")}
          >
            Delete
          </button>
        </div>
      </div>
    </section>
  );
}
