// Radians for one complete right-left pull cycle, shared by rig and board.
export function paddlePhase(time: number) {
  return (time * 2 * Math.PI) / 1.64;
}
