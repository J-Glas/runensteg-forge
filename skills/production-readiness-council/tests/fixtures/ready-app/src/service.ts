/**
 * launchd plist for the local agent. The XML prologue carries an Apple DTD URL, which is an
 * identifier, not network traffic — the readiness rule must not report it as a plaintext endpoint.
 */
export function buildPlist(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>Label</key><string>de.example.readyapp</string></dict></plist>`;
}
