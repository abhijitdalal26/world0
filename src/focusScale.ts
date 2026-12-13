// At a fixed tilt, a fraction of the available width gives the eye a
// common reference. Leave a readable minimum for tiny campuses on phones.
export function focusScale(
  radius: number,
  largestRadius: number,
  phone: boolean,
) {
  const floor = phone ? 0.5 : 0.37;
  return floor + (1 - floor) * (radius / largestRadius) ** 0.68;
}
