import { facility } from "./facilities";
import { drawFacility } from "./facilityModels";
import { logisticsDepot } from "./logistics";
import { windSite, windModel } from "./wind";
import { solarSites, solarField } from "./solar";
import { hardware } from "./hardware";
import { vehicle } from "./vehicles";
import { display } from "./display";
import * as T from "three";
import { Model, ground } from "./terrain";
import { areasFor } from "./campus";
import type { Company, Island } from "./layout";

const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 40);
const rules: [string, RegExp][] = [
  ["Graphics card", /^(GeForce RTX|RTX PRO|Radeon|Intel Arc)$/i],
  [
    "Drink",
    /^(Pepsi|Coca-Cola Zero Sugar|Diet Coke|Sprite|Fanta|Minute Maid|Mountain Dew|Quaker drinks|Gatorade|Cold Brew|Frappuccino|Espresso|Powerade)$/i,
  ],
  ["Footwear", /^(Air Max|Air Force 1|Air Jordan|Converse)$/i],
  ["Tractor", /tractors|combines/i],
  [
    "Truck",
    /^(Semi|Freightliner Cascadia|Mercedes-Benz Actros|eActros|Western Star)$/i,
  ],
  ["Headset", /pico vr|vision pro|meta quest/i],
  [
    "Tablet",
    /^(Galaxy Tab|Kindle Paperwhite|Kindle|iPad Pro|iPad Air|iPad mini)$/i,
  ],
  [
    "Test circuit",
    /^(Robotaxi|Full Self-Driving \(Supervised\)|Actually Smart Summon|Autopark|Autopilot)$/i,
  ],
  [
    "Software",
    /^(Sentry Mode|Dashcam|Dog Mode|Camp Mode|Powershare|Virtual Power Plant|Autobidder)$/i,
  ],
  ["Charging", /^(Mobile Connector|Tesla Outlet Adapter)$/i],
  ["Capsule", /^(Crew Dragon|Cargo Dragon|Dragon)$/i],
  [
    "Satellite",
    /^(Smallsat Rideshare|Starlink Maritime|Direct to Cell|Starlink Aviation)$/i,
  ],
  ["Accessory", /Starlink (Pivot Mount|Pipe Adapter|Ethernet Cable)/i],
  ["Wi-Fi", /Starlink (Router Mini|Mesh)/i],
  ["Terminal", /^Starlink /i],
  [
    "Software",
    /^(watchOS|iPadOS|macOS|tvOS|Apple Intelligence|Xcode|Windows|Power BI|Power Apps|powerpoint|Apps?|Android Auto|Super Cruise|SYNC|Autopilot|Blu[eL]link|ProPILOT|iDrive|MBUX|Tizen|webOS|OpenVINO|One UI|Teamcenter|Gmail|Reddit Pro|Canva|Deep research|iMessage|FaceTime|Safari|Google Workspace|Google Ads|Google Meet|Google Translate|Word|Xbox Game Pass|Netflix Games|Developer Platform|G-SYNC|DLSS|Customer service|Google Docs|Docs|Sheets|Slides|Apple Pay|AirDrop|App Store|PayPal Checkout|Apple Maps|Adobe Express|Lightroom|Firefly|InDesign|Final Cut Pro|Logic Pro|Illustrator|Acrobat|After Effects|Premiere Pro|Tesla app)$/i,
  ],
  [
    "Spaceflight",
    /^(Starship|Falcon 9|Falcon Heavy|New Glenn|New Shepard|Dragon|Blue Moon)$/i,
  ],
  [
    "Console",
    /^(PlayStation 5|Nintendo Switch|Nintendo Switch 2|Xbox Series S|Xbox Series X|DualSense|Joy-Con)$/i,
  ],
  ["Appliance", /refrigerators|washers|washing machine|washtower|appliances/i],
  ["Grid battery", /^Megapack$/i],
  ["Home battery", /powerwall/i],
  ["Solar", /solar roof|solar panels|solar modules|solar farm/i],
  ["Charging", /wall connector|supercharger|charging|chargers/i],
  ["Robotics", /optimus|yumi|gofa|robotic|robot vacuum/i],
  ["Camera", /α|lumix|alpha camera|camera|^ring$|^blink$/i],
  ["Watch", /watch|wearable|smart band/i],
  ["Headset", /vision pro|meta quest|pico vr/i],
  ["Audio", /airpods|galaxy buds|pixel buds|headphones|earbuds/i],
  [
    "Phone",
    /iphone|pixel phones|galaxy [sz a]\b|xperia|redmi|poco|xiaomi phones|motorola phones/i,
  ],
  ["Tablet", /ipad|galaxy tab|kindle|fire tablet|xiaomi pad|surface pro/i],
  [
    "Computer",
    /macbook|surface laptop|galaxy book|thinkpad|legion|elitebook|omnibook|laptop|vivobook|ideapad|lg gram|yoga|alienware/i,
  ],
  [
    "Display",
    /television|oled|monitor|studio display|ultrasharp|bravia|imac|the frame|smart tv/i,
  ],
  [
    "Chip",
    /\b(gpu|cpu|ryzen|epyc|xeon|tpu|rtx|dram|hbm|ddr|nand|asic|chips?|exynos|blackwell|snapdragon|trainium|graviton|silicon|geforce|dimensity|chipset)|cortex-|apple silicon|wafer|semiconductor/i,
  ],
  [
    "Cloud",
    /cloud|hosting|ec2|amazon s3|data center|server|kubernetes|dynamodb|rack|superblade|poweredge|storage|dgx|hgx/i,
  ],
  [
    "Software",
    /\b(apps?|os|api|studio|mobile|browser|web|platform|suite|enterprise|software|sdk|ai|cuda|windows|copilot|excel|word|teams|outlook|gmail|maps|onedrive|ios|macos|android|chrome|search|codex|edge|office|chatgpt|claude|photoshop|salesforce|adobe|autopilot|autonomous|linux|llama|gemini|grok|github|cloudflare|azure|rocm|xcode|safari|siri|icloud|erp|sql|crm|oracle|java|db2|figma|jira|whatsapp|instagram|messenger|facebook|telegram)\b|full self-driving|hyperos|watchos|visionos|ipados|one ui|netbank|software|bitbucket|tiktok|cloudfront/i,
  ],
  [
    "Card",
    /cards?|visa|credit|debit|banking|payments?|mastercard|loans?|mortgage|savings/i,
  ],
  [
    "Network",
    /5g|broadband|wireless|wi-fi|fiber|antenna|starlink|satellite|network|telecom/i,
  ],
  [
    "Media",
    /streaming|music|netflix|disney|youtube|spotify|films|videos|podcasts?|gaming|game|playstation|xbox|nintendo/i,
  ],
  [
    "Aircraft",
    /dreamliner|aircraft|jet |^7[378]7|^a[23]\d\d|flights|air freight|gulfstream/i,
  ],
  [
    "Energy",
    /fuel|power|gas |oil|electricity|batter|petrol|natural gas|diesel|hydrogen|lubricant/i,
  ],
  [
    "Goods",
    /shipping|distribution|cargo|freight|logistics|delivery|marketplace|warehous/i,
  ],
];
export function category(c: Company, label: string) {
  if (c.id === "ASML") {
    if (/^(TWINSCAN|PAS 5500|Fab equipment)/.test(label)) return "Lithography";
    if (/^(YieldStar|HMI )/.test(label)) return "Wafer inspection";
    if (label === "Computational lithography") return "Software";
  }
  if (facility(c.id, label)) return "Facility";
  if (c.id === "PLD") {
    if (label === "Solar installations") return "Rooftop solar";
    if (label === "Logistics warehouses" || label === "Warehouse services")
      return "Logistics depot";
  }
  const turbine = windSite(c.id, label);
  if (turbine) return turbine.kind;
  if (solarSites[c.id]?.label === label) return "Solar farm";
  for (const [kind, re] of rules) if (re.test(label)) return kind;
  if (["TSLA", "BMW.DE", "TM", "F"].includes(c.id) || c.sector === "Mobility")
    return "Vehicle";
  if (["Pharma", "Health"].includes(c.sector)) return "Health";
  if (
    [
      "Banking",
      "Finance",
      "Payments",
      "Insurance",
      "Trading",
      "Investments",
    ].includes(c.sector)
  )
    return "Finance";
  if (["Retail", "Consumer", "Agriculture"].includes(c.sector)) return "Goods";
  if (
    ["Networks", "AI labs", "Enterprise", "Startups", "Services"].includes(
      c.sector,
    )
  )
    return "Software";
  if (c.sector === "Chips") return "Chip";
  return "Portfolio";
}
export function exhibit(i: Island, part: number) {
  const g = new T.Group(),
    m = new Model(),
    floor = new Model();
  const label = areasFor(i.company)[part],
    kind = category(i.company, label);
  const b = m.box.bind(m),
    blue = "#183a57",
    white = "#f8fafb",
    dark = "#142232",
    mint = "#23d6bb",
    gold = "#ffb04d",
    red = "#f14b40";
  const hue = Array.from(label).reduce(
    (n, c) => (n * 31 + c.charCodeAt(0)) | 0,
    0,
  );
  const accent = [mint, gold, "#5a95eb", "#af85ef", red][Math.abs(hue) % 5];
  const disk = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) => m.solid(cylinder, x, y, z, w, h, d, c);
  floor.solid(cylinder, 0, 0.06, 0, 5.3, 0.18, 5.3, blue);
  floor.solid(cylinder, 0, 0.17, 0, 5.1, 0.06, 5.1, mint);
  floor.solid(cylinder, 0, 0.23, 0, 5, 0.12, 5, white);
  floor.solid(cylinder, 0, 0.31, 0, 4.25, 0.06, 4.25, "#c0dee8");
  for (let j = 0; j < 48; j++) {
    const a = (j * Math.PI) / 24;
    floor.box(
      2.31 * Math.sin(a),
      0.3,
      2.31 * Math.cos(a),
      0.045,
      0.025,
      j % 4 ? 0.09 : 0.23,
      blue,
      a,
    );
  }
  const screen = (w: number, h: number, y: number) => {
    b(0, y, 0, w, h, 0.16, dark);
    b(0, y, 0.09, w * 0.93, h * 0.89, 0.02, blue);
    for (let j = 0; j < 5; j++)
      b(
        w * (j - 2) * 0.151,
        y - h * 0.09 + h * 0.035 * j,
        0.115,
        w * 0.095,
        h * (0.2 + 0.07 * j),
        0.025,
        j % 2 ? white : accent,
      );
    b(0, y - h * 0.33, 0.115, w * 0.78, 0.04, 0.02, mint);
  };
  const test = kind === "Test circuit";
  if (test) {
    floor.solid(cylinder, 0, 0.36, 0, 4.34, 0.06, 4.34, "#3d5165");
    floor.solid(cylinder, 0, 0.4, 0, 2.64, 0.05, 2.64, "#90d184");
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      floor.box(
        1.74 * Math.sin(a),
        0.398,
        1.74 * Math.cos(a),
        0.17,
        0.007,
        0.036,
        white,
        a,
      );
    }
    for (const x of [-0.7, 0.67]) {
      floor.solid(cylinder, x, 0.6, 0.01, 0.094, 0.41, 0.094, "#885833");
      floor.solid(
        new T.ConeGeometry(0.33, 0.83, 8),
        x,
        1,
        0.01,
        1,
        1,
        1,
        "#198266",
      );
    }
    floor.box(0, 0.61, 0, 0.25, 0.44, 0.25, white);
    floor.box(0, 0.68, 0.14, 0.15, 0.24, 0.035, mint);
  }
  const project = windSite(i.company.id, label);
  const rotors = project ? windModel(m, project) : [];
  const site = facility(i.company.id, label);
  if (site) drawFacility(m, site);
  else if (!project)
    switch (kind) {
      case "Lithography":
      case "Wafer inspection": {
        // Illustrative cutaway. A patterned wafer sits beneath the optical column.
        const scanner = kind === "Lithography";
        const trim = scanner ? "#216ac2" : mint;
        b(0, 0.26, 0, 3.22, 0.52, 1.98, white);
        b(0, 0.54, 0, 3.28, 0.1, 2, blue);
        b(0, 1.17, -0.71, 3.08, 1.25, 0.5, white);
        for (const side of [-1, 1]) {
          b(side * 1.32, 1.19, 0, 0.49, 1.3, 1.76, white);
          b(side * 1.32, 1.27, 0.89, 0.37, 0.66, 0.04, blue);
          for (let k = 0; k < 4; k++)
            b(
              side * 1.32,
              1.07 + k * 0.12,
              0.92,
              0.28,
              0.04,
              0.03,
              k === 3 ? mint : "#5983a4",
            );
        }
        b(0, 1.88, 0, 3.22, 0.22, 1.86, trim);
        b(0, 2.08, 0, scanner ? 3.15 : 1.2, 0.22, 1.78, white);
        disk(
          0,
          1.59,
          0.24,
          scanner ? 1.13 : 0.49,
          0.42,
          scanner ? 1.13 : 0.49,
          blue,
        );
        disk(0, 1.32, 0.24, 0.45, 0.13, 0.45, trim);
        disk(0, 0.66, 0.29, 1.48, 0.13, 1.48, gold);
        disk(0, 0.73, 0.29, 1.38, 0.02, 1.38, dark);
        for (let x = -3; x <= 3; x++)
          for (let z = -3; z <= 3; z++)
            if (x * x + z * z <= 10)
              b(
                x * 0.18,
                0.75,
                0.29 + z * 0.18,
                0.16,
                0.018,
                0.16,
                (x + z) % 2 ? "#9690ee" : "#60cbe4",
              );
        break;
      }
      case "Capsule":
        disk(0, 0.52, 0, 1.7, 1, 1.7, blue);
        for (let j = 0; j < 16; j++) {
          const a = (j * Math.PI) / 8;
          b(
            0.84 * Math.sin(a),
            0.53,
            0.84 * Math.cos(a),
            0.29,
            0.93,
            0.039,
            j < 8 ? "#4c7fa4" : white,
            a,
          );
        }
        m.solid(
          new T.CylinderGeometry(0.49, 0.92, 1.26, 32),
          0,
          1.67,
          0,
          1,
          1,
          1,
          white,
        );
        disk(0, 2.33, 0, 1, 0.11, 1, blue);
        for (const k of [-1, 1])
          b(
            0.31 * k,
            1.84,
            0.57,
            0.295,
            0.29,
            0.15,
            label === "Cargo Dragon" ? "#859ca9" : dark,
          );
        break;
      case "Satellite":
        b(0, 1.32, 0, 1, 0.97, 0.8, gold);
        b(0, 1.32, 0.42, 0.79, 0.78, 0.08, white);
        for (const k of [-1, 1]) {
          b(k * 1.2, 1.32, 0, 1.27, 0.85, 0.11, white);
          for (let j = 0; j < 4; j++)
            for (let l = 0; l < 3; l++)
              b(
                k * (0.76 + j * 0.295),
                1.32 + (l - 1) * 0.26,
                0.066,
                0.27,
                0.235,
                0.04,
                "#2d5daa",
              );
        }
        disk(0, 2.05, 0, 0.08, 0.52, 0.08, blue);
        disk(0, 2.33, 0, 0.67, 0.095, 0.67, white);
        break;
      case "Wi-Fi":
        for (const k of label.endsWith("Mesh") ? [-1, 1] : [0]) {
          b(k * 0.78, 0.81, 0, 1.26, 1.62, 0.45, white);
          b(k * 0.78, 0.28, 0.236, 0.31, 0.045, 0.036, mint);
        }
        break;
      case "Accessory":
        if (label.endsWith("Cable")) {
          for (let j = 0; j < 3; j++)
            m.solid(
              new T.TorusGeometry(0.78, 0.085, 8, 32).rotateX(Math.PI / 2),
              0,
              0.13 + j * 0.18,
              0,
              1,
              1,
              1,
              blue,
            );
          b(0.82, 0.16, 0.67, 0.27, 0.21, 0.44, white);
        } else {
          disk(0, 0.1, 0, 1.8, 0.2, 1.8, blue);
          disk(0, 0.95, 0, 0.35, 1.78, 0.35, "#859ca9");
          b(0, 1.82, 0, 1.02, 0.21, 0.46, dark);
        }
        break;
      case "Terminal": {
        const scale = label === "Starlink Mini" ? 0.68 : 1;
        disk(0, 0.06, 0, 1.6, 0.125, 1.6, dark);
        disk(0, 0.78, 0, 0.14, 1.51, 0.14, blue);
        const plate = new T.BoxGeometry(2.45, 0.17, 1.62).rotateX(0.44);
        m.solid(plate, 0, 1.51, 0, scale, 1, scale, white);
        break;
      }

      case "Appliance":
        b(0, 1.33, 0, 1.51, 2.66, 1.24, white);
        for (const k of [-1, 1]) {
          b(k * 0.38, 1.35, 0.65, 0.74, 2.57, 0.06, "#b6c4cf");
          b(k * 0.127, 1.4, 0.72, 0.05, 0.82, 0.06, dark);
        }
        break;
      case "Console":
      case "Watch":
      case "Audio":
      case "Phone":
      case "Tablet":
      case "Graphics card":
        hardware(m, kind, label, i.company.id, accent);
        break;
      case "Footwear":
        for (const k of [-1, 1]) {
          const z = k * 0.52;
          b(0, 0.24, z, 2.84, 0.32, 0.82, white);
          b(-0.41, 0.61, z, 1.98, 0.56, 0.84, red);
          b(0.83, 0.48, z, 1.08, 0.32, 0.83, white);
          b(-0.95, 0.95, z, 0.94, 0.32, 0.85, dark);
          for (let j = 0; j < 5; j++)
            b(-0.32 + j * 0.19, 0.91, z, 0.077, 0.05, 0.61, white);
        }
        break;
      case "Drink": {
        const color = /sprite|dew/i.test(label)
          ? "#44ba75"
          : /pepsi|powerade/i.test(label)
            ? "#2865c4"
            : /fanta|minute/i.test(label)
              ? "#ff9634"
              : "#e83c32";
        disk(0, 1.13, 0, 1.32, 2.22, 1.32, color);
        for (const y of [0.09, 2.23]) disk(0, y, 0, 1.36, 0.085, 1.36, white);
        disk(0, 2.28, 0, 1.23, 0.035, 1.23, "#8899aa");
        b(0, 2.33, 0.15, 0.26, 0.052, 0.56, white);
        disk(0, 1.25, 0, 1.334, 0.32, 1.334, white);
        break;
      }
      case "Tractor":
      case "Truck": {
        const tractor = kind === "Tractor",
          color = tractor ? "#3e963a" : white;
        b(0, 0.68, 0, 3.04, 0.36, 1.22, color);
        b(tractor ? -0.48 : 0.86, 1.29, 0, 1.19, 1.33, 1.29, color);
        b(tractor ? -0.48 : 0.86, 1.49, 0, 1.22, 0.65, 1.32, blue);
        b(tractor ? 0.92 : -0.66, 0.991, 0, 1.35, 0.37, 1.23, color);
        const rubber = new T.CylinderGeometry(0.5, 0.5, 0.29, 20).rotateX(
          Math.PI / 2,
        );
        for (const x of tractor ? [-0.89, 1.08] : [-1.24, -0.52, 1.13])
          for (const k of [-1, 1]) {
            const size = tractor && x < 0 ? 1.29 : 0.77;
            m.solid(rubber, x, size / 2, k * 0.71, size, size, 1, dark);
            m.solid(
              rubber,
              x,
              size / 2,
              k * 0.72,
              size * 0.54,
              size * 0.54,
              1.1,
              tractor ? gold : white,
            );
          }
        break;
      }
      case "Spaceflight":
        if (label === "Falcon Heavy")
          for (const k of [-1, 1]) {
            disk(0.47 * k, 1.14, 0, 0.394, 2.28, 0.394, white);
            disk(0.47 * k, 1.82, 0, 0.401, 0.22, 0.401, dark);
            m.solid(
              new T.ConeGeometry(0.196, 0.38, 12),
              0.47 * k,
              2.47,
              0,
              1,
              1,
              1,
              white,
            );
          }
        disk(0, 1.44, 0, 0.5, 2.8, 0.5, white);
        disk(0, 2.5, 0, 0.52, 0.41, 0.52, blue);
        m.solid(new T.ConeGeometry(0.25, 0.55, 16), 0, 3.1, 0, 1, 1, 1, white);
        for (const k of [-1, 1]) b(k * 0.28, 0.42, 0, 0.18, 0.58, 0.12, dark);
        break;
      case "Grid battery":
        b(0, 0.1, 0, 3.55, 0.2, 1.46, blue);
        b(0, 0.76, 0, 3.42, 1.2, 1.28, "#92a6b2");
        for (let j = -3; j <= 3; j++) {
          const x = j * 0.48;
          b(x, 0.79, 0, 0.463, 1.16, 1.32, white);
          b(x + 0.165, 0.73, 0.674, 0.028, 0.16, 0.025, dark);
          b(x, 1.38, 0, 0.4, 0.035, 1.14, blue);
          for (let k = -3; k <= 3; k++)
            b(x, 1.404, k * 0.14, 0.4, 0.024, 0.04, "#94afbb");
        }
        break;
      case "Charging":
        if (/^Supercharger$/i.test(label)) {
          b(0, 0.09, 0, 1.65, 0.18, 0.89, dark);
          for (const k of [-1, 1]) {
            b(k * 0.55, 1.19, 0, 0.32, 2.2, 0.57, white);
            b(k * 0.37, 1.37, 0, 0.08, 1.17, 0.51, red);
          }
          b(0, 0.47, 0, 1.38, 0.59, 0.56, white);
          b(0, 2.13, 0, 1.38, 0.32, 0.56, white);
          for (const y of [0.78, 1.96]) b(0, y, 0, 0.82, 0.09, 0.51, red);
          break;
        }
      // Other chargers share the wall-mounted enclosure.
      case "Home battery":
        b(0, 1.08, -0.24, 1.54, 2.16, 0.62, "#abbec9");
        b(0, 1.08, 0.11, 1.49, 2.14, 0.16, white);
        b(0.77, 1.64, -0.175, 0.035, 0.67, 0.05, mint);
        for (let j = -2; j <= 2; j++)
          b(j * 0.128, 1.68, 0.202, 0.082, 0.03, 0.02, blue);
        if (kind === "Charging") b(0, 0.96, 0.23, 0.68, 1, 0.08, dark);
        break;
      case "Rooftop solar":
      case "Logistics depot":
        logisticsDepot(m, kind === "Rooftop solar");
        break;
      case "Solar farm":
        solarField(m, i.company.id);
        break;
      case "Solar":
        b(0, 0.35, 0, 3, 0.7, 1.9, white);
        for (let x = -2; x <= 2; x++)
          for (let z = -2; z <= 2; z++)
            b(x * 0.615, 0.75, z * 0.39, 0.59, 0.11, 0.37, blue);
        b(-0.81, 0.34, 0.96, 0.44, 0.68, 0.03, "#7193a7");
        b(0.47, 0.39, 0.96, 0.83, 0.37, 0.05, "#49bada");
        break;
      case "Robotics":
        b(0, 2.22, 0, 0.61, 0.58, 0.5, white);
        b(0, 2.22, 0.24, 0.58, 0.46, 0.11, dark);
        b(0, 1.52, 0, 0.8, 0.77, 0.5, white);
        b(0, 1, 0, 0.61, 0.3, 0.4, blue);
        for (const k of [-1, 1]) {
          b(0.23 * k, 0.48, 0, 0.33, 0.88, 0.38, white);
          b(0.23 * k, 0.1, 0.06, 0.37, 0.2, 0.56, dark);
          b(0.56 * k, 1.38, 0, 0.23, 0.92, 0.28, white);
          b(0.56 * k, 0.87, 0, 0.22, 0.24, 0.22, dark);
        }
        break;
      case "Computer":
        screen(2.6, 1.59, 0.87);
        if (/thinkpad/i.test(label)) {
          disk(0, 0.23, 0.57, 0.106, 0.07, 0.106, red);
          b(0, 0.086, 0.77, 2.615, 0.168, 1.68, "#333c46");
        }
        b(0, 0.085, 0.77, 2.6, 0.16, 1.66, "#8c9fac");
        for (let j = -5; j <= 5; j++)
          for (let k = 1; k <= 4; k++)
            b(j * 0.207, 0.18, k * 0.22, 0.18, 0.031, 0.168, dark);
        b(0, 0.17, 1.3, 0.85, 0.025, 0.4, blue);
        break;
      case "Camera":
        b(0, 0.77, 0, 2.11, 1.35, 0.74, dark);
        b(-0.5, 1.54, 0, 0.63, 0.22, 0.46, blue);
        for (let k = 0; k < 3; k++)
          b(
            0,
            0.77,
            0.48 + k * 0.18,
            1.05 - k * 0.17,
            1.05 - k * 0.17,
            0.23,
            [blue, dark, "#597b99"][k],
          );
        break;
      case "Headset":
        b(0, 0.9, 0, 2.27, 1, 0.68, white);
        b(0, 0.9, 0.37, 2.13, 0.86, 0.18, blue);
        for (const k of [-1, 1]) b(k * 1.06, 0.9, -0.58, 0.17, 0.46, 1, white);
        break;
      case "Chip":
        b(0, 0.49, 0, 2.45, 0.46, 2.45, "#166357");
        b(0, 0.81, 0, 1.8, 0.24, 1.8, dark);
        b(0, 0.97, 0, 1.26, 0.13, 1.26, accent);
        for (let j = -5; j <= 5; j++)
          for (const k of [-1, 1]) {
            b(j * 0.207, 0.32, k * 1.32, 0.1, 0.13, 0.34, gold);
            b(k * 1.32, 0.32, j * 0.207, 0.34, 0.13, 0.1, gold);
          }
        break;
      case "Cloud":
        for (let j = -1; j <= 1; j++) {
          b(j * 0.82, 1.05, 0, 0.76, 2.1, 0.91, blue);
          for (let k = 0; k < 10; k++) {
            b(j * 0.82, 0.16 + k * 0.195, 0.48, 0.67, 0.156, 0.07, dark);
            b(
              j * 0.82 - 0.18,
              0.16 + k * 0.195,
              0.53,
              0.18,
              0.051,
              0.03,
              k % 4 ? mint : gold,
            );
          }
        }
        break;
      case "Test circuit":
      case "Vehicle":
        vehicle(m, i.company.id, label, accent);
        break;
      case "Network":
        disk(0, 0.7, 0, 0.18, 1.4, 0.18, blue);
        disk(0, 1.48, 0, 2.2, 0.17, 2.2, white);
        disk(0, 1.79, 0, 0.11, 0.66, 0.11, blue);
        disk(0, 2.12, 0, 0.33, 0.27, 0.33, accent);
        break;
      case "Aircraft": {
        const jet = new T.CylinderGeometry(0.264, 0.264, 3.4, 24).rotateZ(
          Math.PI / 2,
        );
        m.solid(jet, 0, 0.98, 0, 1, 1, 1, white);
        const nose = new T.SphereGeometry(0.262, 16, 12);
        m.solid(nose, 1.68, 0.98, 0, 1.56, 1, 1, white);
        for (const k of [-1, 1]) {
          m.triangle(
            [0.62, 1, 0],
            [-0.95, 1.15, k * 2.01],
            [-1.33, 1.15, k * 2.01],
            white,
          );
          m.triangle(
            [0.62, 1, 0],
            [-1.33, 1.15, k * 2.01],
            [-0.42, 1, 0],
            white,
          );
          m.triangle(
            [-1.22, 1, 0],
            [-1.78, 1.1, k * 0.7],
            [-1.75, 1, 0],
            accent,
          );
          m.solid(jet, 0.09, 0.81, k * 0.84, 0.2, 0.71, 0.71, accent);
          m.solid(jet, 0.435, 0.81, k * 0.84, 0.012, 0.56, 0.56, dark);
        }
        b(-1.52, 1.43, 0, 0.47, 0.61, 0.112, accent);
        b(1.79, 1.08, 0, 0.12, 0.111, 0.473, blue);
        for (let j = -8; j <= 8; j++)
          b(j * 0.18, 1.03, 0, 0.089, 0.086, 0.535, blue);
        break;
      }
      case "Health":
        disk(0, 0.78, 0, 1.45, 1.56, 1.45, white);
        disk(0, 1.72, 0, 1.49, 0.32, 1.49, blue);
        b(0, 0.84, 0.73, 0.28, 0.85, 0.04, mint);
        b(0, 0.84, 0.73, 0.85, 0.28, 0.04, mint);
        break;
      case "Energy":
        for (const k of [-1, 1]) {
          disk(k * 0.67, 0.77, 0, 1.16, 1.54, 1.16, blue);
          for (let j = 0; j < 3; j++)
            disk(k * 0.67, 0.25 + j * 0.51, 0, 1.22, 0.12, 1.22, gold);
        }
        break;
      case "Card":
      case "Finance":
        b(0, 0.86, 0, 2.74, 1.72, 0.13, blue);
        b(-0.77, 1.03, 0.08, 0.47, 0.34, 0.06, gold);
        for (let j = -1; j < 3; j++)
          b(j * 0.59 - 0.29, 0.49, 0.08, 0.47, 0.08, 0.04, white);
        break;
      case "Goods":
        for (const k of [-1, 1, 0]) {
          const y = k ? 0.5 : 1.53;
          b(k * 0.676, y, 0, 1.28, 1, 1.23, "#db9e5b");
          b(k * 0.676, y, 0, 0.21, 1.02, 1.24, white);
          b(k * 0.676 + 0.32, y, 0.63, 0.32, 0.24, 0.03, accent);
        }
        break;
      default:
        screen(3.12, 1.95, 1.41);
        b(0, 0.36, 0, 0.43, 0.72, 0.25, blue);
        b(0, 0.1, 0, 1.59, 0.2, 0.73, blue);
    }
  const model = m.mesh();
  for (const rotor of rotors) model.add(rotor);
  model.position.y = test ? 0.4 : 0.35;
  if (test) model.scale.setScalar(0.345);
  g.add(floor.mesh(), model);
  if (
    ["Software", "Media", "Portfolio", "Display"].includes(kind) &&
    typeof document !== "undefined"
  )
    model.add(display(label, accent));
  if (kind === "Computer" && typeof document !== "undefined") {
    const panel = display(label, accent);
    panel.scale.set(0.84, 0.813, 1);
    panel.position.y = 0.87;
    model.add(panel);
  }

  g.position.set(i.x, (ground * i.r) / 5, i.z);
  g.scale.setScalar(i.r / 5);
  return {
    g,
    update(t: number) {
      rotors.forEach(
        (r, j) => (r.rotation.z = j * 1.51 - t * (0.83 + 0.04 * j)),
      );
      if (test) {
        const a = t * 0.77,
          r = 1.87;
        model.position.set(r * Math.sin(a), 0.401, r * Math.cos(a));
        model.rotation.y = a;
      } else {
        model.rotation.y = -0.38 + 0.24 * Math.sin(t * 0.64);
        if (kind === "Satellite")
          model.position.y = 0.52 + 0.105 * Math.sin(t * 1.8);
      }
    },
  };
}
