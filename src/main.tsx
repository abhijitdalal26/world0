import { stuntSites } from "./surf/stuntRuns";
import { SurfChart } from "./surf/SurfChart";
import { kickers, rampStarts } from "./surf/polar";
import { SurfboardButton, RideControls } from "./surf/MapSurfUI";
import "./surf/channelLabels.css";
import { startTraffic } from "./traffic";
import { campusPlan } from "./plots";
import { teamFor } from "./team";
import { preparePrices } from "./StockCard";
import { CompanyBrief, prepareBrief } from "./CompanyBrief";
import { people, hosts, guestFor, type Person } from "./people";
import { HostDialog, PortraitDirectory, foldName } from "./PortraitDirectory";
import { facilitySource } from "./facilities";
import { windSite } from "./wind";
import { solarDistrict, solarSites } from "./solar";
import { highlights } from "./featured";
import { Discover, Share, Welcome, useIslands } from "./Discovery";
import { Telescope } from "lucide-react";
import "./discovery.css";
import { Soundtrack } from "./soundtrack";
import type { Lighting } from "./lighting";
import { Sun, Sunset, Moon, Clock3 } from "lucide-react";
import { category } from "./exhibit";
import { destinations, type Destination } from "./search";
import { MissionPanel } from "./MissionPanel";
import { isSpace } from "./industry";
import {
  areasFor,
  siteFor,
  describe,
} from "./campus";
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
  LayoutGrid,
  Search,
  CircleHelp,
  ChevronDown,
  ChevronRight,
  X,
  Plus,
  Minus,
  Scan,
  Globe2,
  Users,
  Layers,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Check,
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
  mapIslands,
  atlasGeometryDate,
  metricNames,
  fmt,
  sectors,
  match,
  type World,
  type Metric,
  type Company,
} from "./layout";
import { figureFor } from "./people";
import { readVisit, surfRoute, travelUrl, visitLink } from "./visitLink";
import { createView } from "./scene";

