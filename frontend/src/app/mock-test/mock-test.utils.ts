/** Display helpers shared by the exam and results screens. */

export function optionLabel(idx: number): string {
  return ['A', 'B', 'C', 'D'][idx] || String(idx + 1);
}

export function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => (n < 10 ? '0' + n : String(n));
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
