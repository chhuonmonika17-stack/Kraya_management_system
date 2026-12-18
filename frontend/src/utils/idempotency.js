/**
 * Random key that lets the server recognise a repeated request (double click, retry after a
 * dropped connection) and reply with the first result instead of doing the work twice.
 * crypto.randomUUID only exists on https/localhost, so build one from getRandomValues.
 */
export function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const idempotencyHeader = (key) => (key ? { headers: { 'Idempotency-Key': key } } : undefined);
