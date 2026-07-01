/** Inline line icons (feather-style, MIT). Inherit color via `currentColor`. */

function icon(body: string): SVGElement {
  const tpl = document.createElement("template");
  tpl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`.trim();
  return tpl.content.firstElementChild as SVGElement;
}

export const gearIcon = (): SVGElement =>
  icon(
    `<circle cx="12" cy="12" r="3"/>` +
      `<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>`,
  );

export const chartIcon = (): SVGElement =>
  icon(`<line x1="6" y1="20" x2="6" y2="13"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="18" y1="20" x2="18" y2="9"/>`);

export const backIcon = (): SVGElement =>
  icon(`<polyline points="15 18 9 12 15 6"/>`);

export const boltIcon = (): SVGElement =>
  icon(`<path d="M13 2 3 14h7l-1 8 11-13h-7l0-7z"/>`);

export const moonIcon = (): SVGElement =>
  icon(`<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>`);

export const heartIcon = (): SVGElement =>
  icon(
    `<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>`,
  );

export const bedIcon = (): SVGElement =>
  icon(
    `<path d="M2 4v16"/>` +
      `<path d="M2 10h18a2 2 0 0 1 2 2v8"/>` +
      `<path d="M2 18h20"/>` +
      `<path d="M6 10V8h6v2"/>`,
  );

/**
 * A smiley whose mouth curves with the mood score (0 = frown, 5 = flat,
 * 10 = grin). Gives an at-a-glance read of the day's mood.
 */
export const moodFaceIcon = (score: number): SVGElement => {
  const s = Math.max(0, Math.min(10, score));
  const curve = ((s - 5) / 5) * 4; // -4 (frown) … +4 (smile), in SVG y-down
  const mouthY = (15 + curve).toFixed(1);
  return icon(
    `<circle cx="12" cy="12" r="9"/>` +
      `<circle cx="9" cy="10" r="1.1" fill="currentColor" stroke="none"/>` +
      `<circle cx="15" cy="10" r="1.1" fill="currentColor" stroke="none"/>` +
      `<path d="M8 15 Q12 ${mouthY} 16 15"/>`,
  );
};
