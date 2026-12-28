import type { Island } from "../layout";

type Caption = { name: string; width: number };
type Label = Caption & { id: string; x: number; y: number };
type Measure = (name: string) => number;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

// Match the chart's rotate(180 + heading) translate(-x, -z) in its
// -26 -20 52 32 viewBox. Only the centres rotate, never the glyphs.
export function channelLabels(
  nearby: readonly Island[],
  x: number,
  z: number,
  heading: number,
  compact: boolean,
  measure: Measure,
  previous: readonly Label[] = [],
) {
  const c = Math.cos(heading),
    s = Math.sin(heading);
  const size = compact ? 4.65 : 3.55;
  const half = size * 0.64;
  const candidates = [];
  for (const { company, x: ix, z: iz, r } of nearby) {
    const dx = ix - x,
      dz = iz - z;
    const u = -dx * c + dz * s,
      v = -dx * s - dz * c;
    const last = previous.find((l) => l.id === company.id);
    // Require part of the island to be visible. A small retention margin
    // stops two similarly distant neighbours from trading places each tick.
    const inset = last ? 0 : 0.8;
    if (Math.abs(u) > 26 - inset || v < -20 + inset || v > 12 - inset) continue;
    const rank = Math.hypot(dx, dz) - r - (last ? 1.3 : 0);
    candidates.push({ company, u, v, last, rank });
  }
  candidates.sort((a, b) => a.rank - b.rank);
  const labels: Label[] = [];
  for (const { company, u, v, last } of candidates) {
    let name = company.name;
    const max = compact ? 29 : 25;
    if (measure(name) * size > max) {
      let n = Math.min(name.length - 1, 22);
      while (n > 1 && measure(name.slice(0, n) + "…") * size > max) n--;
      const word = name.lastIndexOf(" ", n);
      name =
        word >= n * 0.7
          ? name.slice(0, word)
          : name.slice(0, n).trimEnd() + "…";
    }
    const width = measure(name) * size;
    const limit = 24.65 - width / 2;
    const cx = clamp(u, -limit, limit);
    const cy = clamp(v, -19 + half, 11 - half);
    const side = 3.35 + width / 2;
    // Prefer the centre, then the nearest clear side of the player marker.
    // Bias toward the previous position when two sides are equally good.
    const positions = [[cx, cy]];
    if (Math.abs(cx) < side && cy > -4.4 - half && cy < 3.55 + half) {
      positions.length = 0;
      positions.push([cx, -4.4 - half], [cx, 3.55 + half]);
      if (side <= limit) positions.push([Math.sign(u || 1) * side, cy]);
    }
    let best = Infinity,
      chosen: Label | undefined;
    for (const [px, py] of positions) {
      if (
        labels.some(
          (l) =>
            Math.abs(l.x - px) < (width + l.width) / 2 + 1.65 &&
            Math.abs(l.y - py) < 2 * half + (last ? 0 : 0.65),
        )
      )
        continue;
      const offset = Math.hypot(px - cx, py - cy);
      if (offset > 7.5) continue;
      const cost =
        offset + (last ? 0.75 * Math.hypot(px - last.x, py - last.y) : 0);
      if (cost < best) {
        best = cost;
        chosen = { x: px, y: py, id: company.id, name, width };
      }
    }
    if (chosen) labels.push(chosen);
    if (labels.length === (compact ? 2 : 4)) break;
  }
  return { size, labels };
}

function createChart() {
  // Measure each name once at high resolution. No SVG layout reads during
  // a ride. textLength keeps the same bounds if web fonts are still loading.
  const pen = document.createElement("canvas").getContext("2d")!;
  pen.font = '780 100px "Inter Variable", sans-serif';
  const widths = new Map<string, number>();
  const measure = (name: string) => {
    let width = widths.get(name);
    if (width === undefined) {
      width = pen.measureText(name).width / 100;
      widths.set(name, width);
    }
    return width;
  };
  return {
    compact: window.matchMedia("(pointer: coarse), (max-width: 719px)"),
    measure,
    previous: [] as Label[],
    nodes: new Map<string, SVGTextElement>(),
  };
}
const charts = new WeakMap<SVGGElement, ReturnType<typeof createChart>>();

export function updateChannelLabels(
  group: SVGGElement | null,
  nearby: readonly Island[],
  x: number,
  z: number,
  heading: number,
) {
  if (!group) return;
  let chart = charts.get(group);
  if (!chart) {
    chart = createChart();
    charts.set(group, chart);
    group.setAttribute("aria-hidden", "true");
  }
  const { labels, size } = channelLabels(
    nearby,
    x,
    z,
    heading,
    chart.compact.matches,
    chart.measure,
    chart.previous,
  );
  const { nodes } = chart;
  for (const [id, node] of nodes) {
    if (!labels.some((l) => l.id === id)) {
      node.remove();
      nodes.delete(id);
    }
  }
  for (const l of labels) {
    let node = nodes.get(l.id);
    if (!node) {
      node = document.createElementNS("http://www.w3.org/2000/svg", "text");
      node.setAttribute("lengthAdjust", "spacingAndGlyphs");
      node.setAttribute("dy", ".34em");
      nodes.set(l.id, node);
      group.append(node);
    }
    const old = chart.previous.find((p) => p.id === l.id);
    if (old?.name !== l.name || old.width !== l.width) {
      node.textContent = l.name;
      node.setAttribute("font-size", String(size));
      node.setAttribute("textLength", String(l.width));
    }
    if (old?.x !== l.x || old.y !== l.y)
      node.setAttribute(
        "transform",
        `translate(${l.x.toFixed(2)} ${l.y.toFixed(2)})`,
      );
  }
  chart.previous = labels;
}
