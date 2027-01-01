const clean = (s) => String(s ?? "").trim();
function match(s, re, msg) {
  const v = clean(s);
  if (!re.test(v)) throw new Error(msg);
  return v;
}
// Short Fonepay codes require the original account block for generation.
const merchantCode = /^[A-Za-z0-9]{6}$/;
const paymentId = /^\d{16}$/;
function validateProfile(p) {
  if (p.type === "business") {
    const network = p.network || "Fonepay";
    if (!["Fonepay", "NepalPay"].includes(network))
      throw new Error("Unsupported payment network.");
    const np = network === "NepalPay";
    const coded = !np && p.source && merchantCode.test(clean(p.merchantId));
    if (np && !p.source)
      throw new Error(
        "NepalPay requires the original static QR; do not invent a merchant ID.",
      );
    return {
      ...p,
      network,
      name: match(
        p.name,
        /^[\x20-\x7E]{1,25}$/,
        "Enter the exact registered business name (1–25 ASCII characters).",
      ),
      merchantId: match(
        p.merchantId,
        np ? /^NCHL[A-Za-z0-9]{1,36}$/i : coded ? merchantCode : paymentId,
        "Enter the verified merchant payment identifier.",
      ),
      terminalId: match(
        p.terminalId,
        np ? /^[\x20-\x7E]{1,25}$/ : coded ? /^\d{5,7}$/ : /^\d{6,7}$/,
        "Enter the verified terminal ID or label.",
      ),
      mcc: match(p.mcc, /^\d{4}$/, "Enter the verified four-digit MCC."),
      city: match(
        p.city,
        /^[\x20-\x7E]{1,15}$/,
        "Enter the registered location (1–15 ASCII characters).",
      ),
    };
  }
  if (p.type === "personal") {
    if (!["global", "sanima"].includes(p.bankName))
      throw new Error("Select a supported bank.");
    const name = match(
      p.name,
      /^[\x20-\x7E]{1,70}$/,
      "Enter the exact account holder name (1–70 ASCII characters).",
    );
    const accountNumber = match(
      p.accountNumber,
      p.bankName === "global" ? /^\d{14}$/ : /^\d{6,30}$/,
      "Enter the exact bank account number in the supported format.",
    );
    const bankCode = p.bankName === "global" ? "GLBBNPKA" : "SNMANPKA";
    if (p.bankCode !== bankCode)
      throw new Error("Bank code does not match the selected bank.");
    return {
      ...p,
      name,
      accountNumber,
      bankCode,
      accountType:
        p.bankName === "global"
          ? ""
          : match(
              p.accountType,
              /^[\x20-\x7E]{1,70}$/,
              "Enter exact bank account product name.",
            ),
    };
  }
  throw new Error("Select account type.");
}
function tlv(tag, value) {
  if (!/^\d{2}$/.test(tag) || value.length < 1 || value.length > 99)
    throw new Error("Invalid EMV field length.");
  return tag + String(value.length).padStart(2, "0") + value;
}
function crc16(text) {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++)
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function parseTLV(raw) {
  if (!/^[\x20-\x7E]+$/.test(raw))
    throw new Error("QR must contain ASCII EMV fields.");
  const fields = [],
    seen = new Set();
  for (let i = 0; i < raw.length;) {
    const tag = raw.slice(i, i + 2),
      size = raw.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(size))
      throw new Error("Invalid QR tag or length.");
    const n = Number(size);
    if (!n || i + 4 + n > raw.length || seen.has(tag))
      throw new Error("Malformed or duplicate QR field.");
    fields.push({ tag, value: raw.slice(i + 4, i + 4 + n) });
    seen.add(tag);
    i += 4 + n;
  }
  return fields;
}
const field = (fields, tag) => fields.find((f) => f.tag === tag)?.value;
function inspectBusiness(raw) {
  raw = clean(raw);
  const fields = parseTLV(raw),
    last = fields[fields.length - 1];
  if (
    fields[0]?.tag !== "00" ||
    field(fields, "00") !== "01" ||
    !["11", "12"].includes(field(fields, "01")) ||
    last?.tag !== "63" ||
    last.value.length !== 4 ||
    crc16(raw.slice(0, -4)) !== last.value.toUpperCase()
  )
    throw new Error("Invalid EMV QR or checksum.");
  if (field(fields, "53") !== "524" || field(fields, "58") !== "NP")
    throw new Error("Only Nepalese NPR QR is supported.");
  const candidates = [];
  for (const f of fields.filter(
    (f) => Number(f.tag) >= 26 && Number(f.tag) <= 51,
  )) {
    try {
      const account = parseTLV(f.value),
        gui = field(account, "00") || "";
      if (gui.toLowerCase() === "fonepay.com")
        candidates.push({
          network: "Fonepay",
          payment: field(account, "07"),
          code: field(account, "01"),
          terminal: field(account, "02"),
        });
      else if (/^NCHL[A-Za-z0-9]+$/i.test(gui))
        candidates.push({ network: "NepalPay", merchantId: gui });
    } catch (_) {}
  }
  if (candidates.length !== 1)
    throw new Error(
      "Expected exactly one supported Fonepay or NepalPay account block.",
    );
  const extra = parseTLV(field(fields, "62") || "");
  const account = candidates[0];
  let merchantId = account.merchantId;
  if (account.network === "Fonepay") {
    if (account.payment !== undefined) {
      merchantId = match(account.payment, paymentId, "Invalid Fonepay payment ID.");
    } else {
      merchantId = match(account.code, merchantCode, "Invalid Fonepay merchant code.");
      if (!account.terminal || account.terminal !== field(extra, "07"))
        throw new Error("Fonepay terminal IDs do not match.");
    }
  }
  const profile = validateProfile({
    type: "business",
    network: account.network,
    merchantId,
    source: raw,
    name: field(fields, "59"),
    terminalId: field(extra, "07"),
    mcc: field(fields, "52"),
    city: field(fields, "60"),
  });
  return { raw, fields, extra, profile, kind: field(fields, "01") };
}
function decodeBusiness(raw) {
  const d = inspectBusiness(raw);
  if (d.kind !== "11" || field(d.fields, "54") || field(d.extra, "51"))
    throw new Error(
      "Use an original static QR with no transaction amount or provider reference.",
    );
  return d;
}
function ensureMatchingSource(profile) {
  if (!profile.source) {
    if (profile.network === "NepalPay")
      throw new Error("Original NepalPay QR required.");
    return null;
  }
  const d = decodeBusiness(profile.source);
  for (const k of [
    "network",
    "name",
    "merchantId",
    "terminalId",
    "mcc",
    "city",
  ])
    if ((profile[k] || (k === "network" ? "Fonepay" : "")) !== d.profile[k])
      throw new Error(
        "Scanned QR details were changed. Use the original values or choose manual entry.",
      );
  return d;
}
function setField(fields, tag, value) {
  const i = fields.findIndex((f) => f.tag === tag);
  if (i < 0) fields.push({ tag, value });
  else fields[i] = { tag, value };
}
function amountValue(v) {
  const s = match(
    v,
    /^\d{1,10}(?:\.\d{1,2})?$/,
    "Enter a positive amount with up to two decimals.",
  );
  const [a, b = ""] = s.split(".");
  const n = a.replace(/^0+(?=\d)/, "") + "." + b.padEnd(2, "0");
  if (n === "0.00") throw new Error("Amount must be greater than zero.");
  return n;
}
function remarksValue(v) {
  return match(
    v,
    /^[a-zA-Z0-9 -]{1,25}$/,
    "Enter 1–25 English letters, numbers, spaces or hyphens.",
  );
}
function randomHex(n) {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => x.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}
function buildPayload(p, amountInput, remarksInput, bill) {
  p = validateProfile(p);
  const amount = amountValue(amountInput),
    remarks = remarksValue(remarksInput);
  if (p.type === "personal") {
    if (p.bankName === "global") {
      // Exactly the five keys, order and string types in the genuine Global IME Dynamic QR samples.
      // The observed whole-number amount is represented as "10", not "10.00".
      const qrAmount = amount.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
      return {
        amount,
        remarks,
        bill,
        payload: JSON.stringify({
          bankCode: p.bankCode,
          accountName: p.name,
          accountNumber: p.accountNumber,
          amount: qrAmount,
          remarks,
        }),
      };
    }
    // Sanima account-sharing QR: original four-key JSON, with no invented dynamic fields.
    // The requested amount and remarks appear on the local screen only.
    return {
      amount,
      remarks,
      bill,
      payload: JSON.stringify({
        accountNumber: p.accountNumber,
        accountName: p.name,
        bankCode: p.bankCode,
        accountType: p.accountType,
      }),
    };
  }
  // Prefer the verified source payload: preserve fields like 02 and Fonepay-specific subfields.
  const source = ensureMatchingSource(p);
  if (source) {
    const fields = source.fields
      .filter((f) => !["54", "63"].includes(f.tag))
      .map((f) => (f.tag === "01" ? { tag: "01", value: "12" } : f));
    const encodedAmount =
      p.network === "NepalPay"
        ? amount.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")
        : amount;
    fields.splice(fields.findIndex((f) => f.tag === "53") + 1, 0, {
      tag: "54",
      value: encodedAmount,
    });
    const extra = parseTLV(field(fields, "62"));
    setField(extra, "01", bill);
    setField(extra, "08", remarks);
    extra.sort((a, b) => Number(a.tag) - Number(b.tag));
    setField(fields, "62", extra.map((f) => tlv(f.tag, f.value)).join(""));
    const body = fields.map((f) => tlv(f.tag, f.value)).join("") + "6304";
    return { amount, remarks, bill, payload: body + crc16(body) };
  }
  // EMV template reconstructed from the verified Fonepay merchant QR structure.
  // The supplied identifiers must be verified before use. No Fonepay-issued reference is fabricated.
  const account = tlv("00", "fonepay.com") + tlv("07", p.merchantId);
  const additional =
    tlv("01", bill) + tlv("07", p.terminalId) + tlv("08", remarks);
  const body =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("26", account) +
    tlv("52", p.mcc) +
    tlv("53", "524") +
    tlv("54", amount) +
    tlv("58", "NP") +
    tlv("59", p.name) +
    tlv("60", p.city) +
    tlv("62", additional) +
    "6304";
  return { amount, remarks, bill, payload: body + crc16(body) };
}
function drawQR(canvas, text) {
  const q = new QRCode(-1, 0);
  q.addData(text);
  q.make();
  const n = q.getModuleCount(),
    scale = 8,
    quiet = 4;
  canvas.width = canvas.height = (n + quiet * 2) * scale;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas unavailable.");
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#000";
  for (let r = 0; r < n; r++)
    for (let k = 0; k < n; k++)
      if (q.isDark(r, k))
        c.fillRect((k + quiet) * scale, (r + quiet) * scale, scale, scale);
}
function networkOf(p) {
  return p.type === "personal" ? "Personal" : p.network || "Fonepay";
}
function readerParse(s) {
  const d = {};
  let i = 0;
  while (i < s.length) {
    const h = s.slice(i, i + 4);
    if (!/^\d{4}$/.test(h)) throw Error("format");
    const n = +h.slice(2),
      v = s.substr(i + 4, n);
    if (v.length !== n) throw Error("format");
    d[h.slice(0, 2)] = v;
    i += 4 + n;
  }
  return d;
}
function readerCrc(s) {
  let c = 0xffff;
  for (const b of new TextEncoder().encode(s)) {
    c ^= b << 8;
    for (let k = 0; k < 8; k++)
      c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, "0");
}
const READER_MCC = {
  5311: "Department store",
  5411: "Grocery",
  5499: "Food store",
  5651: "Clothing",
  5661: "Shoes",
  5732: "Electronics",
  5812: "Restaurant",
  5814: "Fast food",
  5912: "Pharmacy",
  5948: "Bags, luggage and leather goods",
  5999: "Other retail",
  7011: "Hotel",
};
function readerShow(text) {
  text = (text || "").trim();
  let d,
    m = {},
    a = {};
  try {
    d = readerParse(text);
    if (d["00"] !== "01") throw Error("format");
    for (let t = 26; t <= 51; t++) {
      if (!d[t]) continue;
      try {
        const x = readerParse(d[t]);
        if (/fonepay|^NCHL/i.test(x["00"] || "")) {
          m = x;
          break;
        }
      } catch (e) {}
    }
    if (d["62"]) a = readerParse(d["62"]);
  } catch (e) {
    throw Error("Invalid merchant QR text.");
  }
  const valid = readerCrc(text.slice(0, -4)) === text.slice(-4).toUpperCase();
  const code = d["52"];
  const np = /^NCHL/i.test(m["00"] || "");
  let ref = a["51"];
  try {
    ref = (ref && readerParse(ref)["00"]) || ref;
  } catch (e) {}
  const rows = [
    ["Network", np ? "NepalPay" : m["00"] ? "Fonepay" : ""],
    [
      "QR type",
      d["01"] === "11" ? "Static" : d["01"] === "12" ? "Dynamic" : d["01"],
    ],
    ["Amount", d["54"] && "Rs " + d["54"]],
    ["Store", a["03"]],
    ["Purpose", a["08"]],
    ["Bill number", a["01"]],
    ["Reference", ref],
    ["Business name", d["59"]],
    ["Merchant identifier", np ? m["00"] : m["07"] || m["01"]],
    ["Terminal ID (terminal label)", a["07"]],
    [
      "Merchant category code",
      code && code + (READER_MCC[code] ? " (" + READER_MCC[code] + ")" : ""),
    ],
    ["City or location", [d["60"], d["58"]].filter(Boolean).join(", ")],
    ["Currency", d["53"] === "524" ? "524 (NPR)" : d["53"]],
    [
      "Checksum",
      valid ? "Matches" : "Does not match: the data may be damaged or edited",
    ],
  ];
  if (!m["00"]) throw Error("No Fonepay or NepalPay account block found.");
  return rows;
}
export {
  validateProfile,
  ensureMatchingSource,
  inspectBusiness,
  decodeBusiness,
  randomHex,
  buildPayload,
  drawQR,
  networkOf,
  readerShow,
  crc16,
  tlv,
};
