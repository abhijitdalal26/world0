import { BoxGeometry } from "three";
import type { Model } from "./terrain";

type Project = { label: string; note: string; url: string; floating?: boolean };
export const solarSites: Record<string, Project> = {
  NEE: {
    label: "Solar power",
    note: "Florida Power & Light, a NextEra Energy subsidiary, operates solar generation alongside other sources and battery storage.",
    url: "https://www.fpl.com/about/company-profile.html",
  },
  "IBE.MC": {
    label: "Solar electricity",
    note: "Iberdrola commissioned the Núñez de Balboa photovoltaic plant in Badajoz, Spain. The rows of modules convert sunlight into electricity.",
    url: "https://www.iberdrola.com/about-us/power/solar-photovoltaic-energy/nunez-de-balboa-photovoltaic-plant",
  },
  "ENEL.MI": {
    label: "Solar generation",
    note: "Enel Green Power’s Villanueva project in Coahuila, Mexico, illustrates how large arrays of photovoltaic modules work together.",
    url: "https://www.enelgreenpower.com/content/dam/enel-egp/documenti/chi-siamo/years-of-records/Book-years-of-records.pdf#page=147",
  },
  TTE: {
    label: "Solar power",
    floating: true,
    note: "TotalEnergies and Holcim inaugurated a floating solar plant in Belgium. Floating supports let the panels use a water surface to supply an industrial site.",
    url: "https://totalenergies.com/newsroom/belgium-totalenergies-and-holcim-inaugurate-europes-largest-floating-solar-power-plant-dedicated-to-self-consumption/?lang=eng",
  },
  "601669.SS": {
    label: "Solar farms",
    note: "POWERCHINA built Solar Palmira III in Colombia for its owner, Celsia Colombia. This exhibit represents construction work.",
    url: "https://en.powerchina.cn/2026-07/17/c_829100.htm",
  },
};
export function solarDistrict(id: string, part: number) {
  return part === 0 && !!solarSites[id];
}
const tilt = new BoxGeometry(1, 0.045, 1).rotateX(0.38);
export function solarField(m: Model, id: string, mini = false) {
  const floating = solarSites[id].floating;
  const w = mini ? 1.04 : 3.38,
    d = mini ? 1.94 : 2.32,
    x = mini ? -1.65 : 0,
    z = mini ? -0.82 : 0;
  const cols = mini ? 3 : 8,
    rows = mini ? 5 : 4;
  const pitch = d / (rows + 1),
    step = w / (cols + 0.65);
  const b = m.box.bind(m);
  b(x, 0.045, z, w, 0.09, d, floating ? "#27b8ca" : "#88b95e");
  for (let j = 0; j < rows; j++) {
    const v = z + (j - rows / 2) * pitch,
      rise = pitch * 0.48;
    b(
      x,
      0.115,
      v,
      step * cols,
      0.055,
      pitch * 0.47,
      floating ? "#e2f7ff" : "#64824a",
    );
    for (let k = 0; k < cols; k++) {
      const u = x + (k - (cols - 1) / 2) * step;
      b(u, 0.1 + rise / 2, v, 0.05, rise, 0.055, "#dbe7ea");
      m.solid(
        tilt,
        u,
        0.11 + rise,
        v,
        step * 0.99,
        pitch * 0.82,
        pitch * 0.82,
        "#bddbec",
      );
      for (let h = 0; h < (mini ? 1 : 2); h++)
        m.solid(
          tilt,
          u + (mini ? 0 : (h - 0.5) * step * 0.46),
          0.128 + rise,
          v,
          step * (mini ? 0.9 : 0.434),
          pitch * 0.75,
          pitch * 0.75,
          (j + k) % 3 ? "#163c88" : "#2255a6",
        );
    }
  }
  const front = z + d / 2 - pitch * 0.55;
  b(x, 0.12, front, w * 0.97, 0.055, pitch * 0.56, "#efdcb7");
  b(x + w * 0.29, 0.259, front, w * 0.24, 0.23, pitch * 0.55, "#f7faff");
  b(x + w * 0.29, 0.382, front, w * 0.25, 0.03, pitch * 0.6, "#40576a");
  if (!mini)
    for (let j = 0; j < 8; j++)
      b(
        x + w * 0.29 + (j - 3.5) * 0.076,
        0.26,
        front + pitch * 0.28,
        0.039,
        0.122,
        0.016,
        "#40576a",
      );
}
