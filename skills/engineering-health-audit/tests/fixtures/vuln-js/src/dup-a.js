export function normalizeUserPayload(payload) {
  const out = {};
  for (const key of Object.keys(payload)) {
    const value = payload[key];
    if (typeof value === 'string') {
      out[key] = value.trim().toLowerCase();
    } else {
      out[key] = value;
    }
  }
  if (!out.id) {
    out.id = null;
  }
  return out;
}
