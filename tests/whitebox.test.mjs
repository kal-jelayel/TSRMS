// White-box tests for decryptPhone() (Phase 3, part a, test cases by Khaled).
// One test per basis path P1-P7 of the control flow graph.
import test from "node:test";
import assert from "node:assert/strict";
import { encryptPhone, decryptPhone } from "../lib/security/phoneEncryption.js";

const key1 = Buffer.alloc(32, 0x11);
const key2 = Buffer.alloc(32, 0x22);
const record = encryptPhone("0500000000", key1);
const [nonce, tag, ciphertext] = record.slice("enc:v1:".length).split(":");
const encoded = (bytes) => Buffer.alloc(bytes, 1).toString("base64url");

test("P1 valid record and correct key returns the phone number", () => {
  assert.equal(decryptPhone(record, key1), "0500000000");
});
test("P2 wrong prefix throws format error", () => {
  assert.throws(() => decryptPhone(record.replace("enc:v1:", "enc:v0:"), key1), /Unknown phone encryption format/);
});
test("P3 missing ciphertext part throws record error", () => {
  assert.throws(() => decryptPhone(`enc:v1:${nonce}:${tag}`, key1), /Invalid encrypted phone number/);
});
test("P4 invalid character throws record error", () => {
  assert.throws(() => decryptPhone(`${record}!`, key1), /Invalid encrypted phone number/);
});
test("P5 11-byte nonce throws record error", () => {
  assert.throws(() => decryptPhone(`enc:v1:${encoded(11)}:${tag}:${ciphertext}`, key1), /Invalid encrypted phone number/);
});
test("P6 15-byte tag throws record error", () => {
  assert.throws(() => decryptPhone(`enc:v1:${nonce}:${encoded(15)}:${ciphertext}`, key1), /Invalid encrypted phone number/);
});
test("P7 wrong key throws authentication error", () => {
  assert.throws(() => decryptPhone(record, key2), /authenticate/);
});
