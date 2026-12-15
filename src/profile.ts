import type { Company } from "./layout";
import { hasStory, overview } from "./overview";

export type Row = [
  year: number,
  revenue: number,
  netIncome: number | null,
  freeCashFlow: number | null,
];
export type History = { url: string; checked: string; rows: Row[] };
export type Facts = {
  hq?: string;
  hqSource?: string;
  year?: string;
  founders?: string;
  origin?: string;
  history?: string;
  wiki?: string;
};
type Feature = {
  intro: string;
  question: string;
  answer: string;
  link: string;
  source: string;
  heading: string;
  detail: string;
  mix?: [string, number][];
};
// Editorial examples reviewed 16 Dec 2026. Keep reported periods explicit.
export const features: Record<string, Feature> = {
  NVDA: {
    intro:
      "NVIDIA designs graphics processors, or GPUs. In games, they draw many pixels at once. That same ability to run calculations in parallel helps researchers train AI models.",
    question: "Where does the money come from?",
    answer:
      "In fiscal 2026, nearly $9 of every $10 in NVIDIA’s revenue came from its data center business.",
    link: "See the revenue breakdown",
    source:
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm#:~:text=Revenue%20by%20End%20Market",
    mix: [
      ["Data center", 89.7],
      ["Gaming", 7.4],
      ["Other", 2.9],
    ],
    heading: "From games to AI",
    detail:
      "In 2006 NVIDIA introduced CUDA so scientists could use GPUs for other kinds of calculations. Six years later, GPUs helped train AlexNet to recognize images. Today NVIDIA sells processors and the networking equipment that lets them work together in data centers.",
  },
  ASML: {
    intro:
      "ASML builds machines that use light to print circuit patterns on silicon wafers. Chipmakers repeat this process, layering patterns to create the tiny structures inside a chip.",
    question: "How do the layers line up?",
    answer:
      "ASML’s YieldStar tools measure how far one pattern sits from its intended position relative to the previous layer.",
    link: "See how alignment is measured",
    source: "https://www.asml.com/en/products/metrology-and-inspection-systems",
    heading: "Printing with light",
    detail:
      "A pattern starts on a template called a mask. Lenses or mirrors shrink the image and project it onto a light-sensitive coating. Chipmakers buy scanners to print those patterns and inspection tools to catch defects.",
  },
  AMZN: {
    intro:
      "Amazon connects shoppers with retailers and delivers orders through its logistics network. It also rents computing power and storage to businesses through Amazon Web Services, or AWS.",
    question: "Which business drives operating income?",
    answer:
      "In 2025, AWS accounted for about 18% of Amazon’s sales and 57% of its operating income.",
    link: "Compare Amazon’s businesses",
    source:
      "https://ir.aboutamazon.com/news-release/news-release-details/2026/Amazon-com-Announces-Fourth-Quarter-Results/default.aspx",
    heading: "Two kinds of capacity",
    detail:
      "Retailers can use Amazon’s warehouses to store goods and ship orders. Software teams can rent capacity in its data centers. For example, an online store can use extra servers during a holiday rush and release them afterward.",
  },
  KEP: {
    intro:
      "Korea Electric Power, or KEPCO, connects power stations to customers. Its network carries electricity over long distances and distributes it to homes and businesses across South Korea.",
    question: "What happens at a substation?",
    answer:
      "Transformers change the voltage as electricity moves between transmission lines and local networks. The island illustrates one of these handoffs.",
    link: "Explore KEPCO’s grid operations",
    source: "https://stockanalysis.com/stocks/kep/company/",
    heading: "Keeping the grid running",
    detail:
      "KEPCO and its subsidiaries generate and sell electricity and operate power lines. They also monitor equipment and maintain the network. A control room and a repair crew play different roles in getting electricity back to customers after an outage.",
  },
  STRIPE: {
    intro:
      "Stripe helps businesses accept payments online and in person. A shop can use it to collect a card payment at checkout, and a software company can use it to bill subscribers every month.",
    question: "What does the merchant pay?",
    answer:
      "Stripe’s standard US domestic card fee combines a percentage of each successful transaction with a fixed amount. Fees vary by country and payment method.",
    link: "Check the pricing for your region",
    source: "https://stripe.com/pricing",
    heading: "Following a payment",
    detail:
      "When a buyer pays by card, a request goes to the issuing bank for approval. Moving the funds to the merchant comes later. The total value processed for merchants is different from Stripe’s own fee revenue.",
  },
  "BAS.DE": {
    intro:
      "BASF supplies chemicals and materials to manufacturers. A carmaker, for example, can choose a specially formulated plastic for a part that has to withstand heat, oil and impacts.",
    question: "Where might you find it in a car?",
    answer:
      "BASF developed a grade of its Ultramid plastic reinforced with 35% glass for the oil pan beneath an engine.",
    link: "Read the material specifications",
    source:
      "https://pmtools-na.basf.com/products/dspdf.php?autospec=1&param=Ultramid+B3ZG7+OSI+BK23273&type=iso",
    heading: "Designing for a particular job",
    detail:
      "For an oil pan, an engineer needs to know how the material behaves when hot, how much force it can take and how it changes shape as it cools. BASF publishes these measurements so a manufacturer can compare materials before making the part.",
  },
};
export function summary(c: Company) {
  if (features[c.id]) return features[c.id].intro;
  if (hasStory(c.id)) return overview(c).join(" ");
  const base =
    c.name +
    " focuses on " +
    c.about
      .replace(/^(?!Latin )[A-Z](?=[a-z])/, (a) => a.toLowerCase())
      .replace(/\.$/, "") +
    ".";
  const detail = c.blurb?.detail;
  if (
    detail &&
    detail.length < 180 &&
    !/\b(largest|biggest|currently|today|as of)\b/i.test(detail) &&
    !/^(It|The company) (was founded|is headquartered)/i.test(detail)
  )
    return base + " " + detail;
  const examples = c.products?.slice(0, 2) ?? [];
  return examples.length
    ? base +
        " Examples include " +
        new Intl.ListFormat("en").format(examples) +
        "."
    : base;
}
export function change(
  y: number,
  next: number,
  a: number | null,
  b: number | null,
) {
  if (next !== y + 1 || a === null || a <= 0 || b === null) return null;
  const delta = (100 * (b - a)) / a;
  return (
    (delta < 0 ? "−" : delta > 0 ? "+" : "") +
    Number(Math.abs(delta).toFixed(1)).toLocaleString("en-US") +
    "%"
  );
}
export function bounds(values: (number | null)[]) {
  const valid = values.filter((v): v is number => v !== null);
  return [Math.min(0, ...valid), Math.max(1, ...valid)];
}
export function marginStory(h?: History) {
  const a = h?.rows.at(-2),
    b = h?.rows.at(-1);
  if (!a || !b || a[0] + 1 !== b[0] || a[2] == null || b[2] == null)
    return null;
  if (a[2] < 0 && b[2] > 0)
    return `A ${money(-a[2])} loss in FY ${a[0]} became a ${money(b[2])} profit in FY ${b[0]}.`;
  if (a[2] > 0 && b[2] < 0)
    return `A ${money(a[2])} profit in FY ${a[0]} became a ${money(-b[2])} loss in FY ${b[0]}.`;
  const before = ((100 * a[2]) / a[1]).toFixed(1),
    after = ((100 * b[2]) / b[1]).toFixed(1);
  return before === after
    ? null
    : `Net margin moved from ${before}% in FY ${a[0]} to ${after}% in FY ${b[0]}.`;
}
export const money = (n: number | null) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        notation: "compact",
        maximumFractionDigits: 2,
      }).format(n);
export const stamp = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
