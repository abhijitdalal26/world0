import { stuntSites } from "./stuntRuns";
import { oceanRegions } from "./oceanRegions";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Crosshair,
  Minus,
  Plus,
  X,
  Maximize2,
  Navigation,
  Search,
  MapPin,
} from "lucide-react";
import type { Island } from "../layout";
import { den, dens } from "./krakenPath";
import { polarWeight, kickers } from "./polar";
import { riderScale } from "./mapWater";
import { coastPins } from "./coastCourses";
import { buoyStart } from "./slalom";
import { dolphinStart } from "./dolphins";
import { airCourseName } from "./airCourses";
import { rideHud } from "./rideScore";
import "./surfChart.css";

type Point = { x: number; z: number };
type Target = Point & { name: string };
type Chart = Point & { heading: number; islands: Island[]; waypoint?: Target };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function SurfChart({
  chart,
  close,
  mark,
}: {
  chart: Chart;
  close: () => void;
  mark: (p?: Target) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null),
    map = useRef<SVGSVGElement>(null);
  const drag = useRef<{
    id: number;
    px: number;
    py: number;
    center: Point;
    moved: boolean;
  } | null>(null);
  const [center, focus] = useState<Point>(chart),
    [span, zoom] = useState(132);
  const [size, resize] = useState({ w: 700, h: 520 });
  const [query, search] = useState(""),
    [selected, select] = useState(chart.waypoint);
  const hud = rideHud.getSnapshot();
  const places = useMemo(() => {
    const site = dens.findIndex((p) => p.x === den.x && p.z === den.z);
    return [
      ...chart.islands.map((i) => ({
        x: i.x,
        z: i.z,
        name: i.company.name,
        tag: i.company.id,
        kind: "island",
        island: i,
      })),
      ...[...coastPins, dolphinStart, buoyStart, ...oceanRegions].map((p) => ({
        ...p,
        kind: "course",
        island: undefined,
      })),
      ...stuntSites.map((p) => ({ ...p, kind: "stunt", island: undefined })),
      ...kickers
        .filter((k) => k.style !== "wreck" || k.id === "wreck-" + site)
        .map((k) => ({
          x: k.x,
          z: k.z,
          name: k.name,
          tag: k.style + " " + (airCourseName(k) ?? ""),
          kind: "ramp",
          island: undefined,
        })),
      ...(!hud.peaceful
        ? [
            {
              x: den.x,
              z: den.z,
              name: "Red Kraken",
              tag: "boss",
              kind: "boss",
              island: undefined,
            },
          ]
        : []),
    ].sort((a, b) => distance(a, chart) - distance(b, chart));
  }, [chart.islands, chart.x, chart.z, hud.peaceful]);
  useLayoutEffect(() => {
    const d = modal.current!,
      el = map.current!;
    d.showModal();
    d.querySelector<HTMLButtonElement>(
      "[aria-label='Close surf map']",
    )?.focus();
    const measure = () => resize({ w: el.clientWidth, h: el.clientHeight });
    const ob = new ResizeObserver(measure);
    ob.observe(el);
    measure();
    return () => {
      ob.disconnect();
      d.close();
    };
  }, []);
  const { w, h } = size;
  const s = Math.min(w, h) / span;
  const x = (p: Point) => w / 2 + (p.x - center.x) * s,
    y = (p: Point) => h / 2 + (p.z - center.z) * s;
  const visible = places.filter(
    (p) =>
      Math.abs(x(p) - w / 2) < w / 2 + 40 * s &&
      Math.abs(y(p) - h / 2) < h / 2 + 40 * s,
  );
  const targetStunt = stuntSites.find(
    (p) =>
      p.name === selected?.name && p.x === selected.x && p.z === selected.z,
  );
  const labels: typeof places = [];
  // Keep labels clear of the zoom controls and the rider on short screens.
  const labelX = (p: Point) => Math.min(x(p), y(p) < 245 ? w - 108 : w - 48);
  for (const p of visible
    .slice()
    .sort((a, b) => distance(a, center) - distance(b, center))) {
    if (
      (targetStunt &&
        Math.abs(x(p) - x(targetStunt)) < 58 &&
        Math.abs(y(p) - y(targetStunt)) < 44) ||
      x(p) < 41 ||
      y(p) < 16 ||
      x(p) > w - 41 ||
      y(p) > h - 29 ||
      (y(p) < 62 && x(p) < 108) ||
      (y(p) > h - 50 && x(p) < 250) ||
      (Math.abs(labelX(p) - x(chart)) < 60 &&
        Math.abs(y(p) - 18 - y(chart)) < 23) ||
      distance(p, chart) * s < 19
    )
      continue;
    if (
      labels.length < 28 &&
      !labels.some(
        (q) =>
          Math.abs(labelX(q) - labelX(p)) < 114 && Math.abs(y(q) - y(p)) < 31,
      )
    )
      labels.push(p);
  }
  const meters = (p: Point) =>
    Math.round(distance(chart, p) / riderScale) + " m";
  const results = query.trim()
    ? places
        .filter((p) =>
          (p.name + " " + p.tag + " " + p.kind)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => {
          const exact = (p: typeof a) =>
            Number(
              [p.name, p.tag].some(
                (t) => t.toLowerCase() === query.trim().toLowerCase(),
              ),
            );
          return exact(b) - exact(a);
        })
        .slice(
          0,
          query.trim().toLowerCase() === "stunt" ? stuntSites.length : 8,
        )
    : [];
  const choose = (p: Target) => {
    select({ x: p.x, z: p.z, name: p.name });
    search("");
    modal.current
      ?.querySelector<HTMLButtonElement>("[aria-label='Close surf map']")
      ?.focus();
    if (stuntSites.some((site) => site.name === p.name)) {
      focus(p);
      zoom(70);
      return;
    }
    focus({ x: (chart.x + p.x) / 2, z: (chart.z + p.z) / 2 });
    zoom(
      Math.max(
        110,
        Math.min(w, h) *
          Math.max(Math.abs(chart.x - p.x) / w, Math.abs(chart.z - p.z) / h) *
          1.65,
      ),
    );
  };
  function fit() {
    const xs = places.map((p) => p.x).concat(chart.x),
      zs = places.map((p) => p.z).concat(chart.z);
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...zs),
      bottom = Math.max(...zs);
    focus({ x: (left + right) / 2, z: (top + bottom) / 2 });
    zoom(
      Math.max((right - left + 90) / w, (bottom - top + 90) / h) *
        Math.min(w, h),
    );
  }
  const magnify = (factor: number) =>
    zoom((v) => Math.min(5000, Math.max(38, v * factor)));
  return (
    <dialog
      className="surfChart"
      ref={modal}
      aria-label="Surf map"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.code === "KeyM" && !e.repeat) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
        if (e.key === "+" || e.key === "=") magnify(0.65);
        if (e.key === "-") magnify(1.55);
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          focus({
            x:
              center.x +
              span *
                0.18 *
                (Number(e.key === "ArrowRight") -
                  Number(e.key === "ArrowLeft")),
            z:
              center.z +
              span *
                0.18 *
                (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")),
          });
        }
      }}
    >
      <div className="chartBar">
        <strong>Surf map</strong>
        <div className="chartFind">
          <Search size={16} />
          <input
            type="search"
            aria-label="Find a destination"
            placeholder="Islands, stunts, ramps"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) {
                e.preventDefault();
                choose(results[0]);
              }
            }}
          />
          {query.trim() && (
            <div className="chartResults">
              {results.length ? (
                results.map((p) => (
                  <button
                    key={p.kind + p.name + p.tag}
                    onClick={() => choose(p)}
                  >
                    {p.name}{" "}
                    <small>
                      {p.kind === "course" || p.kind === "stunt"
                        ? p.tag + " / "
                        : ""}
                      {meters(p)}
                    </small>
                  </button>
                ))
              ) : (
                <p>No matches</p>
              )}
            </div>
          )}
        </div>
        <button autoFocus aria-label="Close surf map" onClick={close}>
          <X />
        </button>
      </div>
      <div className="chartSea">
        <svg
          ref={map}
          aria-label="North-up surfing map"
          width="100%"
          height="100%"
          onWheel={(e) => magnify(e.deltaY > 0 ? 1.23 : 0.81)}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              id: e.pointerId,
              px: e.clientX,
              py: e.clientY,
              center,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const a = drag.current;
            if (!a || a.id !== e.pointerId) return;
            const dx = e.clientX - a.px,
              dy = e.clientY - a.py;
            if (Math.hypot(dx, dy) > 5) a.moved = true;
            if (a.moved)
              focus({ x: a.center.x - dx / s, z: a.center.z - dy / s });
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerUp={(e) => {
            const a = drag.current;
            if (!a || a.id !== e.pointerId) return;
            drag.current = null;
            if (a.moved) return;
            const r = e.currentTarget.getBoundingClientRect(),
              px = e.clientX - r.left,
              py = e.clientY - r.top;
            const hit =
              visible.find(
                (p) =>
                  p.kind === "stunt" && Math.hypot(x(p) - px, y(p) - py) < 12,
              ) ??
              labels.find(
                (p) =>
                  Math.abs(labelX(p) - px) < 48 &&
                  Math.abs(y(p) + 18 - py) < 10,
              ) ??
              visible
                .slice()
                .sort(
                  (a, b) =>
                    Math.hypot(x(a) - px, y(a) - py) -
                    Math.hypot(x(b) - px, y(b) - py),
                )
                .find(
                  (p) =>
                    Math.hypot(x(p) - px, y(p) - py) <
                    Math.max(13, (p.island?.r ?? 0) * s),
                );
            select({
              name: hit?.name ?? "Open water",
              x: hit?.x ?? center.x + (px - w / 2) / s,
              z: hit?.z ?? center.z + (py - h / 2) / s,
            });
            search("");
          }}
        >
          <defs>
            <pattern
              id="chartGrid"
              width="48"
              height="48"
              patternUnits="userSpaceOnUse"
              x={x({ x: 0, z: 0 }) % 48}
              y={y({ x: 0, z: 0 }) % 48}
            >
              <path d="M48 0H0V48" stroke="#c1eaff22" fill="none" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#chartGrid)" />
          {visible.map((p) =>
            p.island ? (
              <polygon
                key={p.tag}
                points={p.island.points.map(([u, v]) => u + "," + v).join(" ")}
                transform={
                  "translate(" + x(p) + " " + y(p) + ") scale(" + s + ")"
                }
                fill={polarWeight(p.x, p.z) > 0.5 ? "#ebfaff" : "#72c598"}
                stroke="#ffe0a1"
                strokeWidth={1.7}
                vectorEffect="non-scaling-stroke"
              />
            ) : null,
          )}
          {visible
            .filter((p) => !p.island)
            .sort(
              (a, b) => Number(a.kind === "stunt") - Number(b.kind === "stunt"),
            )
            .map((p) => (
              <g
                key={p.name}
                transform={"translate(" + x(p) + " " + y(p) + ")"}
              >
                <title>{p.name}</title>
                {p.kind === "stunt" ? (
                  <g data-stunt-pin={p.name} strokeLinejoin="round">
                    <circle
                      r="10"
                      fill="#502957"
                      stroke="#ffabe9"
                      strokeWidth="2"
                    />
                    <path
                      d={
                        p.name === "Skyhook"
                          ? "M-7 -5H5 M-1 -5V-2M-6 1L-2 -2H2V2H-6ZM2 0H6V-2M-5 5H2M-2 2V5"
                          : p.name === "Wingtip Pass"
                            ? "M0 7V-6M-6 1L0 -2L6 1M-2 6H2"
                            : "M-5 -3L0 1 5 -3M-5 1L0 5 5 1"
                      }
                      fill="none"
                      stroke="#fff3fe"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                ) : p.kind === "course" ? (
                  <circle
                    r="6"
                    fill="#113e52"
                    stroke="#54ffda"
                    strokeWidth="3"
                  />
                ) : p.kind === "boss" ? (
                  <circle r="7" fill="#ff5362" stroke="white" />
                ) : (
                  <path d="M0 -7L7 5H-7Z" fill="#ffcc5b" stroke="#483320" />
                )}
              </g>
            ))}
          {labels.map((p) => (
            <text
              key={p.kind + p.name + p.tag}
              x={labelX(p)}
              y={y(p) - 14}
              textAnchor="middle"
            >
              {p.name.length > 16 ? p.tag : p.name}
            </text>
          ))}
          {selected && (
            <>
              <line
                x1={x(chart)}
                y1={y(chart)}
                x2={x(selected)}
                y2={y(selected) - (targetStunt ? 38 : 0)}
                stroke="white"
                strokeDasharray="5 5"
                strokeWidth="2"
              />
              {targetStunt && (
                <path
                  transform={
                    "translate(" + x(selected) + " " + y(selected) + ")"
                  }
                  d="M0 -38V-14M-5 -20L0 -14 5 -20"
                  fill="none"
                  stroke="#ffabe9"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}
              {targetStunt ? (
                <circle
                  cx={x(selected)}
                  cy={y(selected)}
                  r="13"
                  stroke="white"
                  strokeWidth="2"
                  fill="none"
                />
              ) : (
                <path
                  transform={
                    "translate(" + x(selected) + " " + y(selected) + ")"
                  }
                  d="M0 -10 8 0 0 10 -8 0Z"
                  fill="#b443ff"
                  stroke="white"
                  strokeWidth="2"
                />
              )}
            </>
          )}
          <g
            transform={
              "translate(" +
              x(chart) +
              " " +
              y(chart) +
              ") rotate(" +
              (180 - (chart.heading * 180) / Math.PI) +
              ")"
            }
          >
            <circle r="17" fill="#002c4980" />
            <path
              d="M0 -13L-9 10 0 6 9 10Z"
              stroke="white"
              strokeWidth="2"
              fill="#ff8540"
            />
          </g>
        </svg>
        <span className="chartNorth">↑ N</span>
        <div className="chartZoom">
          {(
            [
              [Plus, "Zoom in", () => magnify(0.6)],
              [Minus, "Zoom out", () => magnify(1.65)],
              [
                Crosshair,
                "Find me",
                () => {
                  focus(chart);
                  zoom(132);
                },
              ],
              [Maximize2, "All islands", fit],
            ] as const
          ).map(([Icon, label, action]) => (
            <button
              key={String(label)}
              aria-label={String(label)}
              title={String(label)}
              onClick={action}
            >
              <Icon />
            </button>
          ))}
        </div>
        <div className="chartLegend">
          <span>➤ You</span>
          <span>▲ Ramp</span>
          <span>&#9678; Course</span>
          {!hud.peaceful && <span>● Kraken</span>}
          <span style={{ color: "#ffabe9" }}>⌄ Stunt</span>
        </div>
      </div>
      <div className="chartFoot">
        {selected ? (
          <>
            <div>
              <strong>{selected.name}</strong>
              <small>
                {targetStunt
                  ? hud.peaceful
                    ? "Exit peaceful mode to ride"
                    : targetStunt.kind === "heli"
                      ? "Ride south under the skid"
                      : "Ride south through the arrow"
                  : meters(selected) + " · Straight line"}
              </small>
            </div>
            <button
              aria-label="Clear destination"
              onClick={() => {
                select(undefined);
                mark(undefined);
              }}
            >
              <X size={18} />
            </button>
            <button
              onClick={() => {
                mark(selected);
                close();
              }}
            >
              <Navigation size={16} />
              Set course
            </button>
          </>
        ) : (
          <>
            <button
              className="chartStunts"
              onClick={() => search(query === "stunt" ? "" : "stunt")}
            >
              <MapPin size={16} /> Stunts
            </button>
            <span>Tap to mark a route</span>
            <button onClick={close}>Resume</button>
          </>
        )}
      </div>
    </dialog>
  );
}
