export type Weapon = "gun" | "trident";
export const weapons = {
  gun: { name: "Harpoon gun", cue: "Harpoon hit", delay: 0.62 },
  trident: {
    name: "Storm trident",
    cue: "Trident hit",
    delay: 1.24,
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

export type ShotMode = "basic" | "close" | "air";
export type Special = "heavy" | "ultimate";
export const moves = {
  gun: {
    basic: { name: "Harpoon", damage: 2 },
    close: { name: "Scattershot", damage: 3 },
    air: { name: "Dive bomb", damage: 5 },
    heavy: { name: "Depth charge", damage: 10 },
    ultimate: { name: "Barrage", damage: 24 },
  },
  trident: {
    basic: { name: "Lightning", damage: 4 },
    close: { name: "Forked bolt", damage: 6 },
    air: { name: "Skyfall", damage: 9 },
    heavy: { name: "Tidal guard", damage: 7 },
    ultimate: { name: "Tempest", damage: 18 },
  },
} as const;
export const heavyDelay = 7;
export function shotMode(distance: number, air: number): ShotMode {
  return air >= 1.5 ? "air" : distance < 10 ? "close" : "basic";
}
