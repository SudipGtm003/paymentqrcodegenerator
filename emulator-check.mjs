import { initializeApp } from "firebase/app";
import {
  doc,
  getFirestore,
  connectFirestoreEmulator,
  onSnapshot,
  getDoc,
  setDoc,
  runTransaction,
} from "firebase/firestore";
import assert from "node:assert/strict";
let counter = 0;
function wallet(sub, provider = "google.com") {
  const db = getFirestore(
    initializeApp({ projectId: "demo-pay" }, "app" + ++counter),
  );
  connectFirestoreEmulator(
    db,
    "127.0.0.1",
    8787,
    sub
      ? {
          mockUserToken: {
            sub,
            firebase: { sign_in_provider: provider, identities: {} },
          },
        }
      : {},
  );
  return doc(db, "wallets", "alice");
}
const a = wallet("alice"),
  b = wallet("alice"),
  stranger = wallet("bob"),
  guest = wallet(),
  password = wallet("alice", "password");
const data = { profiles: [{ id: "test" }], history: [], active: "test" };
const received = new Promise((resolve, reject) =>
  onSnapshot(
    b,
    (s) => {
      if (s.exists()) resolve(s.data());
    },
    reject,
  ),
);
await runTransaction(a.firestore, async (tx) => {
  await tx.get(a);
  tx.set(a, data);
});
assert.deepEqual(await received, data);
console.log("PASS live snapshot between two clients");
for (const other of [stranger, guest, password]) {
  for (const p of [getDoc(other), setDoc(other, data)])
    await assert.rejects(p, { code: "permission-denied" });
}
await assert.rejects(setDoc(a, { ...data, extra: true }), {
  code: "permission-denied",
});
console.log("PASS cross-account, guest, non-Google and invalid write denials");
process.exit();
