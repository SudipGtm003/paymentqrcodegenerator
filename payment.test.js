import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPayload,
  inspectBusiness,
  decodeBusiness,
  tlv,
  crc16,
  readerShow,
} from "./src/payment.js";
const name = "Demo",
  bill = "BILL00000001";
for (const network of ["Fonepay", "NepalPay"]) {
  test(
    network + " static import, dynamic generation and read-only checks",
    () => {
      const account =
        network === "Fonepay"
          ? tlv("00", "fonepay.com") + tlv("07", "0000000000000000")
          : tlv("00", "NCHLDEMO");
      const text =
        "000201010211" +
        tlv("26", account) +
        "5204541153035245802NP5904Demo6004Test" +
        tlv("62", tlv("07", "000000")) +
        "6304";
      const raw = text + crc16(text);
      const p = decodeBusiness(raw).profile;
      assert.equal(p.network, network);
      assert.throws(() => decodeBusiness(text + "XXXX"));
      assert.throws(() =>
        buildPayload({ ...p, name: "Edited" }, "10", "Tea", bill),
      );
      const { payload } = buildPayload(p, "10.50", "Tea", bill);
      const rows = Object.fromEntries(readerShow(payload));
      assert.equal(rows.Network, network);
      assert.equal(rows.Purpose, "Tea");
      assert.equal(rows.Amount, network === "Fonepay" ? "Rs 10.50" : "Rs 10.5");
      assert.equal(rows["Bill number"], bill);
      assert.equal(rows.Checksum, "Matches");
      assert.equal(inspectBusiness(payload).kind, "12");
      assert.throws(() => decodeBusiness(payload));
    },
  );
}
test("Global IME preserves leading zeros and rejects invalid amounts", () => {
  const p = {
    type: "personal",
    bankName: "global",
    bankCode: "GLBBNPKA",
    accountNumber: "00000000000000",
    name,
  };
  const data = JSON.parse(buildPayload(p, "10.00", "Tea", bill).payload);
  assert.deepEqual(data, {
    accountName: name,
    accountNumber: p.accountNumber,
    bankCode: p.bankCode,
    amount: "10",
    remarks: "Tea",
  });
  for (const amount of ["0", "-1", "1.234"])
    assert.throws(() => buildPayload(p, amount, "Tea", bill));
});
test("Sanima encodes only account details", () => {
  const p = {
    type: "personal",
    bankName: "sanima",
    bankCode: "SNMANPKA",
    accountNumber: "000000",
    name,
    accountType: "Demo",
  };
  const data = JSON.parse(buildPayload(p, "12", "Tea", bill).payload);
  assert.deepEqual(Object.keys(data).sort(), [
    "accountName",
    "accountNumber",
    "accountType",
    "bankCode",
  ]);
});
