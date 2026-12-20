// Talks to the server about the feed of the day.

export const memory = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} },
};
/** A random id, not tied to a person. It only stops the same browser from playing twice. */
const player = memory.get('player') ?? [...crypto.getRandomValues(new Uint8Array(16))]
  .map(b => b.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
memory.set('player', player);

async function ask(path, data) {
  let answer, body;
  try {
    answer = await fetch(path, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ player, ...data }),
    });
    body = await answer.json();
  } catch {
    throw new Error('Cannot reach the server');
  }
  if (!answer.ok) throw new Error(body.error);
  return body;
}
export const look = () => ask('/api/look');
export const startRun = name => ask('/api/start', { name });
export const sealRun = logs => ask('/api/seal', { logs });
export const claimPrize = address => ask('/api/claim', { address });

export function untilEnd(left) {
  const minutes = Math.max(1, Math.ceil(left / 60_000)), hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
