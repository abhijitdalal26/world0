import { mapLink } from "./market";
import { Reference } from "./Financials";
import type { Company } from "./layout";

// Isometric office blocks are decorative, not reconstructions of actual campuses.
function Tower({ x, y, floors }: { x: number; y: number; floors: number }) {
  const h = floors * 6 + 5;
  return (
    <g transform={`translate(${x} ${y - h})`}>
      <path fill="#c4e7e8" d={`M-18 0L0 9v${h}l-18-9Z`} />
      <path fill="#5c94ad" d={`M18 0L0 9v${h}l18-9Z`} />
      {Array.from({ length: floors }, (_, i) => (
        <g key={i} transform={`translate(0 ${i * 6 + 3})`}>
          <path d="M-16 0l14 7v4l-14-7Z" fill="#4298ac" />
          <path d="M16 0L2 7v4l14-7Z" fill="#235574" />
        </g>
      ))}
      <path fill="#fff" d="M0-9L18 0 0 9-18 0Z" />
      <path fill="#afd0d9" d="M0-6L12 0 0 6-12 0Z" />
      <path fill="#e6f6fa" d="M0-6L12 0 9 1.5-3-4.5Z" />
    </g>
  );
}

export function Headquarters({ c, address }: { c: Company; address?: string }) {
  const place = address ?? c.country;
  const query = c.name + " headquarters, " + place;
  const earth =
    "https://earth.google.com/web/search/" + encodeURIComponent(query);
  const seed = Array.from(c.id).reduce((n, l) => n + l.charCodeAt(0), 0);
  return (
    <section data-jump="HQ">
      <h3>Headquarters</h3>
      <div className="hqLocation">
        <a
          href={earth}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={"Find " + query + " on Google Earth"}
        >
          <svg viewBox="0 0 144 132" aria-hidden="true">
            <ellipse cx="72" cy="98" rx="65" ry="29" fill="#bfebef" />
            <path fill="#469aa0" d="M6 87v7l66 33 66-33v-7Z" />
            <path fill="#8ad4a8" d="M6 87l66-33 66 33-66 33Z" />
            <path
              stroke="#f8eed3"
              strokeWidth="6"
              d="M26 96l64-32M50 65l65 32"
            />
            <Tower x={66} y={77} floors={5 + (seed % 3)} />
            <Tower x={95} y={90} floors={3 + (seed % 2)} />
            <Tower x={57} y={98} floors={3} />
            {[
              [28, 85],
              [38, 93],
              [83, 105],
              [115, 86],
            ].map(([x, y]) => (
              <g key={x} transform={`translate(${x} ${y})`}>
                <path d="M0 0v-8" stroke="#456958" strokeWidth="3" />
                <ellipse cy="-10" rx="5" ry="8" fill="#17866c" />
                <ellipse cx="-1.5" cy="-12" rx="3" ry="5" fill="#51b77d" />
              </g>
            ))}
            <path
              fill="#ef624b"
              stroke="white"
              strokeWidth="2"
              d="M99 49C95 43 84 35 84 24a15 15 0 1 1 30 0c0 11-11 19-15 25Z"
            />
            <circle cx="99" cy="24" r="6" fill="white" />
          </svg>
        </a>
        <div>
          {address && <p>{address}</p>}
          <Reference url={earth}>
            {address ? "View in Google Earth" : "Search Google Earth"}
          </Reference>
          <Reference url={mapLink(c.name, place)}>
            {address ? "Google Maps" : "Search Google Maps"}
          </Reference>
        </div>
      </div>
    </section>
  );
}
