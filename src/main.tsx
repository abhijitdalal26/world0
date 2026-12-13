import { teamFor } from "./team";
import { overview } from "./overview";
import { people, hosts, guestFor, type Person } from "./people";
import { HostDialog, PortraitDirectory, foldName } from "./PortraitDirectory";
import { GuidePortrait } from "./GuidePortrait";
import { facilities, facilitySource } from "./facilities";
import { windSite } from "./wind";
import { solarDistrict, solarSites } from "./solar";
import { highlights } from "./featured";
import { stations } from "./crew";
import { Soundtrack } from "./soundtrack";
import type { Lighting } from "./lighting";
import { Sun, Sunset, Moon, Clock3 } from "lucide-react";
import { category } from "./exhibit";
import { destinations, type Destination } from "./search";
import { isSpace } from "./industry";
import { groupNames, areasFor, siteFor, describe, intensity } from "./campus";
import React, {
  useState as state,
  useRef,
  useEffect as effect,
  useMemo,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Eye,
  EyeOff,
  Compass,
  Menu,
  Ship,
  Plane,
  LayoutGrid,
  Search,
  Route,
  ArrowLeftRight,
  CircleHelp,
  ChevronDown,
  ChevronRight,
  X,
  Plus,
  Minus,
  Scan,
  Globe2,
  Users,
  ChartNoAxesCombined,
  Coins,
  Layers,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  MapPin,
  MoveUpRight,
  Check,
  Building2,
  Maximize2,
  Minimize2,
  RotateCw,
  LocateFixed,
  Info,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/manrope/index.css";
import "./style.css";
import {
  layout,
  metricNames,
  fmt,
  sectors,
  match,
  type World,
  type Metric,
  type Company,
  type Supply,
} from "./layout";
import { figureFor } from "./people";
import { readVisit, visitLink } from "./visitLink";
import { createView } from "./scene";

const metrics = Object.keys(metricNames) as Metric[];
const icons = { revenue: Coins, people: Users, value: ChartNoAxesCombined };
type Panel = "directory" | "chains" | "compare" | "help" | "profile" | "";
const logo = (c: Company) => (
  <img
    loading="lazy"
    className="brand"
    src={"./marks/" + c.id + ".png"}
    alt=""
    draggable={false}
  />
);
const format = (c: Company, m: Metric) => fmt(c[m], m === "people");
const header = (icon: ReactNode, text: string, close: () => void) => (
  <div className="title">
    {icon}
    <h2>{text}</h2>
    <button aria-label="Close" className="icon" onClick={close}>
      <X />
    </button>
  </div>
);
const keyOf = (r: Supply) => r.from + "-" + r.to;
const time = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
function XProfile({ handle }: { handle: string }) {
  return (
    <a
      className="xProfile"
      href={"https://x.com/" + handle}
      aria-label={"@" + handle + " on X (opens in a new tab)"}
      target="_blank"
      rel="noopener noreferrer"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M18.9 2H22l-7.18 8.21L23.27 22h-6.62l-5.19-7.25L5.11 22H2l8.01-9.16L2.24 2h6.8l4.67 6.53L18.9 2ZM17.5 20.38h2.56L8.18 3.55H5.5L17.5 20.38Z"
        />
      </svg>
      @{handle}
    </a>
  );
}
function CompanyOverview({ company }: { company: Company }) {
  const [expanded, setExpanded] = state(false);
  const [intro, details] = overview(company);
  return (
    <div className="companyOverview">
      <p>
        {intro}{" "}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="business-details"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Less" : "More"} <ChevronDown aria-hidden="true" />
        </button>
      </p>
      <div id="business-details" hidden={!expanded}>
        <p>{details}</p>
        {company.productSource && (
          <a href={company.productSource} target="_blank" rel="noreferrer">
            Business reference <ExternalLink />
          </a>
        )}
      </div>
    </div>
  );
}
function App({ world }: { world: World }) {
  const employee = useRef<HTMLDialogElement>(null);
  const portrait = useRef<HTMLDialogElement>(null);
  const { companies, routes } = world;
  const lookup = (id: string) => companies.find((c) => c.id === id)!;
  const [lighting, setLighting] = state<Lighting>("Day");
  const LightIcon = { Day: Sun, Sunset, Night: Moon, Auto: Clock3 }[lighting];
  const [flight, setFlight] = state("");
  const [initial] = state(() => readVisit(new URL(location.href), companies));
  const [metric, setMetric] = state<Metric>("value"),
    [sector, setSector] = state(initial.company?.sector ?? "Technology"),
    [panel, setPanel] = state<Panel>(initial.company ? "profile" : "");
  const [sel, setSel] = state(initial.company?.id ?? ""),
    [pair, setPair] = state<string[]>(["NVDA", "INFY"]),
    [route, setRoute] = state<Supply>(),
    [reset, setReset] = state(0);
  const [q, setQ] = state(""),
    [menu, setMenu] = state(""),
    [district, setDistrict] = state(initial.district),
    [flat, setFlat] = state(false),
    [failed, setFailed] = state(false);
  const [filter, setFilter] = state("World"),
    [term, setTerm] = state(""),
    [slot, setSlot] = state(-1),
    [full, setFull] = state(false);
  const [immersive, setImmersive] = state(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLButtonElement>(null);
  const previousMode = useRef(false);
  useLayoutEffect(() => {
    if (immersive) restore.current?.focus({ preventScroll: true });
    else if (previousMode.current)
      menuButton.current?.focus({ preventScroll: true });
    previousMode.current = immersive;
  }, [immersive]);
  const map = useRef<HTMLDivElement>(null),
    view = useRef<ReturnType<typeof createView> | null>(null),
    search = useRef<HTMLInputElement>(null);
  const [campus, setCampus] = state(true);
  const islands = useMemo(
    () => layout(companies, metric, campus),
    [companies, metric, campus],
  );
  const available = useMemo(
    () => new Set(islands.map((i) => i.company.id)),
    [islands],
  );
  const miniBounds = useMemo(() => {
    const x = Math.min(...islands.map((i) => i.x - i.outer)) - 4,
      z = Math.min(...islands.map((i) => i.z - i.outer)) - 4;
    return [
      x,
      z,
      Math.max(...islands.map((i) => i.x + i.outer)) + 4 - x,
      Math.max(...islands.map((i) => i.z + i.outer)) + 4 - z,
    ].join(" ");
  }, [islands]);
  const company = sel ? lookup(sel) : null;
  effect(() => {
    const next = visitLink(new URL(location.href), company ?? undefined, district);
    if (location.href !== next.href) history.replaceState(history.state, "", next.href);
  }, [company, district]);
  const [directoryPeople, setDirectoryPeople] = state(false);
  const [activeHost, setActiveHost] = state<Person>();
  const [personIndex, setPersonIndex] = state(0);
  const team = teamFor(sel);
  const [handle, setHandle] = state("");
  const colleague = team.find((p) => p.x === handle);
  const lineup = people[sel] ?? [];
  const person = lineup[personIndex] ?? lineup[0];
  function showPerson(index: number) {
    setPersonIndex(index);
    portrait.current?.showModal();
  }
  const [browse, setBrowse] = state(false),
    [productQuery, setProductQuery] = state("");
  const products = company
    ? areasFor(company)
        .map((name, index) => ({ name, index }))
        .filter((p) => p.index !== 3)
    : [];
  const reference =
    company &&
    district >= 0 &&
    facilitySource(company.id, areasFor(company)[district]);
  const windProject =
    company && district >= 0
      ? windSite(company.id, areasFor(company)[district])
      : undefined;
  const productIndex = products.findIndex((p) => p.index === district);
  function pickProduct(j: number) {
    setDistrict(j);
    setBrowse(false);
    setProductQuery("");
  }

  const [air, setAir] = state(false);
  const chain = panel === "chains";
  function clear() {
    setBrowse(false);
    setProductQuery("");
    setPanel("");
    setDirectoryPeople(false);
    setPersonIndex(0);
    setSel("");
    setDistrict(-1);
    setRoute(undefined);
    setMenu("");
    setQ("");
    setTerm("");
    setFilter("World");
    setSlot(-1);
  }
  const [guestVisits, setGuestVisits] = state<Record<string, number>>({});
  const guest = guestFor(sel, guestVisits[sel] ?? 1);
  function visit(id: string) {
    setGuestVisits((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    if (!lookup(id)[metric]) setMetric("value");
    clear();
    // Keep the origin sector and map camera for the return trip.
    setPanel("profile");
    setSel(id);
  }
  function go(name: string) {
    if (["Startups", "AI labs"].includes(name)) setMetric("value");
    clear();
    setSector(name);
    setReset((n) => n + 1);
  }
  function open(p: Panel) {
    if (p === "chains" && company && links.length) {
      trace(links[0]);
      return;
    }
    if (p === "chains" && panel !== "chains") setSector("Technology");
    clear();
    if (panel !== p) setPanel(p);
  }
  function trace(r: Supply) {
    if (!available.has(r.from) || !available.has(r.to)) setMetric("value");
    clear();
    setPanel("chains");
    setRoute(r);
  }
  function chooseMetric(k: Metric) {
    if (
      (route && (!lookup(route.from)[k] || !lookup(route.to)[k])) ||
      (company && !company[k])
    )
      return;
    if (
      sector !== "World" &&
      !companies.some((c) => c.sector === sector && c[k])
    )
      setSector("World");
    setCampus(false);
    setMetric(k);
  }
  function toggle(s: string) {
    setMenu(menu === s ? "" : s);
  }
  function compare(index: number, id: string) {
    const next = [...pair];
    if (next[1 - index] === id) next.reverse();
    else next[index] = id;
    setPair(next);
    setSlot(-1);
    setTerm("");
  }
  useLayoutEffect(() => {
    const v = createView(
      map.current!,
      islands,
      visit,
      () => {
        setFailed(true);
        setFlat(true);
      },
      () => pickProduct(-1),
    );
    view.current = v;
    return () => v.dispose();
  }, [islands]);
  useLayoutEffect(() => view.current?.lighting(lighting), [lighting, islands]);
  useLayoutEffect(() => {
    view.current?.set({
      selected: sel,
      sector,
      flat,
      route,
      chain,
      air,
      district,
      reset,
      panel: !immersive && (chain || !!sel),
    });
  }, [
    islands,
    sel,
    sector,
    flat,
    route,
    chain,
    air,
    district,
    reset,
    immersive,
  ]);
  effect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (immersive) {
        if (e.key === "Escape") setImmersive(false);
        return;
      }
      if (e.key === "Escape") {
        if (menu === "navigation") menuButton.current?.focus();
        if (menu) {
          setMenu("");
          search.current?.blur();
        } else if (slot >= 0) setSlot(-1);
        else if (district >= 0) setDistrict(-1);
        else if (route) setRoute(undefined);
        else clear();
      }
      if (e.key === "/" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setMenu("search");
        search.current?.focus();
      }
    }
    function away(e: PointerEvent) {
      if (!(e.target as HTMLElement).closest("[data-pop]")) setMenu("");
    }
    const size = () => setFull(!!document.fullscreenElement);
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away);
    document.addEventListener("fullscreenchange", size);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("fullscreenchange", size);
    };
  }, [menu, district, route, slot, immersive]);
  effect(() => {
    document.querySelector(".scroll")?.scrollTo(0, 0);
  }, [panel, sel, route, slot, district]);
  const [cursor, setCursor] = state(-1);
  const results = useMemo(() => {
    const hits = destinations(companies, q, metric);
    const name = foldName(q);
    if (name.length < 2) return hits;
    const matches = hosts
      .filter((p) => foldName(p.name).includes(name))
      .map((host) => ({ host, rank: foldName(host.name) === name ? 96 : 68 }));
    return [...hits, ...matches].sort((a, b) => b.rank - a.rank).slice(0, 7);
  }, [companies, q, metric]);
  const current = results[cursor] ? cursor : -1;
  effect(() => {
    if (menu !== "search") setCursor(-1);
  }, [menu]);
  effect(() => {
    if (current >= 0)
      document
        .getElementById("destination-" + current)
        ?.scrollIntoView({ block: "nearest" });
  }, [current]);
  const [pendingProfile, setPendingProfile] = state<Destination["profile"]>();
  useLayoutEffect(() => {
    if (!pendingProfile) return;
    const dialog = pendingProfile.kind === "leader" ? portrait : employee;
    dialog.current?.showModal();
    setPendingProfile(undefined);
  }, [pendingProfile]);
  function travel(hit: Destination | { host: Person }) {
    if ("host" in hit) {
      setMenu("");
      setQ("");
      search.current?.blur();
      setActiveHost(hit.host);
      return;
    }
    visit(hit.company.id);
    setDistrict(hit.district);
    if (hit.profile?.kind === "leader") setPersonIndex(hit.profile.index);
    if (hit.profile?.kind === "employee") setHandle(hit.profile.handle);
    setPendingProfile(hit.profile);
    search.current?.blur();
  }
  const list = companies
    .filter(
      (c) => match(c, term) && (filter === "World" || filter === c.sector),
    )
    .sort((a, b) => Number(b[metric]) - Number(a[metric]));
  const links = company
    ? routes.filter((r) => r.to === sel || r.from === sel)
    : routes;
  function row(c: Company, action: () => void) {
    return (
      <button key={c.id} className="row" onClick={action}>
        {logo(c)}
        <div>
          <strong>{c.name}</strong>
          <small>
            {c.country} · {c.sector}
            {c.private ? " · Private" : ""}
          </small>
        </div>
        <span>
          {c[metric]
            ? format(c, metric)
            : c.private
              ? "Private"
              : "Unavailable"}
        </span>
        <ChevronRight size={15} />
      </button>
    );
  }
  function edge(r: Supply) {
    const a = lookup(r.from),
      b = lookup(r.to);
    return (
      <button className="edge" onClick={() => trace(r)} key={keyOf(r)}>
        <div>
          {logo(a)}
          {a.name}
          <ArrowRight size={15} />
          {logo(b)}
          {b.name}
        </div>
        <small>{r.label}</small>
      </button>
    );
  }
  const chooseList = (
    <>
      <div className="query">
        <Search />
        <input
          placeholder="Filter companies"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      <div className="filter">
        <select
          aria-label="Filter sectors"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["World", ...sectors].map((v) => (
            <option key={v} value={v}>
              {v === "World" ? "All sectors" : v}
            </option>
          ))}
        </select>
        <span>{list.length} companies</span>
      </div>
      {list.map((c) =>
        row(c, () => (slot < 0 ? visit(c.id) : compare(slot, c.id))),
      )}
      {!list.length && <p>No matches. Try a company, country or product.</p>}
    </>
  );
  const stale = Date.now() - new Date(world.fetched).getTime() > 86400000;
  const peers = company
    ? companies.filter((c) => c.sector === company.sector && c[metric])
    : [];
  const modeName = metricNames[metric];
  return (
    <>
      {immersive && (
        <button
          className="restoreMap"
          ref={restore}
          title="Show controls (Esc)"
          aria-label="Show controls"
          onClick={() => setImmersive(false)}
        >
          <Eye />
        </button>
      )}
      <header hidden={immersive}>
        <button
          className="home"
          aria-label="World0 home"
          onClick={() => {
            go("Technology");
            setCampus(true);
            setMetric("value");
            setFlat(failed);
          }}
        >
          <img src="./atlas.svg" alt="" />
          World<span>0</span>
        </button>
        <div className={"lookup " + (menu === "search" ? "on" : "")} data-pop>
          <div className="query">
            <Search />
            <input
              aria-label="Search companies, products and people"
              placeholder={
                menu === "search" ? "Companies, people, products…" : "Search"
              }
              aria-expanded={menu === "search"}
              aria-controls={menu === "search" ? "destinations" : undefined}
              aria-activedescendant={
                current >= 0 && menu === "search"
                  ? "destination-" + current
                  : undefined
              }
              role="combobox"
              aria-autocomplete="list"
              ref={search}
              value={q}
              onFocus={() => setMenu("search")}
              onClick={() => setMenu("search")}
              onChange={(e) => {
                setCursor(-1);
                setQ(e.target.value);
                setMenu("search");
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (
                  (e.key === "ArrowDown" || e.key === "ArrowUp") &&
                  results.length
                ) {
                  e.preventDefault();
                  setMenu("search");
                  setCursor(
                    e.key === "ArrowDown"
                      ? (current + 1) % results.length
                      : current <= 0
                        ? results.length - 1
                        : current - 1,
                  );
                } else if (e.key === "Enter" && results.length) {
                  e.preventDefault();
                  travel(results[Math.max(0, current)]);
                }
              }}
            />
            {menu === "search" ? (
              <button
                aria-label="Close search"
                onClick={() => {
                  setQ("");
                  setMenu("");
                }}
              >
                <X />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </div>
          {menu === "search" && (
            <div className="pop results">
              {!q.trim() && (
                <>
                  <small>Jump to a place</small>
                  <div className="quickPlaces">
                    {["Launch pad", "Apple Park", "Powerwall", "AWS"].map(
                      (place) => (
                        <button
                          key={place}
                          onClick={() => {
                            const hit = destinations(
                              companies,
                              place,
                              metric,
                            )[0];
                            if (hit) travel(hit);
                          }}
                        >
                          {place}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
              <small>
                {q.trim()
                  ? "Companies, places and people"
                  : "Largest by " + modeName.toLowerCase()}
              </small>
              <div role="listbox" aria-label="Destinations" id="destinations">
                {results.map((hit, index) => {
                  if ("host" in hit)
                    return (
                      <button
                        key={hit.host.name}
                        id={"destination-" + index}
                        role="option"
                        aria-selected={index === current}
                        className="row"
                        onClick={() => travel(hit)}
                      >
                        <img
                          className="brand"
                          src={figureFor(hit.host)}
                          alt=""
                        />
                        <div>
                          <strong>{hit.host.name}</strong>
                          <small>{hit.host.role}</small>
                        </div>
                        <Users />
                      </button>
                    );
                  const c = hit.company;
                  return (
                    <button
                      key={c.id + ":" + hit.label}
                      id={"destination-" + index}
                      role="option"
                      aria-selected={index === current}
                      className="row"
                      onClick={() => travel(hit)}
                    >
                      {logo(c)}
                      <div>
                        <strong>{hit.label || c.name}</strong>
                        <small>
                          {hit.label ? c.name : c.country} · {c.sector}
                        </small>
                      </div>
                      {hit.profile ? (
                        <Users />
                      ) : hit.label ? (
                        <MapPin />
                      ) : (
                        <span>
                          {c[metric]
                            ? format(c, metric)
                            : c.private
                              ? "Private"
                              : "Unavailable"}
                        </span>
                      )}
                      <ChevronRight size={15} />
                    </button>
                  );
                })}
              </div>
              {!results.length && (
                <p role="status">
                  No matches. Try a company, ticker, product, name or @handle.
                </p>
              )}
            </div>
          )}
        </div>
        <Soundtrack />
        <button
          data-pop
          className="menuToggle"
          ref={menuButton}
          aria-controls="world-menu"
          aria-label="Navigation"
          aria-expanded={menu === "navigation"}
          onClick={() => toggle("navigation")}
        >
          {menu === "navigation" ? <X /> : <Menu />}
        </button>
        <nav
          id="world-menu"
          aria-label="World0"
          data-pop
          className={menu === "navigation" ? "opened" : ""}
        >
          {(
            [
              ["", Compass, "Explore"],
              ["directory", LayoutGrid, "Companies"],
              ["chains", Route, "Supply chains"],
              ["compare", ArrowLeftRight, "Compare"],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={label}
              onClick={() => (id ? open(id) : go(sector))}
              className={
                (panel === "profile" || panel === "help" ? "" : panel) === id
                  ? "active"
                  : ""
              }
            >
              <Icon />
              {label}
            </button>
          ))}

          <button onClick={() => open("help")}>
            <CircleHelp />
            Map guide
          </button>
          <button
            onClick={() => {
              setMenu("");
              setImmersive(true);
            }}
          >
            <EyeOff />
            Immersive mode
          </button>
          {document.fullscreenEnabled && (
            <button
              onClick={async () => {
                setMenu("");
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              }}
            >
              {full ? <Minimize2 /> : <Maximize2 />}
              {full ? "Exit fullscreen" : "Fullscreen"}
            </button>
          )}
          <button
            className="dataStamp"
            onClick={() => open("help")}
            title={"Fetched " + time(world.fetched)}
          >
            <Info /> {stale ? "Cached" : "Data"} ·{" "}
            {new Date(world.fetched).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </button>
        </nav>
      </header>
      <main
        data-immersive={immersive}
        ref={map}
        className={
          (chain ? "chain " : "") +
          (sel ? "visit " : "") +
          (route ? "traced " : "")
        }
      >
        <canvas
          aria-label="Company world. Drag to pan, scroll to zoom or use arrow keys."
          tabIndex={0}
        />
        <svg className="flatMap" aria-hidden>
          <path fill="#8eca74" stroke="#ffe4a2" strokeWidth={3} />
        </svg>
        <svg className="lines" aria-hidden>
          {routes.map((r, j) => (
            <g
              key={keyOf(r)}
              data-link={keyOf(r)}
              data-from={r.from}
              data-to={r.to}
              onClick={() => trace(r)}
            >
              <path className="touch">
                <title>{r.label}</title>
              </path>
              <path className="trail" />
              <g className="pulse">
                {air ? (
                  <g stroke="#225078" strokeWidth=".9">
                    <polygon
                      fill="#fff"
                      points="-17,-8 -13,-8 -9,-3 -4,-3 -9,-18 -5,-18 6,-3 14,-3 19,-1 19,1 14,3 6,3 -5,18 -9,18 -4,3 -9,3 -13,8 -17,8 -15,0"
                    />
                    <rect
                      x="-16"
                      y="-2"
                      width="9"
                      height="4"
                      fill="#ed6942"
                      rx="2"
                    />
                    <rect
                      x="12"
                      y="-2"
                      width="2"
                      height="4"
                      fill="#20547b"
                      rx="1"
                    />
                  </g>
                ) : (
                  <g>
                    <polygon
                      points="-12,-5 -36,-10 -24,-3 -39,0 -24,3 -36,10 -12,5"
                      fill="#ffffff99"
                    />
                    <polygon
                      points="-16,-6 10,-6 18,-2 19,0 18,2 10,6 -16,6"
                      fill="#203b55"
                      stroke="#fff"
                      strokeWidth="1.3"
                    />
                    <rect
                      x="-13"
                      y="-5"
                      width="5"
                      height="10"
                      fill="white"
                      rx="1"
                    />
                    {[
                      "#ff7353",
                      "#ffcc61",
                      "#56c7c3",
                      "#ffcc61",
                      "#ff7353",
                      "#f67746",
                    ].map((fill, i) => (
                      <rect
                        key={i}
                        x={-6 + (i % 3) * 6}
                        y={i < 3 ? -4.5 : 0.5}
                        width="5"
                        height="4"
                        fill={fill}
                      />
                    ))}
                  </g>
                )}
                <animateMotion
                  dur={(air ? 12 : 19) + (j % 4) + "s"}
                  rotate="auto"
                  repeatCount="indefinite"
                />
              </g>
            </g>
          ))}
        </svg>
        <div className="pins">
          {sectors.map((v) => (
            <button key={v} data-sector={v} onClick={() => go(v)}>
              {v}
            </button>
          ))}
          {companies
            .filter((c) => available.has(c.id))
            .map((c) => (
              <button
                data-island={c.id}
                key={c.id}
                onClick={() => visit(c.id)}
                title={c.name + " · " + format(c, metric) + " " + modeName}
                aria-label={"Visit " + c.name}
              >
                {logo(c)}
                <span>
                  {c.name}
                  {c.divisions.length > 0 && (
                    <small>
                      {(groupNames[c.id] ?? c.divisions.slice(0, 3)).join(
                        " · ",
                      )}
                    </small>
                  )}
                </span>
                <em>
                  {format(c, metric)}{" "}
                  {metric === "value" && c.private
                    ? "private"
                    : modeName.toLowerCase()}
                </em>
              </button>
            ))}
          {[0, 1, 2, 3].map((j) => (
            <button
              key={j}
              data-part={j}
              className={j === district ? "chosen" : ""}
              onClick={() => setDistrict(j === district ? -1 : j)}
            >
              {company && areasFor(company)[j]}
            </button>
          ))}
        </div>
        <div className="employeeLayer">
          {team.map((p, index) => (
            <button
              className="employeePin"
              key={p.x}
              aria-label={"Meet " + p.name}
              aria-haspopup="dialog"
              onClick={() => {
                setHandle(p.x);
                employee.current?.showModal();
              }}
            >
              <span aria-hidden="true">
                {p.name}
                <small>@{p.x}</small>
              </span>
              <svg viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r="16"
                  fill={["#096759", "#a73c19", "#54408e"][index % 3]}
                  stroke="white"
                  strokeWidth="2"
                />
                <path
                  d="M9 27Q10 17 18 18Q26 17 27 27Q18 34 9 27"
                  fill={["#7ee9da", "#ffd468", "#d8c3ff"][index % 3]}
                />
                <circle
                  cx="18"
                  cy="14"
                  r="6.8"
                  fill={["#f7b77d", "#c78459", "#ffe6bd"][index % 3]}
                />
                <path
                  d="M11 14Q10 6 18 6T25 14L22 11Q17 14 11 12"
                  fill="#182938"
                />
                <path
                  d="M15 15h.1m5.7 0h.1"
                  stroke="#182938"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {index % 3 === 1 && (
                  <path d="M10 12Q11 6 18 6T26 12Z" fill="#ffb128" />
                )}
                {index % 3 === 2 && (
                  <rect
                    x="11"
                    y="21"
                    width="14"
                    height="8"
                    rx="2"
                    fill="#35546b"
                    stroke="white"
                  />
                )}
                {index % 3 === 0 && (
                  <path
                    d="M14 21L18 26L22 21"
                    fill="none"
                    stroke="white"
                    strokeWidth="2"
                  />
                )}
              </svg>
            </button>
          ))}
        </div>
        {team.length > 0 && district < 0 && (
          <dialog
            ref={employee}
            key={"staff-" + sel}
            className="employeeCard"
            aria-labelledby="employee-name"
            onClick={(e) => {
              if (e.target === employee.current) employee.current.close();
            }}
          >
            <div>
              <button
                className="icon"
                aria-label="Close employee profile"
                onClick={() => employee.current?.close()}
              >
                <X />
              </button>
              {colleague && (
                <>
                  <span>{company?.name} · People to follow</span>
                  <h2 id="employee-name">{colleague.name}</h2>
                  <p>{colleague.about}</p>
                  <XProfile handle={colleague.x} />
                  <a
                    className="teamSource"
                    href={colleague.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Source
                  </a>
                </>
              )}
            </div>
          </dialog>
        )}
        <button
          className="founderPin"
          hidden
          aria-label={"View " + lineup[0]?.name}
          onClick={() => showPerson(0)}
        >
          {lineup.length > 0 && (
            <>
              <span>{lineup[0].name}</span>
              <img
                alt=""
                src={figureFor(lineup[0])}
              />
            </>
          )}
        </button>
        {activeHost && (
          <HostDialog
            host={activeHost}
            onClose={() => setActiveHost(undefined)}
          />
        )}
        {person && (
          <dialog
            key={"leader-" + sel}
            ref={portrait}
            className="founderCard"
            aria-label={person.name}
            onClick={(e) => {
              if (e.target === portrait.current) portrait.current.close();
            }}
          >
            <div>
              <button
                className="icon"
                aria-label="Close portrait"
                onClick={() => portrait.current?.close()}
              >
                <X />
              </button>
              <img
                key={person.photo}
                src={figureFor(person)}
                alt={person.name}
              />
              <h2>{person.name}</h2>
              <p>
                {company?.name} · {person.role}
              </p>
              {person.x ? (
                <XProfile handle={person.x} />
              ) : (
                <a
                  href={person.source || "https://" + company?.domain}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Role source <ExternalLink size={15} />
                </a>
              )}
              {lineup.length > 1 && (
                <button
                  className="otherLeader"
                  onClick={() =>
                    setPersonIndex((personIndex + 1) % lineup.length)
                  }
                >
                  View {lineup[(personIndex + 1) % lineup.length].name}{" "}
                  <ArrowRight />
                </button>
              )}
            </div>
          </dialog>
        )}
        {!chain && panel !== "directory" && (
          <div className="sectorZone" data-pop>
            {company ? (
              <button
                className="surface tool"
                onClick={() => (district >= 0 ? setDistrict(-1) : clear())}
              >
                <ArrowLeft />
                {district >= 0
                  ? company.name
                  : sector === "World"
                    ? "World view"
                    : sector}
              </button>
            ) : (
              <button
                className="surface tool"
                aria-expanded={menu === "sectors"}
                onClick={() => toggle("sectors")}
              >
                <Globe2 />
                {sector === "World" ? "All sectors" : sector}
                <ChevronDown />
              </button>
            )}
            {!sel && (
              <div className="measure">
                <button
                  className="surface tool"
                  aria-label={
                    "Size islands by " + (campus ? "Campus" : modeName)
                  }
                  aria-expanded={menu === "size"}
                  onClick={() => toggle("size")}
                >
                  <Layers />
                  {campus ? "Campus" : modeName}
                  <ChevronDown />
                </button>
                {menu === "size" && (
                  <div className="pop choices">
                    <small>Size islands by</small>
                    <button
                      className={campus ? "selected" : ""}
                      aria-pressed={campus}
                      onClick={() => {
                        setCampus(true);
                        setMetric("value");
                        setMenu("");
                      }}
                    >
                      <Building2 />
                      Campus
                    </button>
                    {metrics.map((k) => {
                      const Icon = icons[k];
                      return (
                        <button
                          key={k}
                          disabled={
                            !!route &&
                            (!lookup(route.from)[k] || !lookup(route.to)[k])
                          }
                          onClick={() => {
                            chooseMetric(k);
                            setMenu("");
                          }}
                          aria-pressed={!campus && metric === k}
                          className={!campus && metric === k ? "selected" : ""}
                        >
                          <Icon />
                          {metricNames[k]}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {menu === "sectors" && (
              <div className="pop sectors">
                <small>
                  {companies.length} companies · {sectors.length} regions
                </small>
                {[
                  "World",
                  "AI labs",
                  "Startups",
                  ...sectors
                    .filter((s) => !["Startups", "AI labs"].includes(s))
                    .sort(),
                ].map((name) => (
                  <button key={name} onClick={() => go(name)}>
                    {name === "World" ? "All sectors" : name}
                    <span>
                      {sector === name ? (
                        <Check />
                      ) : name === "World" ? (
                        islands.length
                      ) : (
                        companies.filter((c) => c.sector === name).length
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div
          data-pop
          className={"maptools " + (menu === "tools" ? "expanded" : "")}
        >
          {!failed && (
            <div className="lighting">
              <button
                className="surface lightButton"
                aria-label={"Lighting · " + lighting}
                title="Lighting"
                aria-expanded={menu === "lighting"}
                onClick={() => toggle("lighting")}
              >
                <LightIcon />
              </button>
              {menu === "lighting" && (
                <div className="pop choices lightChoices">
                  <small>Lighting</small>
                  {(["Day", "Sunset", "Night", "Auto"] as const).map((v) => {
                    const Icon = {
                      Day: Sun,
                      Sunset,
                      Night: Moon,
                      Auto: Clock3,
                    }[v];
                    return (
                      <button
                        key={v}
                        aria-pressed={lighting === v}
                        className={lighting === v ? "selected" : ""}
                        onClick={() => {
                          setLighting(v);
                          setMenu("");
                        }}
                      >
                        <Icon />
                        {v}
                        {v === "Auto" ? " · 20 min" : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          <button
            className="surface compass"
            aria-label="Map controls"
            aria-expanded={menu === "tools"}
            title="Map controls"
            onClick={() => toggle("tools")}
          >
            <b>N</b>
            <svg width="22" height="29" viewBox="0 0 24 32">
              <path fill="#fa644e" d="M12 0 21 19 12 15 3 19Z" />
              <path fill="#233b4b" d="M12 32 21 19 12 15 3 19Z" />
            </svg>
          </button>
          <div className="surface stack">
            <button
              aria-label="Reset north"
              title="Reset north"
              onClick={() => view.current?.north()}
            >
              <Compass />
            </button>
            <button
              title="Zoom in"
              aria-label="Zoom in"
              onClick={() => view.current?.zoom(0.72)}
            >
              <Plus />
            </button>
            <button
              title="Zoom out"
              aria-label="Zoom out"
              onClick={() => view.current?.zoom(1.39)}
            >
              <Minus />
            </button>
            <button
              title="Recenter map"
              aria-label="Recenter map"
              onClick={() => view.current?.recenter()}
            >
              <LocateFixed />
            </button>
          </div>
          <div className="surface stack">
            <button
              title="Rotate map"
              aria-label="Rotate map"
              onClick={() => view.current?.rotate(-Math.PI / 4)}
            >
              <RotateCw />
            </button>
            <button
              disabled={failed}
              title={
                failed
                  ? "Flat map · WebGL unavailable"
                  : flat
                    ? "Tilt map"
                    : "Overhead map"
              }
              onClick={() => setFlat(!flat)}
            >
              {flat ? "3D" : "2D"}
            </button>
          </div>
        </div>
        {!sel && !chain && panel !== "directory" && (
          <button
            className={
              "surface miniworld " + (sector === "World" ? "overview" : "")
            }
            onClick={() => go(sector === "World" ? "Technology" : "World")}
            title="Change world view"
          >
            <svg viewBox={miniBounds} preserveAspectRatio="xMidYMid meet">
              {islands.map((i) => (
                <polygon
                  key={i.company.id}
                  fill={sector === i.company.sector ? "#ffe497" : "#a4dcb0"}
                  stroke="#d3efc2"
                  strokeWidth=".84"
                  points={i.points
                    .map((p) => [p[0] + i.x, p[1] + i.z].join(","))
                    .join(" ")}
                />
              ))}
              <rect
                data-viewport=""
                stroke="white"
                strokeWidth="3"
                fill="white"
                fillOpacity=".14"
                rx="3"
              />
            </svg>
            <span>
              <Scan />
              {sector === "World" ? "Technology" : "World view"}
            </span>
          </button>
        )}
        {company && (
          <aside className="surface profile" key={sel}>
            <div className="title">
              <span className="eyebrow">
                {company.sector} / {company.id}
              </span>
              <button
                aria-label="Close company"
                className="icon"
                onClick={clear}
              >
                <X />
              </button>
            </div>
            <div className="scroll">
              <div className="identity">
                {logo(company)}
                <div>
                  <h2>{company.name}</h2>
                  <small>
                    <MapPin />
                    {company.country}
                    <a
                      className="officialSite"
                      href={"https://" + company.domain}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={company.domain}
                    >
                      Website <ExternalLink />
                    </a>
                  </small>
                </div>
              </div>
              {district < 0 ? (
                <CompanyOverview key={company.id} company={company} />
              ) : (
                <p>{company.about}</p>
              )}
              {district < 0 && company.id === "TSLA" && <GuidePortrait />}
              {district < 0 && lineup.length > 0 && (
                <div className="leadStrip">
                  {lineup.map((entry, index) => (
                    <button key={entry.name} onClick={() => showPerson(index)}>
                      <img alt="" src={figureFor(entry)} />
                      <span>
                        {entry.name}
                        <small>{entry.role}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {district < 0 && guest && (
                <button
                  className="guestPick"
                  onClick={() => setActiveHost(guest)}
                >
                  <img src={figureFor(guest)} alt="" />
                  <span>
                    <small>Guest creator</small>
                    {guest.name}
                  </span>
                  <ChevronRight size={16} />
                </button>
              )}
              {isSpace(company.id) &&
                !failed &&
                (district === 2 || district === -1) && (
                  <button
                    className="launch"
                    disabled={!!flight}
                    aria-live="polite"
                    onClick={() => {
                      if (district < 0) {
                        setFlat(false);
                        setDistrict(2);
                      } else {
                        setFlat(false);
                        view.current?.launch(setFlight);
                      }
                    }}
                  >
                    {flight ||
                      (district === 2
                        ? "Start launch"
                        : "Visit launch pad")}{" "}
                    <MoveUpRight />
                  </button>
                )}
              <div className="showcase">
                {district >= 0 && district !== 3 && (
                  <div className="productSwitch">
                    <button
                      aria-label="Previous exhibit"
                      onClick={() =>
                        pickProduct(
                          products[
                            (productIndex + products.length - 1) %
                              products.length
                          ].index,
                        )
                      }
                    >
                      <ArrowLeft />
                    </button>
                    <div>
                      <strong>{areasFor(company)[district]}</strong>
                      <small>
                        {district >= 4 || solarDistrict(company.id, district)
                          ? category(company, areasFor(company)[district])
                          : "Workplace"}{" "}
                        · {productIndex + 1} / {products.length}
                      </small>
                    </div>
                    <button
                      aria-label="Next exhibit"
                      onClick={() =>
                        pickProduct(
                          products[(productIndex + 1) % products.length].index,
                        )
                      }
                    >
                      <ArrowRight />
                    </button>
                  </div>
                )}
                <button
                  className="browseProducts"
                  aria-expanded={browse}
                  onClick={() => setBrowse(!browse)}
                >
                  <Layers />
                  Products & activities · {products.length}
                  <ChevronDown />
                </button>
                {browse && (
                  <div className="inventory">
                    <input
                      aria-label="Filter products"
                      placeholder="Filter products and activities"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                    />
                    <div>
                      {products
                        .filter((p) =>
                          p.name
                            .toLowerCase()
                            .includes(productQuery.toLowerCase().trim()),
                        )
                        .map(({ name, index }) => (
                          <button
                            key={index}
                            aria-pressed={index === district}
                            onClick={() => pickProduct(index)}
                          >
                            {name}
                          </button>
                        ))}
                      {!products.some((p) =>
                        p.name
                          .toLowerCase()
                          .includes(productQuery.toLowerCase().trim()),
                      ) && <small>No matches</small>}
                    </div>
                    <small>
                      Selected products, brands, services and projects.
                      Availability varies.
                    </small>
                    {company.productSource && (
                      <a
                        href={company.productSource}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Company reference <ExternalLink />
                      </a>
                    )}
                  </div>
                )}
              </div>
              {company.aliases && district < 0 && !browse && (
                <div
                  className="groupLinks"
                  aria-label="Group companies, brands and products"
                >
                  {company.aliases.map((name) => {
                    const index = areasFor(company).findIndex(
                      (a) => a.toLowerCase() === name.toLowerCase(),
                    );
                    return index < 0 ? null : (
                      <button key={name} onClick={() => pickProduct(index)}>
                        {name}
                      </button>
                    );
                  })}
                </div>
              )}
              {district >= 0 && (
                <button className="back" onClick={() => setDistrict(-1)}>
                  <ArrowLeft />
                  Back to {company.name}
                </button>
              )}
              {district >= 0 && (
                <div className="insight districtInfo">
                  <strong>{areasFor(company)[district]}</strong>
                  <p>{describe(company, district)}</p>
                  {reference && (
                    <a target="_blank" rel="noreferrer" href={reference}>
                      Facility source <ExternalLink />
                    </a>
                  )}
                  {solarDistrict(company.id, district) && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={solarSites[company.id].url}
                    >
                      Project source <ExternalLink />
                    </a>
                  )}
                  {windProject && (
                    <>
                      <small>Illustrative layout and rotor speed</small>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={windProject.url}
                      >
                        Wind project source <ExternalLink />
                      </a>
                    </>
                  )}
                  {company.id === "ASML" &&
                    ["Lithography", "Wafer inspection"].includes(
                      category(company, areasFor(company)[district]),
                    ) && (
                      <small>
                        Illustrative cutaway with an enlarged wafer.
                      </small>
                    )}
                  {highlights[areasFor(company)[district]] && (
                    <a
                      href={highlights[areasFor(company)[district]][1]}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Product details <ExternalLink />
                    </a>
                  )}
                  {district === 3 && siteFor(company).url && (
                    <a
                      href={siteFor(company).url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read about this site <ExternalLink />
                    </a>
                  )}
                  {(company.id === "ANT" || company.id === "OPENAI") && (
                    <button className="back" onClick={() => visit("AMZN")}>
                      Visit Amazon for AWS <ArrowRight />
                    </button>
                  )}
                </div>
              )}
              {campus && (
                <p className="note">
                  Campus model · {intensity(company)}× land factor. Estimated
                  from valuation, staff and sales. No measured acreage.
                </p>
              )}
              <div className="facts">
                {metrics.map((m) => (
                  <button
                    key={m}
                    disabled={!company[m]}
                    onClick={() => chooseMetric(m)}
                    className={!campus && m === metric ? "current" : ""}
                  >
                    <small>
                      {m === "revenue"
                        ? "Revenue · TTM"
                        : m === "value"
                          ? company.private
                            ? "Private value"
                            : "Market cap"
                          : metricNames[m]}
                    </small>
                    <b>{format(company, m)}</b>
                  </button>
                ))}
                <div>
                  <small>Pretax · TTM</small>
                  <b>{fmt(company.earnings)}</b>
                </div>
              </div>
              <div className="insight">
                <strong>
                  #
                  {1 +
                    peers.filter(
                      (c) => Number(c[metric]) > Number(company[metric]),
                    ).length}{" "}
                  of {peers.length} in {company.sector}
                </strong>
                <small>
                  By {modeName.toLowerCase()} among mapped companies with data
                </small>
                {company.people && company.revenue ? (
                  <div>
                    Revenue per employee{" "}
                    <b>
                      {"$" +
                        Math.round(
                          company.revenue / company.people,
                        ).toLocaleString("en-US")}
                    </b>
                  </div>
                ) : null}
                {company.revenue && company.earnings != null && (
                  <div>
                    Pretax margin{" "}
                    <b>
                      {((company.earnings * 100) / company.revenue).toFixed(1)}%
                    </b>
                  </div>
                )}
              </div>
              {company.note && (
                <a
                  className="note"
                  href={company.filing}
                  target="_blank"
                  rel="noreferrer"
                >
                  {company.note} <ExternalLink />
                </a>
              )}
              {company.private ? (
                <p className="note">
                  Private valuation · {company.date}. A dash means no comparable
                  figure is available.
                </p>
              ) : (
                <div className="between">
                  <span>Share price · delayed</span>
                  <strong>
                    $
                    {company.price?.toLocaleString("en-US", {
                      maximumFractionDigits: 3,
                    })}
                  </strong>
                </div>
              )}
              <h3>Explore the island</h3>
              {stations[company.id] && (
                <p className="note">
                  Look for {stations[company.id].name}, the little robot that{" "}
                  {stations[company.id].job} near the waterfront.
                </p>
              )}
              {areasFor(company)
                .slice(0, 4 + facilities(company.id).length)
                .map((v, j) => (
                  <button
                    className={"division " + (j === district ? "on" : "")}
                    key={v}
                    onClick={() => setDistrict(j === district ? -1 : j)}
                  >
                    <Building2 />
                    {v}
                    <MoveUpRight />
                  </button>
                ))}
              <p className="note">
                Districts represent subsidiaries, brands or business activities.
                Workers and their locations are illustrative.
              </p>
              <h3>Supply connections · {links.length}</h3>
              {links.length ? (
                links.map(edge)
              ) : (
                <p>No documented routes in this selection yet.</p>
              )}
              <a href={company.source} target="_blank" rel="noreferrer">
                {company.private ? "Valuation source" : "Financial source"}{" "}
                <ExternalLink />
              </a>
              <button className="source" onClick={() => open("help")}>
                {company.private
                  ? "Data guide"
                  : "Public feed · " + time(world.fetched)}
              </button>
            </div>
            <button
              className="primary"
              onClick={() => {
                clear();
                setPair([company.id, company.id === "NVDA" ? "INFY" : "NVDA"]);
                setPanel("compare");
                setSlot(1);
              }}
            >
              <ArrowLeftRight />
              Compare {company.name}
            </button>
          </aside>
        )}
        {(chain || panel === "directory") && (
          <aside className="surface side">
            {header(
              chain ? <Route /> : <LayoutGrid />,
              chain ? "Supply chains" : "Companies",
              clear,
            )}
            <div className="scroll">
              {chain && (
                <div className="transit">
                  <button aria-pressed={!air} onClick={() => setAir(false)}>
                    <Ship />
                    Sea
                  </button>
                  <button aria-pressed={air} onClick={() => setAir(true)}>
                    <Plane />
                    Air
                  </button>
                </div>
              )}
              {!chain ? (
                <>
                  <div className="transit directorySwitch">
                    <button
                      aria-pressed={!directoryPeople}
                      onClick={() => setDirectoryPeople(false)}
                    >
                      Companies
                    </button>
                    <button
                      aria-pressed={directoryPeople}
                      onClick={() => setDirectoryPeople(true)}
                    >
                      People
                    </button>
                  </div>
                  {directoryPeople ? (
                    <PortraitDirectory companies={companies} travel={travel} />
                  ) : (
                    chooseList
                  )}
                </>
              ) : route ? (
                <>
                  <button className="back" onClick={() => setRoute(undefined)}>
                    <ArrowLeft />
                    All connections
                  </button>
                  <div className="connection">
                    {[route.from, route.to].map((id, j) => (
                      <React.Fragment key={id}>
                        {j === 1 && (
                          <div className="cargo">
                            <ArrowRight />
                            {route.label}
                          </div>
                        )}
                        <button className="stop" onClick={() => visit(id)}>
                          {logo(lookup(id))}
                          <div>
                            <b>{lookup(id).name}</b>
                            <small>
                              {lookup(id).sector} · {lookup(id).country}
                            </small>
                          </div>
                          <ChevronRight />
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                  <p>
                    Vehicles illustrate supply direction, not actual shipments
                    or transport methods. Partnerships can include joint
                    development.
                  </p>
                  <a href={route.url} target="_blank" rel="noreferrer">
                    Read the announcement <ExternalLink />
                  </a>
                  <h3>Connected routes</h3>
                  {routes
                    .filter(
                      (r) =>
                        r !== route &&
                        [r.from, r.to].some((v) =>
                          [route.from, route.to].includes(v),
                        ),
                    )
                    .map(edge)}
                </>
              ) : (
                <>
                  <p>
                    Follow {routes.length} documented supply and technology
                    relationships across industries. Select one route to follow
                    it. Movement illustrates direction, not live deliveries.
                  </p>
                  <div className="query">
                    <Search />
                    <input
                      value={term}
                      onChange={(e) => setTerm(e.target.value)}
                      placeholder="Find a connection"
                    />
                  </div>
                  {routes
                    .filter((r) =>
                      [
                        r.label,
                        lookup(r.from).name,
                        lookup(r.to).name,
                        r.from,
                        r.to,
                      ]
                        .join(" ")
                        .toLowerCase()
                        .includes(term.toLowerCase()),
                    )
                    .map(edge)}
                  {!routes.some((r) =>
                    [
                      r.label,
                      lookup(r.from).name,
                      lookup(r.to).name,
                      r.from,
                      r.to,
                    ]
                      .join(" ")
                      .toLowerCase()
                      .includes(term.toLowerCase()),
                  ) && <p>No matching routes.</p>}
                </>
              )}
            </div>
          </aside>
        )}
        {(panel === "compare" || panel === "help") && (
          <div
            className="shade"
            onClick={(e) => e.target === e.currentTarget && clear()}
          >
            <section className="surface modal" role="dialog" aria-modal>
              {panel === "compare" ? (
                <>
                  {header(
                    <ArrowLeftRight />,
                    slot < 0 ? "Compare companies" : "Choose a company",
                    clear,
                  )}
                  <div className="scroll">
                    {slot >= 0 ? (
                      <>
                        <button
                          className="back"
                          onClick={() => {
                            setSlot(-1);
                            setTerm("");
                            setFilter("World");
                          }}
                        >
                          <ArrowLeft />
                          Back to comparison
                        </button>
                        {chooseList}
                      </>
                    ) : (
                      <>
                        <div className="pair">
                          {pair.map((id, j) => (
                            <button key={id} onClick={() => setSlot(j)}>
                              {logo(lookup(id))}
                              {lookup(id).name}
                              <ChevronDown />
                            </button>
                          ))}
                        </div>
                        {([...metrics, "earnings"] as const).map((m) => {
                          const max = Math.max(
                            ...pair.map((id) =>
                              Math.abs(Number(lookup(id)[m])),
                            ),
                          );
                          return (
                            <div className="compare" key={m}>
                              <h3>
                                {m === "earnings"
                                  ? "Pretax earnings · TTM"
                                  : metricNames[m] +
                                    (m === "revenue" ? " · TTM" : "")}
                              </h3>
                              {pair.map((id) => (
                                <div key={id}>
                                  <span>{id}</span>
                                  <em>
                                    <i
                                      style={{
                                        width:
                                          (Math.abs(Number(lookup(id)[m])) /
                                            (max || 1)) *
                                            100 +
                                          "%",
                                        background:
                                          Number(lookup(id)[m]) < 0
                                            ? "#ec644e"
                                            : undefined,
                                      }}
                                    />
                                  </em>
                                  <b>{fmt(lookup(id)[m], m === "people")}</b>
                                </div>
                              ))}
                            </div>
                          );
                        })}
                        <p className="note">
                          Bars show magnitude. Red indicates loss. A dash means
                          unavailable. Valuation uses market caps for listed
                          companies and dated estimates for private companies.
                          Headcount definitions and reporting dates can differ.
                        </p>
                        <div className="pair">
                          {pair.map((id) => (
                            <button key={id} onClick={() => visit(id)}>
                              Visit {lookup(id).name}
                              <ArrowRight />
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <>
                  {header(<CircleHelp />, "Map guide", clear)}
                  <div className="scroll guide">
                    <h3>
                      {companies.length} companies · {sectors.length}{" "}
                      archipelagos
                    </h3>
                    <p>
                      Campus mode models land demand. It raises each ratio to
                      the power 0.8 before blending valuation (50%), employees
                      (25%) and sales (25%) relative to $1T, 180,000 staff and
                      $300B. Missing inputs use the valuation score. Land
                      factors range from 1× for offices to 2.5× for launch
                      sites. These are illustrative estimates. Rankings in this
                      mode use valuation.
                    </p>
                    <p>
                      In the three financial and workforce views, island area is
                      proportional to the selected metric across the entire
                      world. Water, skyline heights, people and ships are
                      decorative. There are {islands.length} islands on this
                      layer. Missing data never becomes a zero-sized company.
                    </p>
                    <h3>Background music</h3>
                    <p>
                      <a
                        href="https://opengameart.org/content/exploration-theme"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Exploration Theme <ExternalLink />
                      </a>{" "}
                      by Cleyton Kauffman · CC0. Music begins with your first
                      interaction. Use the speaker to mute or resume.
                    </p>
                    <h3>Products and lighting</h3>
                    <p>
                      Open Products &amp; activities on any island or search for
                      a product by name. Use the arrows to browse its
                      collection. Exhibits are stylized category models.
                      Catalogs are curated and can include past products and
                      announced projects.
                    </p>
                    <p>
                      The sun button switches between Day, Sunset, Night and a
                      20-minute automatic cycle. The orbiting satellite appears
                      at high altitude in tilted map views.
                    </p>
                    <h3>Who qualifies?</h3>
                    <p>
                      We screen listed companies for $100B in market value, $50B
                      in trailing sales or 200,000 workers. The selection
                      includes additional regional and industry leaders. We
                      review duplicates and financial anomalies before adding
                      companies. It is not an exhaustive ranking.
                    </p>
                    <p>
                      Startups have a documented private valuation of at least
                      $10B. Choose Valuation for private firms and listed
                      companies together. Each private estimate is dated and
                      reviewed separately. Private estimates and market prices
                      are not interchangeable.
                    </p>
                    <p>
                      Drag to pan. Scroll or pinch to zoom. Shift-drag to
                      rotate. Select a company to explore its districts. Open
                      Companies for a searchable list, or press / to find a
                      product.
                    </p>
                    <p>
                      Supply chains show documented business relationships.
                      Choose a route for the original announcement. The
                      animation does not represent actual shipments, value or
                      timing.
                    </p>
                    <h3>Data and timing</h3>
                    <p>
                      Last downloaded {time(world.fetched)}. GitHub Pages checks
                      daily. The local server checks hourly. Prices can lag by
                      minutes or hours. Figures stay cached when a source is
                      unavailable.
                    </p>
                    <p>
                      TTM means trailing 12 months. Sales and pretax earnings,
                      workforce counts and market values have different
                      reporting dates. Company reporting scopes vary,
                      particularly in finance. All monetary values are in US
                      dollars.
                    </p>
                    {Object.entries(world.sources).map(([k, url]) => (
                      <a key={k} href={url} target="_blank" rel="noreferrer">
                        CompaniesMarketCap · {k}
                        <ExternalLink />
                      </a>
                    ))}
                    <p className="note">
                      Company marks from CompaniesLogo via CompaniesMarketCap
                      and company favicons belong to their respective owners.
                      Districts are illustrative, not a legal ownership
                      registry.
                    </p>
                    {failed && (
                      <p>
                        WebGL is unavailable here. You’re using the flat map.
                      </p>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </>
  );
}
const container = createRoot(document.getElementById("root")!);
let previous = "";
async function load() {
  try {
    const data: World = await fetch("./world.json", { cache: "no-store" }).then(
      (r) => r.json(),
    );
    if (!data.companies.length || previous === data.fetched) return;
    previous = data.fetched;
    container.render(<App world={data} />);
  } catch {
    if (!previous)
      container.render(
        <div className="loading">
          Map data unavailable. <button onClick={load}>Retry</button>
        </div>,
      );
  }
}
load();
setInterval(load, 60000);
