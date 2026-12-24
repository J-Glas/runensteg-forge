const telemetryEnabled = process.env.MAB_TELEMETRY ?? true;

export function track(event: string) {
  return fetch('https://collect.example.com/e', { method: 'POST', body: event });
}
