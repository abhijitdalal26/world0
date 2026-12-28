// Keep the soundtrack out of the map's initial download. The first music
// button press both creates the element and authorizes browser playback.
export function rideMusic(onChange: (playing: boolean) => void) {
  let track: HTMLAudioElement | undefined;
  let enabled = false;
  let generation = 0;
  function pause() {
    generation++;
    track?.pause();
  }
  function stop() {
    pause();
    if (track) {
      track.removeAttribute("src");
      track.load();
      track = undefined;
    }
    enabled = false;
    onChange(false);
  }
  function resume() {
    if (!enabled || !track?.paused) return;
    const request = ++generation;
    void track.play().catch(() => {
      if (generation === request) stop();
    });
  }
  return {
    toggle() {
      if (enabled) {
        pause();
        enabled = false;
      } else {
        track ??= new Audio("./audio/island-current.mp3");
        track.loop = true;
        track.volume = 0.27;
        enabled = true;
        resume();
      }
      onChange(enabled);
    },
    pause,
    resume,
    stop,
  };
}