const metric = "value" as const;
type Panel = "discover" | "directory" | "help" | "profile" | "";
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
function App({ world }: { world: World }) {
  const employee = useRef<HTMLDialogElement>(null);
  const portrait = useRef<HTMLDialogElement>(null);
  const { companies } = world;
  const lookup = (id: string) => companies.find((c) => c.id === id)!;
  const [lighting, setLighting] = state<Lighting>("Auto");
  const LightIcon = { Day: Sun, Sunset, Night: Moon, Auto: Clock3 }[lighting];
  const [flight, setFlight] = state("");
  const [initial] = state(() => readVisit(new URL(location.href), companies));
  const [sector, setSector] = state(initial.company?.sector ?? "Technology"),
    [panel, setPanel] = state<Panel>(initial.company ? "profile" : "");
  const [sel, setSel] = state(initial.company?.id ?? ""),
    [reset, setReset] = state(0);
  effect(() => { recordIsland?.(sel); }, [sel]);
  const [q, setQ] = state(""),
    [menu, setMenu] = state(""),
    [district, setDistrict] = state(initial.district),
    [flat, setFlat] = state(false),
    [failed, setFailed] = state(false);
  const [filter, setFilter] = state("World"),
    [term, setTerm] = state(""),
    [full, setFull] = state(false);
  const [immersive, setImmersive] = state(!initial.company);
  const [travel,setTravel]=state("");
  const [chartOpen,setChartOpen]=state(false);
  function openChart(){
    if(!view.current || document.querySelector("dialog[open],#ride-guide")) return;
    view.current.travelInput("Guide",true);
    setChartOpen(true);
  }
  function closeChart(){
    setChartOpen(false);
    view.current?.travelInput("Guide",false);
  }
  const launchOnLoad = useRef(surfRoute(new URL(location.href)));
  function endTravel(){
    setChartOpen(false);
    view.current?.stopTravel();
    history.replaceState(history.state, "", travelUrl(new URL(location.href), false));
  }
  function toggleTravel(){
    if(travel){endTravel();return;}
    visits.dismiss();setMenu("");setFlat(false);view.current?.startTravel(sel);
    history.replaceState(history.state, "", travelUrl(new URL(location.href), true));
  }
  const menuButton = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLButtonElement>(null);
  const previousMode = useRef(immersive);
  useLayoutEffect(() => {
    if (immersive && !previousMode.current)
      restore.current?.focus({ preventScroll: true });
    else if (menu === "search") search.current?.focus();
    else if (!immersive && previousMode.current)
      menuButton.current?.focus({ preventScroll: true });
    previousMode.current = immersive;
  }, [immersive, menu]);
  const map = useRef<HTMLDivElement>(null),
    view = useRef<ReturnType<typeof createView> | null>(null),
    search = useRef<HTMLInputElement>(null);
  // Shared profile links can be read without ever drawing the map.
  const [expanded, setExpanded] = state(initial.expanded);
  const [visitedMap, setVisitedMap] = state(!initial.expanded);
  const needsMap = visitedMap || !expanded;
  effect(() => {
    if (!expanded) setVisitedMap(true);
  }, [expanded]);
  const islands = useMemo(
    () => needsMap ? mapIslands(world) : [],
    [world, needsMap],
  );
  const hintCount = useMemo(
    () =>
      world.mapLayout?.hintCount ?? islands.reduce(
        (count, i) => Math.max(count, campusPlan(i).coords.length),
        0,
      ),
    [islands, world.mapLayout],
  );
  const miniBounds = useMemo(() => {
    if (!islands.length) return "0 0 1 1";
    const x = Math.min(...islands.map((i) => i.x - i.outer)) - 4,
      z = Math.min(...islands.map((i) => i.z - i.outer)) - 4;
    return [
      x,
      z,
      Math.max(...islands.map((i) => i.x + i.outer)) + 4 - x,
      Math.max(...islands.map((i) => i.z + i.outer)) + 4 - z,
    ].join(" ");
  }, [islands]);
  const visits = useIslands(sel);
  effect(() => {
    const network = (navigator as Navigator & {connection?: {saveData?: boolean; effectiveType?: string}}).connection;
    if (expanded || network?.saveData || network?.effectiveType?.includes("2g")) return;
    const timer = window.setTimeout(() => {
      if (document.hidden) return;
      if (!sel) prepareBrief(world.fetched);
      else {
        void import("../scripts/officers.json").catch(() => {});
        if (!lookup(sel)?.private) preparePrices(world.fetched);
      }
    }, sel ? 180 : 450);
    return () => window.clearTimeout(timer);
  }, [sel, expanded, world.fetched]);
  const company = sel ? lookup(sel) : null;
  effect(() => {
    const next = visitLink(
      new URL(location.href),
      company ?? undefined,
      district,
      expanded,
    );
    if (location.href !== next.href)
      history.replaceState(history.state, "", next.href);
    document.title = travel ? "World Zero Surf" : company ? company.name + (expanded ? " · Company profile" : "") + " | World0" : "World0 | Explore the world of companies";
  }, [company, district, expanded, !!travel]);
  effect(() => {
    function restoreVisit() {
      const v = readVisit(new URL(location.href), companies);
      clear();
      setImmersive(false);
      if (v.company) {
        setPanel("profile");
        setSel(v.company.id);
        setDistrict(v.district);
        setExpanded(v.expanded);
      }
    }
    window.addEventListener("popstate", restoreVisit);
    return () => window.removeEventListener("popstate", restoreVisit);
  }, [companies]);
  function showProfile() {
    if (!company) return;
    history.pushState({ worldProfile: true }, "", visitLink(new URL(location.href), company, -1, true));
    setExpanded(true);
  }
  function closeProfile() {
    if (history.state?.worldProfile) history.back();
    else setExpanded(false);
  }
  const [directoryPeople, setDirectoryPeople] = state(false);
  const [activeHost, setActiveHost] = state<Person>();
  const [personIndex, setPersonIndex] = state(0);
  const [nearbyTeam, setNearbyTeam] = state("");
  const teamId = sel || nearbyTeam;
  const team = teamFor(teamId);
  const teamName = teamId ? lookup(teamId)?.name : "";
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
  const catalogButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (browse) catalogButton.current?.scrollIntoView({ block: "start" });
  }, [browse]);
  const locations = company
    ? areasFor(company).map((name, index) => ({ name, index }))
    : [];
  const products = locations.filter((p) => p.index !== 3);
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

  function clear() {
    setExpanded(false);
    setBrowse(false);
    setProductQuery("");
    setPanel("");
    setDirectoryPeople(false);
    setPersonIndex(0);
    setSel("");
    setDistrict(-1);
    setMenu("");
    setQ("");
    setTerm("");
    setFilter("World");
  }
  const [guestVisits, setGuestVisits] = state<Record<string, number>>({});
  const guest = guestFor(sel, guestVisits[sel] ?? 1);
  function visit(id: string) {
    setImmersive(false);
    setGuestVisits((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    clear();
    // Keep the origin sector and map camera for the return trip.
    setPanel("profile");
    setSel(id);
  }
  function go(name: string) {
    clear();
    setSector(name);
    setReset((n) => n + 1);
  }
  function open(p: Panel) {
    clear();
    if (panel !== p) setPanel(p);
  }
  function toggle(s: string) {
    setMenu(menu === s ? "" : s);
  }
  useLayoutEffect(() => {
    if (!islands.length) return;
    const v = createView(
      map.current!,
      islands,
      visit,
      () => {
        setFailed(true);
        setFlat(true);
      },
      () => pickProduct(-1),
      setNearbyTeam,
      (part) => {
        setImmersive(false);
        pickProduct(part);
      },
      setTravel,
    );
    view.current = v;
    return () => { v.stopTravel(); v.dispose(); view.current = null; };
  }, [islands]);
  useLayoutEffect(() => view.current?.covered(expanded), [expanded, islands]);
  useLayoutEffect(() => view.current?.lighting(lighting), [lighting, islands]);
  useLayoutEffect(() => {
    view.current?.set({
      selected: sel,
      sector,
      flat,
      chain: false,
      air: false,
      district,
      reset,
      guest: !!guest,
      guestSlug: guest?.photo.split("/").pop(),
      panel: !immersive && !!sel,
    });
  }, [
    islands,
    sel,
    sector,
    flat,
    district,
    reset,
    immersive,
    guest?.photo,
  ]);
  useLayoutEffect(()=>{
    if(launchOnLoad.current !== null && view.current && !failed){
      const route = launchOnLoad.current;
      launchOnLoad.current=null;
      visits.dismiss();
      view.current.startTravel(route === "north" ? "snowline" : rampStarts.some(s => s.id === route) ? route : sel);
    }
  },[islands,failed]);
  effect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if(travel){
        if(e.key==="Escape" && !document.fullscreenElement)endTravel();
        if(e.code==="KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey){e.preventDefault();openChart();}
        return;
      }
      if (e.key === "Escape") {
        if (menu === "navigation") menuButton.current?.focus();
        if (menu) {
          setMenu("");
          search.current?.blur();
        } else if (immersive) setImmersive(false);
        else if (district >= 0) setDistrict(-1);
        else clear();
      }
      if (e.key === "/" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        setImmersive(false);
        setMenu("search");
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
  }, [menu, district, immersive,travel]);
  effect(() => {
    document.querySelector(".scroll")?.scrollTo(0, 0);
  }, [panel, sel, district]);
  const [cursor, setCursor] = state(-1);
  const results = useMemo(() => {
    const hits = destinations(companies, q, metric);
    const name = foldName(q);
    if (name.length < 2) return hits;
    const matches = hosts
      .filter((p) => foldName(p.name).includes(name))
      .map((host) => ({ host, rank: foldName(host.name) === name ? 96 : 68 }));
    return [...hits, ...matches].sort((a, b) => b.rank - a.rank).slice(0, 7);
  }, [companies, q]);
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
  function navigateToResult(hit: Destination | { host: Person }) {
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
  const list = panel !== "directory" ? [] : companies
    .filter(
      (c) => match(c, term) && (filter === "World" || filter === c.sector),
    )
    .sort((a, b) => Number(b[metric]) - Number(a[metric]));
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
  const chooseList = panel === "directory" && (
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
      {list.map((c) => row(c, () => visit(c.id)))}
      {!list.length && <p>No matches. Try a company, country or product.</p>}
    </>
  );
  const stale = Date.now() - new Date(world.fetched).getTime() > 86400000;
  const modeName = metricNames[metric];
  // Reuse the exact coastlines when changing the highlighted sector.
  const miniCoasts = useMemo(() => islands.map(i => ({
    id: i.company.id,
    sector: i.company.sector,
    points: i.points.map(([x, z]) => (x + i.x) + "," + (z + i.z)).join(" "),
  })), [islands]);
  const miniIslands = useMemo(() =>
    miniCoasts.map(coast => (
      <polygon
        key={coast.id}
        fill={sector === coast.sector ? "#ffe497" : "#a4dcb0"}
        stroke="#d3efc2"
        strokeWidth=".84"
        points={coast.points}
      />
    )), [miniCoasts, sector]);
  return (
    <>
      {!failed && !expanded && <SurfboardButton riding={!!travel} withHeader={!immersive} toggle={toggleTravel}/>}
      {!travel && immersive && visits.welcome && <Welcome dismiss={visits.dismiss} search={() => {setImmersive(false);setMenu("search")}}/>}
      {!travel && immersive && (
        <button
          className="restoreMap"
          ref={restore}
          title="Show search and map controls (Esc)"
          aria-label="Show controls"
          onClick={() => {
            setMenu("");
            setImmersive(false);
          }}
        >
          <Eye />
        </button>
      )}
      <header hidden={immersive||!!travel}>
        <button
          className="home"
          aria-label="World0 home"
          onClick={() => {
            go("Technology");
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
                  navigateToResult(results[Math.max(0, current)]);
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
                            if (hit) navigateToResult(hit);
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
                        onClick={() => navigateToResult(hit)}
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
                      onClick={() => navigateToResult(hit)}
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
        {!travel && <Soundtrack />}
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
              ["discover", Telescope, "Discover"],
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
              if (!sel) clear();
              else setMenu("");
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
        data-immersive={immersive||!!travel}
        data-travel={travel?"active":undefined}
        ref={map}
        className={sel ? "visit" : ""}
      >
        <canvas
          aria-label={travel ? "Surf the islands. W moves, A and D steer. Hold and release Space to jump, S to brake or walk back, Shift to surf, paddle or run faster. Q uses the board skill, E uses a pickup, F fires, G uses a heavy attack, X uses your ultimate and V swaps the gun and trident. Drag to look around. H shows the controls. M opens the surf map. N travels between Snowline and the tropics. R sits, P paddles and C starts a sunset cruise. Escape pauses on desktop. Use the globe to exit." : "Company world. Drag or use arrow keys to pan. Pinch or wheel to zoom. Page Up and Page Down tilt the view."}
          tabIndex={0}
        />
        {travel && chartOpen && view.current && <SurfChart chart={view.current.surfChart()} close={closeChart} mark={view.current.markDestination}/>}
        {travel && <RideControls endTravel={endTravel} full={full} openChart={openChart} status={travel} lighting={lighting} setLighting={setLighting} input={(key,pressed)=>view.current?.travelInput(key,pressed)}/>}
        <svg className="flatMap" aria-hidden>
          <path fill="#8eca74" stroke="#ffe4a2" strokeWidth={3} />
        </svg>
        <div className="pins">
          {sectors.map((v) => (
            <button key={v} data-sector={v} onClick={() => go(v)}>
              {v}
            </button>
          ))}
          <div data-island-labels="" />
          {Array.from({ length: hintCount }, (_, lot) => (
            <button
              key={"plot-" + lot}
              hidden
              data-part=""
              onClick={(e) => {
                const { campus, part } = e.currentTarget.dataset;
                setImmersive(false);
                if (campus && campus !== sel) visit(campus);
                pickProduct(Number(part));
              }}
            />
          ))}
        </div>
        <div className="employeeLayer" data-team={teamId}>
          {team.map((p) => (
            <button
              className="teamTarget"
              key={p.x}
              aria-label={"Discover " + p.name}
              aria-description={p.about + " @" + p.x}
              aria-haspopup="dialog"
              onClick={() => {
                setHandle(p.x);
                employee.current?.showModal();
              }}
            >
              <span className="workerName" aria-hidden="true" hidden>
                {p.name}
              </span>
              <span className="teamPreview" aria-hidden="true">
                <small>People at {teamName}</small>
                <strong>
                  {p.name} <b>@{p.x}</b>
                </strong>
                {p.about}
              </span>
            </button>
          ))}
        </div>
        {team.length > 0 && district < 0 && (
          <dialog
            ref={employee}
            key={"staff-" + teamId}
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
                  <span>{teamName} · Team profile</span>
                  <h2 id="employee-name">{colleague.name}</h2>
                  {colleague.aliases?.length && (
                    <small>Also known as {colleague.aliases.join(", ")}</small>
                  )}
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
        <div className="leaderLayer">
          {lineup.map((entry, index) => (
            <button
              key={entry.name}
              className="founderPin"
              hidden
              aria-label={"View " + entry.name}
              onClick={() => showPerson(index)}
            >
              <span>{entry.name}</span>
              <img loading="lazy" alt="" src={figureFor(entry)} />
            </button>
          ))}
        </div>
        <button
          className="guestPin"
          hidden
          aria-label={"Guest profile: " + guest?.name}
          onClick={() => setActiveHost(guest)}
        >
          {guest && (
            <>
              <span>{guest.name}</span>
              <img loading="lazy" src={figureFor(guest)} alt="" />
            </>
          )}
        </button>
        {activeHost && (
          <HostDialog
            host={activeHost}
            next={
              activeHost === guest
                ? () => {
                    const next = (guestVisits[sel] ?? 1) + 1;
                    setGuestVisits((prev) => ({ ...prev, [sel]: next }));
                    setActiveHost(guestFor(sel, next));
                  }
                : undefined
            }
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
                loading="lazy"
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
                  Role source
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
        {panel !== "directory" && panel !== "discover" && (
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
                title={
                  lighting === "Auto"
                    ? "Automatic lighting · 20 minute cycle"
                    : "Lighting · " + lighting
                }
                aria-expanded={menu === "lighting"}
                onClick={() => toggle("lighting")}
              >
                <LightIcon />
              </button>
              {menu === "lighting" && (
                <div className="pop choices lightChoices">
                  <small>Lighting</small>
                  {(["Auto", "Day", "Sunset", "Night"] as const).map((v) => {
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
        {(!!travel || ((immersive || !sel) && panel !== "directory" && panel !== "discover")) && (
          <button
            className={
              "surface miniworld " + (sector === "World" ? "overview" : "")
            }
            onClick={() => travel ? openChart() : go(sector === "World" ? "Technology" : "World")}
            aria-label={travel ? "Open surf map" : undefined}
            title={travel ? "Surf map (M)" : "Change world view"}
          >
            <svg viewBox={travel ? "-26 -20 52 32" : miniBounds} preserveAspectRatio="xMidYMid meet">
              {travel ? (
                <g data-channel="" stroke="#d3efc2" strokeWidth=".84">
                  <path fill="#a4dcb0"/>
                  <path fill="#ffe497"/>
                  <path fill="#eaf9ff" stroke="#9fcee7"/>
                  {kickers.filter(a=>a.style==="wreck").map(a=><path key={"run-"+a.id}
                    d={`M${a.x-a.dx*a.run} ${a.z-a.dz*a.run}L${a.x} ${a.z}`}
                    stroke="#ffda63" strokeWidth=".57" strokeDasharray="1.4 1.4"/>)}
                  {kickers.map(a=><path key={a.id} transform={`translate(${a.x} ${a.z}) rotate(${Math.atan2(a.dx,-a.dz)*180/Math.PI})`}
                    d="M-1.45 1.25 0-1.55 1.45 1.25 0 .65Z" fill="#ffda63" stroke="#284456" strokeWidth=".42" strokeLinejoin="round"/>)}
                  {stuntSites.map(p=><g key={p.id} data-stunt={p.kind} transform={`translate(${p.x} ${p.z})`} stroke="#132a42" strokeWidth=".42" strokeLinejoin="round">
                    <title>{p.name}</title>
                    <path d="M0 -7V-2" fill="none" stroke="#ffade9" strokeWidth=".5" strokeDasharray="1 .65"/>
                    <path d="M-1.95 -1.8 0 -.68 1.95 -1.8 0 1.78Z" fill="#ff8de2"/>
                  </g>)}
                  <path data-kraken-arms="" d="M0 1V14 M-1 0L-11 6 M1 0L11 6" fill="none" stroke="#ffb257" strokeLinecap="round" strokeWidth=".85"/>
                  <g data-beacons="" stroke="#092334" strokeWidth=".6">
                    {[0,1,2].map(id=><circle key={id} r="1.75" opacity="0"/>)}
                  </g>
                </g>
              ) : miniIslands}
              {!travel && <rect
                data-viewport=""
                stroke="white"
                strokeWidth="3"
                fill="white"
                fillOpacity=".14"
                rx="3"
              />}
              {travel && <g data-island-names=""/>}
              {travel && (
                <g data-north="" pointerEvents="none" fill="#103447" stroke="white" strokeLinejoin="round">
                  <path d="M0 -2.6 1.85 1.4 0 .55 -1.85 1.4Z" strokeWidth=".5"/>
                  <text y="1" textAnchor="middle" fontSize="3" fontWeight="800" strokeWidth=".7" paintOrder="stroke">N</text>
                </g>
              )}
              {travel && (
                <g data-kraken-bearing="" visibility="hidden" aria-label="Red Kraken">
                  <title>Red Kraken</title>
                  <circle r="3.55" fill="#441322" stroke="#fff2ce" strokeWidth=".45"/>
                  <path fill="#ff5148" d="M-2.65 0a2.65 2.5 0 1 1 5.3 0Q2.65 1 1.5 1.32V2.4h-3V1.32Q-2.65 1-2.65 0"/>
                  <path fill="#290d19" d="M-2-.65l1.65.43Q-1 1.55-2-.65M2-.65L.35-.22Q1 1.55 2-.65M0 .35l.45.85h-.9Z"/>
                  <path stroke="#441322" strokeWidth=".36" d="M-.5 1.67v1M.5 1.67v1"/>
                </g>
              )}
              {travel && <g data-waypoint="" visibility="hidden"><path d="M0 -3 2.6 0 0 3 -2.6 0Z" fill="#b443ff" stroke="white" strokeWidth=".65"/></g>}
              {travel && <path d="M0 -3.5 -2.3 2.6 0 1.6 2.3 2.6Z" fill="#ff9148" stroke="white" strokeWidth=".65"/>}
            </svg>
            <span>
              <Scan />
              {travel ? <b data-destination="">Surf map</b> : sector === "World" ? "Technology" : "World view"}
            </span>
          </button>
        )}
        {company?.id === "SPCX" && district === 2 && !failed && (
          <MissionPanel
            view={view}
            flight={flight}
            report={setFlight}
            show3D={() => setFlat(false)}
          />
        )}
        {company && !(company.id === "SPCX" && district === 2 && !failed) && (
          <aside className={"surface profile"+(district<0?" companyCard":"")} key={sel}>
            <div className="title">
              <span className="eyebrow">
                {company.sector} / {company.private ? "Private" : company.id}
              </span>
              {district < 0 && (
                <button className="openCompany" aria-haspopup="dialog" onClick={showProfile}>
                  Full profile
                </button>
              )}
              {district>=0 && <Share name={company.name}/>}
              <button
                aria-label="Close company"
                className="icon"
                onClick={clear}
              >
                <X />
              </button>
            </div>
            <div className="scroll" key={district}>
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
                      Website
                    </a>
                  </small>
                </div>
              </div>
              {district < 0 ? (
                <CompanyBrief
                  company={company}
                  world={world}
                  expanded={expanded}
                  saved={visits.saved.includes(company.id)}
                  toggleSave={() => visits.toggle(company.id)}
                  close={closeProfile}
                />
              ) : (
                <p>{company.about}</p>
              )}
              {isSpace(company.id) &&
                !(company.id === "SPCX" && district === 2) &&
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
                        : "Visit launch pad")}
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
                        {company.aliases?.includes(areasFor(company)[district])
                          ? "Group & brands"
                          : district >= 4 || solarDistrict(company.id, district)
                            ? category(company, areasFor(company)[district])
                            : "On the island"}{" "}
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
                  ref={catalogButton}
                  aria-expanded={browse}
                  onClick={() => setBrowse(!browse)}
                >
                  <Layers />
                  Explore the island
                  <ChevronDown />
                </button>
                {browse && (
                  <div className="inventory">
                    {district < 0 && (lineup.length > 0 || team.length > 0 || guest) && (
                      <>
                        <strong>People</strong>
                        <div>
                          {lineup.map((p,i)=><button key={p.name} onClick={()=>showPerson(i)}>{p.name} · {p.role}</button>)}
                          {team.map(p=><button key={p.x} onClick={()=>{
                            setHandle(p.x);
                            employee.current?.showModal();
                          }}>{p.name} · Team</button>)}
                          {guest&&<button onClick={()=>setActiveHost(guest)}>{guest.name} · Guest</button>}
                        </div>
                      </>
                    )}
                    <strong>Places · {locations.length}</strong>
                    <input
                      aria-label="Filter products"
                      placeholder="Filter products and activities"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                    />
                    <div>
                      {locations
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
                      {!locations.some((p) =>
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
                        Company reference
                      </a>
                    )}
                  </div>
                )}
              </div>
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
                      Facility source
                    </a>
                  )}
                  {solarDistrict(company.id, district) && (
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={solarSites[company.id].url}
                    >
                      Project source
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
                        Wind project source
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
                      Product details
                    </a>
                  )}
                  {district === 3 && siteFor(company).url && (
                    <a
                      href={siteFor(company).url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read about this site
                    </a>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}
        {panel === "discover" && (
          <aside className="surface side">
            {header(<Telescope/>,"Discover",clear)}
            <Discover companies={companies} visits={visits} visit={visit}/>
          </aside>
        )}
        {panel === "directory" && (
          <aside className="surface side">
            {header(<LayoutGrid />, "Companies", clear)}
            <div className="scroll">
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
                <PortraitDirectory companies={companies} travel={navigateToResult} />
              ) : (
                chooseList
              )}
            </div>
          </aside>
        )}
        {panel === "help" && (
          <div
            className="shade"
            onClick={(e) => e.target === e.currentTarget && clear()}
          >
            <section className="surface modal" role="dialog" aria-modal>
              {header(<CircleHelp />, "Map guide", clear)}
              <div className="scroll guide">
                <h3>
                  {companies.length} companies · {sectors.length} archipelagos
                </h3>
                <p>
                  Island area combines valuation (60%), workforce (25%) and
                  revenue (15%). We divide each figure by a reference amount ($1
                  trillion, 180,000 employees or $300 billion) and raise the
                  result to the power of 0.8. The valuation score fills in
                  missing employee or revenue data.
                </p>
                <p>
                  Operations need different amounts of space, from 1× for
                  offices to 2.5× for launch sites. A wider range of products,
                  divisions and facilities adds land, with each additional entry
                  making a smaller difference. Select a company to explore its
                  workplaces, people and products.
                </p>
                <h3>Background music</h3>
                <p>
                  <a
                    href="https://opengameart.org/content/exploration-theme"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Exploration Theme
                  </a>{" "}
                  by Cleyton Kauffman · CC0. Use the music button to play or pause. We remember your choice on this device.
                </p>
                <h3>Products and lighting</h3>
                <p>
                  Open Full profile for company history and financial data.
                  Explore the island lists places and available people. Select
                  a building or search for a product by name.
                  Exhibits are stylized category models. Catalogs are curated
                  and can include past products and announced projects.
                </p>
                <p>
                  Lighting starts in daylight and cycles through sunset, night
                  and dawn every 20 minutes. Use the clock to hold Day, Sunset
                  or Night, or choose Auto to restart the cycle. The orbiting
                  satellite appears at high altitude in tilted map views.
                </p>
                <h3>Who qualifies?</h3>
                <p>
                  We screen listed companies for $100B in market value, $50B in
                  trailing sales or 200,000 workers. The selection includes
                  additional regional and industry leaders. We review duplicates
                  and financial anomalies before adding companies. It is not an
                  exhaustive ranking.
                </p>
                <p>
                  Startups have a documented private valuation of at least $10B.
                  Each private estimate is dated and reviewed separately.
                  Private estimates and market prices are not interchangeable.
                </p>
                <p>
                  Drag or swipe with two fingers to pan. Pinch or use the mouse wheel to zoom. Shift-drag or right-drag to rotate and tilt.
                  Select a company to explore its districts. Open Companies for
                  a searchable list, or press / to find a product.
                </p>
                <h3>Data and timing</h3>
                <p>
                  Last downloaded {time(world.fetched)}. GitHub Pages checks
                  every six hours. The local server checks hourly. Prices can lag by
                  minutes or hours. Figures stay cached when a source is
                  unavailable.
                </p>
                <p>
                  Island geometry uses the {new Date(atlasGeometryDate).toLocaleDateString("en-GB")}
                  {" "}atlas snapshot so surf routes stay navigable. Financial figures and
                  rankings update independently.
                </p>
                <p>
                  TTM means trailing 12 months. Sales and pretax earnings,
                  workforce counts and market values have different reporting
                  dates. Company reporting scopes vary, particularly in finance.
                  Annual charts use US dollars. Revenue breakdowns use the reporting currency shown and may cover a different fiscal period.
                </p>
                <h3>How we verify revenue</h3>
                <p>
                  We match business or regional sales to consolidated annual revenue in company filings, allowing for rounding. Each view is a separate split of the same total. If we cannot verify a split, we leave it out.
                </p>
                <a
                  href="https://abhijitdalal26.github.io/earth-economy/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Explore company data on Earth Economy
                </a>
                {Object.entries(world.sources).map(([k, url]) => (
                  <a key={k} href={url} target="_blank" rel="noreferrer">
                    CompaniesMarketCap · {k}
                  </a>
                ))}
                <p className="note">
                  Company marks from CompaniesLogo via CompaniesMarketCap and
                  company favicons belong to their respective owners. Districts
                  are illustrative, not a legal ownership registry.
                </p>
                {failed && (
                  <p>WebGL is unavailable here. You’re using the flat map.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </>
  );
}
// Keep the public address slashless after the static host's directory redirect.
const entryUrl = new URL(location.href);
if (surfRoute(entryUrl) !== null) {
  document.querySelector("base[data-surf]")?.remove();
  history.replaceState(history.state, "", travelUrl(entryUrl, true));
}

const container = createRoot(document.getElementById("root")!);
let previous = "";
async function load() {
  try {
    const data: World = await fetch("./world.json", { cache: previous ? "no-cache" : "default" }).then(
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
let lastCheck = Date.now();
function refreshVisible() {
  if (document.hidden || Date.now() - lastCheck < 60000) return;
  lastCheck = Date.now();
  void load();
}
setInterval(refreshVisible, 60000);
document.addEventListener("visibilitychange", refreshVisible);

const recordIsland = import.meta.env.PROD &&
  location.origin === "https://abhijitdalal26.github.io" &&
  ["/world0/", "/world0/index.html"].includes(location.pathname)
  ? startTraffic() : undefined;
