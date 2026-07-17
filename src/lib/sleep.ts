/** Minutes between two HH:MM times, treating got-up as the next morning. */
export function inBedMinutes(lightsOff: string, gotUp: string): number | null {
  if (!lightsOff || !gotUp) return null;
  const [oh, om] = lightsOff.split(":").map(Number);
  const [gh, gm] = gotUp.split(":").map(Number);
  let mins = gh * 60 + gm - (oh * 60 + om);
  if (mins <= 0) mins += 24 * 60; // crossed midnight
  return mins;
}

export function formatDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  if (h === 0) return `${Math.round(mins % 60)}m`;
  return `${h}h ${String(Math.round(mins % 60)).padStart(2, "0")}m`;
}
