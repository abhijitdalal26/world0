import { useEffect, useState, useCallback } from "react";
import { Bookmark, Check, Share2, Shuffle, Search } from "lucide-react";
import type { Company } from "./layout";
import { loadNews } from "./CompanyNews";

function read(key: string) {
  try {
    return localStorage.getItem("world0." + key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem("world0." + key, value);
  } catch {
    /* Sessions can be storage-free. */
  }
}
function ids(key: string): string[] {
  try {
    const data = JSON.parse(read(key) ?? "[]");
    return Array.isArray(data) ? data.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}
export function useIslands(selected: string) {
  const [saved, setSaved] = useState(() => ids("saved"));
  const [recent, setRecent] = useState(() => ids("recent"));
  const [welcome, setWelcome] = useState(() => !selected && !read("visited"));
  useEffect(() => {
    if (selected) {
      setRecent((prev) =>
        [selected, ...prev.filter((id) => id !== selected)].slice(0, 10),
      );
      dismiss();
    }
  }, [selected]);
  useEffect(() => write("recent", JSON.stringify(recent)), [recent]);
  useEffect(() => write("saved", JSON.stringify(saved)), [saved]);
  const dismiss = useCallback(() => {
    write("visited", "1");
    setWelcome(false);
  }, []);
  function toggle(id: string) {
    setSaved((prev) =>
      prev.includes(id) ? prev.filter((k) => k !== id) : [id, ...prev],
    );
  }
  return { saved, recent, toggle, welcome, dismiss };
}
export function Welcome({
  search,
  dismiss,
}: {
  search: () => void;
  dismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(dismiss, 9000);
    window.addEventListener("pointerdown", dismissOutside);
    function dismissOutside(e: PointerEvent) {
      if (!(e.target as Element).closest(".welcome")) dismiss();
    }
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", dismissOutside);
    };
  }, [dismiss]);
  return (
    <button
      className="welcome"
      onClick={() => {
        dismiss();
        search();
      }}
    >
      <Search size={18} />
      Search or select an island
    </button>
  );
}
export function Share({ name }: { name: string }) {
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (status) {
      const t = setTimeout(() => setStatus(""), 2500);
      return () => clearTimeout(t);
    }
  }, [status]);
  async function share() {
    const url = location.href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: name + " · World0", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus("Link copied");
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        window.prompt("Copy this link", url);
    }
  }
  return (
    <button
      className="shareLink"
      onClick={share}
      aria-label="Share link"
      title="Share link"
    >
      {status ? <Check /> : <Share2 />}
      <span role="status">{status}</span>
    </button>
  );
}
export function Save({
  saved,
  toggle,
}: {
  saved: boolean;
  toggle: () => void;
}) {
  const label = saved ? "Remove from saved islands" : "Save island";
  return (
    <button
      title={label}
      aria-label={label}
      aria-pressed={saved}
      onClick={toggle}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function Discover({
  companies,
  visits,
  visit,
}: {
  companies: Company[];
  visits: ReturnType<typeof useIslands>;
  visit: (id: string) => void;
}) {
  const [tab, setTab] = useState(visits.saved.length ? "Saved" : "Trending");
  const [news, setNews] = useState<Awaited<ReturnType<typeof loadNews>>>();
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    loadNews().then((data) => {
      if (active) {
        setNews(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const fresh =
    news && Math.abs(Date.now() - Date.parse(news.asOf)) < 36 * 3600000
      ? news
      : undefined;
  const trending = (fresh ? Object.entries(fresh.companies) : [])
    .filter(([, v]) => v.trending)
    .sort((a, b) => b[1].publishers - a[1].publishers)
    .map(([id]) => id);
  const list =
    tab === "Saved"
      ? visits.saved
      : tab === "Recent"
        ? visits.recent
        : trending;
  const items = list
    .map((id) => companies.find((c) => c.id === id))
    .filter((c): c is Company => !!c);
  function surprise() {
    const pool = companies.filter((c) => !visits.recent.includes(c.id));
    const choices = pool.length ? pool : companies;
    visit(choices[Math.floor(Math.random() * choices.length)].id);
  }
  return (
    <div className="scroll discovery">
      <button className="surprise" onClick={surprise}>
        <Shuffle size={17} />
        Surprise me
      </button>
      <div className="transit directorySwitch">
        {["Trending", "Saved", "Recent"].map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <p>
        {tab === "Saved"
          ? "Use the bookmark in a full profile to save islands on this device."
          : tab === "Recent"
            ? "Your last 10 islands on this device."
            : loading
              ? "Checking coverage…"
              : items.length
                ? "More news coverage than usual, ranked by publisher count."
                : "No recent spikes in news coverage."}
      </p>
      {items.map((c) => (
        <div key={c.id} className="discoverRow">
          <button className="row" onClick={() => visit(c.id)}>
            <img src={"./marks/" + c.id + ".png"} alt="" />
            <div>
              <strong>{c.name}</strong>
              <small>
                {tab === "Trending"
                  ? fresh?.companies[c.id].publishers + " publishers · 24h"
                  : c.sector + " · " + c.country}
              </small>
            </div>
          </button>
          <Save
            saved={visits.saved.includes(c.id)}
            toggle={() => visits.toggle(c.id)}
          />
        </div>
      ))}
    </div>
  );
}
