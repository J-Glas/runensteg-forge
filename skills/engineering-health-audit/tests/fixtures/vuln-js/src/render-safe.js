// Guarded sink: the value is sanitized on the same line. The audit must report this as
// suspected, never as a confirmed XSS finding.
export function SafeCard({ card }) {
  return <div dangerouslySetInnerHTML={{ __html: sanitizeCardHtml(card.front) }} />;
}
