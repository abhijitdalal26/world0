import { useEffect, useState } from "react";
import "./analytics.css";

const id = "G-S7XZYCXV2G";
const site = "https://abhijitdalal26.github.io/world0/";
const preference = "world0.analytics.v1";
const production =
  import.meta.env.PROD && new URL(".", location.href).href === site;
type Choice = "allow" | "decline";

function readChoice(): Choice | null {
  try {
    const saved = localStorage.getItem(preference);
    if (saved === "allow" || saved === "decline") return saved;
  } catch {
    /* Storage can be disabled. */
  }
  return null;
}

const browser = window as Window & {
  dataLayer?: unknown[];
  "ga-disable-G-S7XZYCXV2G"?: boolean;
};
function tag(..._args: unknown[]) {
  // Google's queue expects the arguments object.
  (browser.dataLayer ??= []).push(arguments);
}

let started = false;
function configure(enabled: boolean) {
  browser["ga-disable-G-S7XZYCXV2G"] = !enabled;
  if (!enabled || started) return;
  started = true;
  tag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  tag("set", {
    send_page_view: false,
    page_location: site,
    page_referrer: document.referrer ? new URL(document.referrer).origin : "",
    cookie_domain: "none",
    cookie_path: "/world0/",
    cookie_prefix: "world0",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  tag("js", new Date());
  tag("config", id, { send_page_view: false });
  tag("event", "page_view", { page_location: site });
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.append(script);
}

export function Analytics({
  company,
  guide,
}: {
  company: string;
  guide: boolean;
}) {
  const [choice, setChoice] = useState(readChoice);
  useEffect(() => {
    if (!production) return;
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === preference) setChoice(readChoice());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!production) return;
    configure(choice === "allow");
    if (choice === "allow" && company) {
      tag("event", "view_item", {
        items: [{ item_id: company }],
        page_location: site,
      });
    }
  }, [choice, company]);

  if (!production || (choice && !guide)) return null;
  function choose(next: Choice) {
    try {
      localStorage.setItem(preference, next);
    } catch {
      /* Use in-memory choice. */
    }
    if (next === "decline") {
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.split("=")[0].trim();
        if (name.startsWith("world0_ga")) {
          document.cookie = name + "=; Max-Age=0; Path=/world0/; Secure";
        }
      }
    }
    setChoice(next);
  }
  return (
    <section className="analyticsChoice" aria-label="Analytics preferences">
      <div>
        Allow Google Analytics cookies to measure visits and island views?{" "}
        <a
          href="https://policies.google.com/technologies/partner-sites"
          target="_blank"
          rel="noreferrer"
        >
          Privacy
        </a>
        <small>Change this anytime in Map guide.</small>
      </div>
      <div>
        <button
          aria-pressed={choice === "decline"}
          onClick={() => choose("decline")}
        >
          Decline
        </button>
        <button
          aria-pressed={choice === "allow"}
          onClick={() => choose("allow")}
        >
          Allow
        </button>
      </div>
    </section>
  );
}
