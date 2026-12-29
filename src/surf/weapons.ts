export type Weapon = "gun" | "trident";
export const weapons = {
  gun: { name: "Harpoon gun", cue: "Harpoon hit", delay: 0.62, damage: 2 },
  trident: {
    name: "Storm trident",
    cue: "Trident hit",
    delay: 1.24,
    damage: 4,
  },
} as const;
export const weaponKey = "world0.surf.weapon";
export function savedWeapon(): Weapon {
  try {
    return localStorage.getItem(weaponKey) === "trident" ? "trident" : "gun";
  } catch {
    return "gun";
  }
}
