// Count real pickups, including restarts, independently of simulation resets.
// No storage is needed for replays or for other stunt sites.
export function skyhookAttempts(
  storage: () => Pick<Storage, "getItem" | "setItem"> = () =>
    window.localStorage,
) {
  const key = "world0.surf.skyhook.intros.v1";
  let count = 0;
  return () => {
    if (count >= 2) return 0;
    try {
      const store = storage();
      const seen = store.getItem(key);
      if (seen === "2") {
        count = 2;
        return 0;
      }
      if (seen === "1") count = 1;
      store.setItem(key, String(count + 1));
    } catch {
      // Private browsing can deny storage. The current ride still tracks attempts.
    }
    return ++count === 1 ? 1.25 : 0.68;
  };
}

function ease(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

// A free-water approach begins at the chase lens. A menu start can cut
// directly to the wide shot because the rider is already on the skid.
export function skyhookWeight(
  duration: number,
  age: number,
  flight: number,
  fromSea: boolean,
) {
  if (!duration || age >= duration) return 0;
  const engage = fromSea ? ease(age / (duration * 0.34)) : 1;
  const settle = 1 - ease((age / duration - 0.22) / 0.78);
  const release = flight < 0 ? 1 : 1 - ease(flight / 0.34);
  return engage * settle * release * (duration < 1 ? 0.64 : 1);
}
