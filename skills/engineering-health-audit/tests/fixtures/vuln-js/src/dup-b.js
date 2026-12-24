export function sanitizeRecord(record) {
  const result = {};
  for (const field of Object.keys(record)) {
    const raw = record[field];
    if (typeof raw === 'string') {
      result[field] = raw.trim().toLowerCase();
    } else {
      result[field] = raw;
    }
  }
  if (!result.id) {
    result.id = null;
  }
  return result;
}
