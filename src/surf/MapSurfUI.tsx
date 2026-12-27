import "./mapRide.css";
export function SurfboardButton({
  riding,
  withHeader,
  toggle,
}: {
  riding: boolean;
  withHeader: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className={"atlasBoard" + (withHeader && !riding ? " withHeader" : "")}
      aria-label={riding ? "End ride" : "Surfboard"}
      title={riding ? "Return to map controls (Esc)" : "Surfboard"}
      aria-pressed={riding}
      onClick={toggle}
    >
      <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        <g transform="rotate(37 18 18)">
          <path
            d="M18 2C10 9 10 23 14.5 32L18 30.7 21.5 32C26 23 26 9 18 2Z"
            fill="#ffde9b"
            stroke="#184854"
            strokeWidth="1.7"
          />
          <path d="m12.7 16.5 10.1-5.3 1 3.3-11.7 6.1Z" fill="#198e87" />
          <path d="m12.4 22.2 11.6-6-.1 2.5-10.9 5.7Z" fill="#ee784c" />
          <path d="m15.4 26.5 5.1-2.6-.6 4.3-3.5 1Z" fill="#214750" />
        </g>
      </svg>
    </button>
  );
}
export function RideControls({
  status,
  input,
}: {
  status: string;
  input: (key: string, pressed: boolean) => void;
}) {
  return (
    <div className="travelHud">
      <strong role="status">{status}</strong>
      <small>
        W move · A / D steer · {status === "Surfing" ? "Space jump" : "S back"}
      </small>

      <div className="travelTouch">
        {[
          ["KeyA", "Left"],
          ["KeyW", "Forward"],
          ["KeyD", "Right"],
          status === "Surfing" ? ["Space", "Jump"] : ["KeyS", "Back"],
        ].map(([code, label]) => (
          <button
            key={code}
            aria-label={label}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              input(code, true);
            }}
            onLostPointerCapture={() => input(code, false)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
