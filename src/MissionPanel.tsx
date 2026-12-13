import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Rocket,
  SkipForward,
  SlidersHorizontal,
} from "lucide-react";
import type { createView } from "./scene";
import { showTime, preferredPeriod, periods, clockTime } from "./mission";
import "./mission.css";

export function MissionPanel({
  view,
  flight,
  report,
  show3D,
}: {
  view: { current: ReturnType<typeof createView> | null };
  flight: string;
  report: (label: string) => void;
  show3D: () => void;
}) {
  const [period, setPeriod] = useState<number>(preferredPeriod);
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(false);
  const clock = (s: number) =>
    Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const phase = showTime(time, period);
  function start() {
    show3D();
    setPaused(false);
    setTime(0);
    view.current?.launch(report, period, setTime);
  }
  useEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) start();
  }, []);
  const [expanded, setExpanded] = useState(false);
  const seek = (v: number) => {
    view.current?.seekMission(v);
    setTime(v);
  };
  const next =
    [8, 15, 22, 28, 33, 36, 44, 49, 53, 57].find((f) => f > phase + 0.025) ?? 0;
  return (
    <section className="mission" aria-label="Starship flight simulation">
      {expanded && (
        <div className="missionSettings">
          <label>
            Repeat every
            <select
              aria-label="Flight interval"
              value={period}
              onChange={(e) => {
                const seconds = Number(e.target.value);
                view.current?.changeInterval(seconds);
                setTime(clockTime(phase, seconds));
                setPeriod(seconds);
                try {
                  localStorage.setItem(
                    "world0.flightInterval",
                    String(seconds),
                  );
                } catch {}
              }}
            >
              {periods.map((v) => (
                <option key={v} value={v}>
                  {v / 60} minutes
                </option>
              ))}
            </select>
          </label>
          <small>Illustrative flight · Time and distance compressed</small>
        </div>
      )}
      <div className="missionRow">
        <button
          className="playFlight"
          title={!flight ? "Start launch" : paused ? "Resume" : "Pause"}
          aria-label={!flight ? "Start launch" : paused ? "Resume" : "Pause"}
          onClick={() => {
            if (!flight) start();
            else {
              view.current?.pauseMission(!paused);
              setPaused(!paused);
            }
          }}
        >
          {!flight ? <Rocket /> : paused ? <Play /> : <Pause />}
        </button>
        <div className="missionPhase">
          <small>STARBASE · SIMULATION</small>
          <strong role="status">{flight || "Start launch"}</strong>
        </div>
        {flight && (
          <>
            <span className="missionTime">
              {time < 8
                ? "T−" + clock(Math.ceil(8 - time))
                : "T+" + clock(time - 8)}
            </span>
            <button
              title="Restart sequence"
              aria-label="Restart sequence"
              onClick={() => seek(0)}
            >
              <RotateCcw />
            </button>
            <button
              title="Next phase"
              aria-label="Next phase"
              onClick={() => seek(clockTime(next, period) + 0.01)}
            >
              <SkipForward />
            </button>
          </>
        )}
        <button
          title="Playback settings"
          aria-label="Playback settings"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal />
        </button>
      </div>
      {flight && (
        <input
          type="range"
          aria-label="Mission timeline"
          aria-valuetext={flight + " " + clock(time)}
          min="0"
          max={period - 0.01}
          step=".01"
          value={time}
          style={{
            backgroundImage:
              "linear-gradient(to right,#75ead7 " +
              (time * 100) / period +
              "%,#446379 " +
              (time * 100) / period +
              "%)",
          }}
          onChange={(e) => seek(Number(e.target.value))}
        />
      )}
    </section>
  );
}
