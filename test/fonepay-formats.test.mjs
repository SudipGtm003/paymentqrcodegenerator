import test from "node:test";
import assert from "node:assert/strict";
import { buildPayload, crc16, decodeBusiness, tlv, validateProfile } from "../src/payment.js";

function sample(account, terminal) {
  const body = "000201010211" + tlv("26", tlv("00", "fonepay.com") + account)
    + "5204541153035245802NP5904TEST6004CITY" + tlv("62", tlv("07", terminal)) + "6304";
  return body + crc16(body);
}

test("numeric Fonepay payment IDs still accept 6 and 7 digit terminals", () => {
  for (const terminal of ["123456", "1234567"]) {
    const id = "0123456789012345";
    const { profile } = decodeBusiness(sample(tlv("07", id), terminal));
    assert.equal(profile.merchantId, id);
    assert.equal(profile.terminalId, terminal);
  }
});

test("Fonepay merchant codes retain their source account and leading zeros", () => {
  const account = tlv("01", "TEST01") + tlv("02", "01234");
  const { profile } = decodeBusiness(sample(account, "01234"));
  assert.equal(profile.merchantId, "TEST01");
  assert.equal(profile.terminalId, "01234");
  assert.throws(() => validateProfile({ ...profile, source: "" }));
  const { payload } = buildPayload(profile, "10", "Test", "123456");
  assert.ok(payload.includes(tlv("26", tlv("00", "fonepay.com") + account)));
  assert.throws(() => decodeBusiness(payload), /static QR/);
  assert.throws(() => decodeBusiness(sample(account, "01235")), /do not match/);
  assert.throws(() => decodeBusiness(sample(account + tlv("07", "bad"), "01234")));
  assert.throws(() => decodeBusiness(profile.source.replace("TEST01", "TEST02")), /checksum/);
});
