import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, Music2 } from "lucide-react";

const key = "world0.music";
function preference() {
  try {
    return localStorage.getItem(key) !== "off";
  } catch {
    return true;
  }
}
export function Soundtrack() {
  const audio = useRef<HTMLAudioElement>(null);
  const [enabled, setEnabled] = useState(preference);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const active = useRef(enabled);
  function start() {
    const track = audio.current;
    if (!track || !active.current || document.hidden || !track.paused) return;
    track.volume = 0.22;
    track.play().catch((e) => {
      if (e.name !== "AbortError" && e.name !== "NotAllowedError")
        setError(true);
    });
  }
  useEffect(() => {
    const track = audio.current!;
    function unlock(e: Event) {
      if (e.target instanceof Element && e.target.closest(".soundtrack"))
        return;
      start();
    }
    function focus() {
      if (document.hidden) track.pause();
      else if (track.currentTime > 0) start();
    }
    window.addEventListener("click", unlock, true);
    window.addEventListener("keydown", unlock);
    document.addEventListener("visibilitychange", focus);
    return () => {
      window.removeEventListener("click", unlock, true);
      window.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", focus);
      track.pause();
    };
  }, []);
  function toggle() {
    const track = audio.current!;
    const next = error || !active.current;
    active.current = next;
    setEnabled(next);
    try {
      localStorage.setItem(key, next ? "on" : "off");
    } catch {}
    if (!next) {
      track.pause();
      return;
    }
    if (error) {
      setError(false);
      track.load();
    }
    start();
  }
  const label = error ? "Retry music" : enabled ? "Mute music" : "Play music";
  return (
    <div className="soundtrack">
      <audio
        ref={audio}
        src="./exploration.mp3"
        loop
        preload="none"
        onPlaying={() => {
          setPlaying(true);
          setError(false);
        }}
        onPause={() => setPlaying(false)}
        onError={() => setError(true)}
      />
      <button
        className="icon music"
        onClick={toggle}
        aria-label={label}
        title={label + " · Exploration Theme by Cleyton Kauffman"}
        data-playing={playing}
      >
        {error || !enabled ? <VolumeX /> : playing ? <Volume2 /> : <Music2 />}
      </button>
    </div>
  );
}
