export const empty = { profiles: [], history: [], active: "" };
const same = (a, b) =>
  JSON.stringify(a, a && Object.keys(a).sort()) ===
  JSON.stringify(b, b && Object.keys(b).sort());

// Reapply only the local changes to the latest transaction snapshot.
export function merge(before, after, remote) {
  const profiles = new Map(remote.profiles.map((p) => [p.id, p]));
  const previous = new Map(before.profiles.map((p) => [p.id, p]));
  const wanted = new Map(after.profiles.map((p) => [p.id, p]));
  for (const id of new Set([...previous.keys(), ...wanted.keys()])) {
    const old = previous.get(id),
      next = wanted.get(id),
      current = profiles.get(id);
    if (same(old, next) || same(current, next)) continue;
    if (!same(old, current)) throw new Error("conflict");
    if (next) profiles.set(id, next);
    else profiles.delete(id);
  }
  if (profiles.size > 100) throw new Error("limit");
  const seen = new Set(before.history.map((x) => x.bill));
  const retained = new Set(after.history.map((x) => x.bill));
  const removed = new Set([...seen].filter((bill) => !retained.has(bill)));
  const additions = after.history.filter((x) => !seen.has(x.bill));
  for (const item of additions) {
    if (
      !profiles.has(item.profile) ||
      !same(wanted.get(item.profile), profiles.get(item.profile))
    )
      throw new Error("conflict");
  }
  const bills = new Set();
  const history = [...additions, ...remote.history]
    .filter((x) => {
      if (removed.has(x.bill) || !profiles.has(x.profile) || bills.has(x.bill)) return false;
      bills.add(x.bill);
      return true;
    })
    .slice(0, 100);
  const active = before.active === after.active ? remote.active : after.active;
  return {
    profiles: [...profiles.values()],
    history,
    active: profiles.has(active) ? active : "",
  };
}

export function importGuest(data, guest) {
  const known = new Set(data.profiles.map((p) => p.id));
  const bills = new Set(data.history.map((x) => x.bill));
  return {
    profiles: [
      ...data.profiles,
      ...guest.profiles.filter((p) => !known.has(p.id)),
    ],
    history: [
      ...data.history,
      ...guest.history.filter((x) => !bills.has(x.bill)),
    ].slice(0, 100),
    active: data.active || guest.active || "",
  };
}
