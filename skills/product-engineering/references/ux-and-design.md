# UX, UI und Designsystem

Version 1.0 · Grundlagen sind Methodik (Heuristiken, Prinzipien), WCAG 2.2 AA
ist der prüfbare Maßstab. Kein erfundener SUS-Score, keine erfundenen
Nutzerinterviews.

## 1. Prüfmaßstab

| Quelle | Art | Nutzung |
|---|---|---|
| **WCAG 2.2 AA** | Standard (W3C) | prüfbar: Kontrast 4.5:1, Tastatur, Fokus sichtbar, Labels, Fehlermeldungen, Reflow |
| **EN 301 549 V4.1.1** | harmonisierte Norm | nur relevant, wenn BFSG/EAA-Anwendungsbereich erfüllt |
| **ISO 9241-210** | Standard (Human-Centred Design) | Prozess: Nutzungskontext → Anforderungen → Gestaltung → Evaluation |
| **Nielsen 10 Heuristiken** | Guideline | Review-Raster (siehe §3) |
| **Laws of UX** (Fitts, Hick, Jakob, Miller, Prägnanz) | Prinzipien | Begründung von Layout-/Interaktionsentscheidungen |
| **Gestalt-Prinzipien** | Prinzipien | Gruppierung, Nähe, Ähnlichkeit |
| **Cognitive Load Theory** | Prinzip | progressive disclosure, chunking |
| **Atomic Design / Design Tokens** | Methodik | Wiederverwendung statt neuer Varianten |
| **HEART** | Methodik | Erfolgsmaße — nur mit echten Daten |
| **SUS** | Methodik | nur mit echter Erhebung; nie schätzen |

## 2. Zustände sind Pflicht (nicht Deko)

Jede Ansicht, die Daten lädt oder schreibt, braucht belegt: **loading**
(skelett/Spinner ohne Layout-Sprung) · **empty** (Erklärung + nächster Schritt)
· **error** (was passiert ist, was tun, Retry) · **success/feedback**
(was wurde geändert) · **partial/degraded** (Offline, veraltete Daten) ·
**long content** (Overflow, Scroll, Truncation mit Zugriff auf Volltext).
Fehlt ein Zustand, ist das ein Befund — kein „nice to have".

## 3. Review-Checkliste (schnell, reproduzierbar)

| # | Prüfung | Wie |
|---|---|---|
| 1 | Systemstatus sichtbar? (lädt/speichert/fehlgeschlagen) | UI-Lauf |
| 2 | Sprache des Nutzers? (keine internen Begriffe, konsistente Begriffe) | Texte lesen |
| 3 | Kontrolle: Undo, Abbrechen, Rückgängig bei destruktiven Aktionen | Klickpfad |
| 4 | Konsistenz: gleiche Aktion → gleiches Muster/Icon/Wort | Vergleich Ansichten |
| 5 | Fehlervermeidung: Bestätigung nur wo nötig, Validierung vor Absenden | Formular |
| 6 | Wiedererkennen statt Erinnern (Kontext sichtbar halten) | Ablauf |
| 7 | Effizienz: unnötige Klicks/Dialoge entfernt | Ablauf zählen |
| 8 | Fehlermeldung: Ursache + Lösung, kein Stacktrace | Fehler provozieren |
| 9 | Hilfe/Doku im Kontext erreichbar | Ansicht |
| 10 | Tastatur: alles erreichbar, Fokus sichtbar, kein Trap, ESC schließt | nur Tastatur |
| 11 | Screenreader-Namen für Icons/Buttons, `aria-*` korrekt | axe + manuell |
| 12 | Kontrast/Farbunabhängigkeit (Status nicht nur über Farbe) | axe + Sicht |
| 13 | Responsive/Reflow 320 px, Zoom 200 %, kein horizontales Scrollen | Viewport |
| 14 | Dark Mode: Kontrast und Semantik konsistent | Theme-Wechsel |
| 15 | Konsistenz mit Designsystem: Tokens statt Einzelwerte | Code + UI |
| 16 | Performance-Wahrnehmung: kein Layout-Sprung, kein Flackern | Lauf |
| 17 | Keine Falschangaben (Zustand, Fortschritt, „gespeichert") | Lauf |
| 18 | Lokalisierung: keine hardcodierten Strings, Plural/Format korrekt | Code |

## 4. Designsystem (leichtgewichtig)

- **Tokens**: Farben (semantisch: `surface`, `danger` — nicht `#ff0000`),
  Abstände (Skala), Typografie (Rolle>Größe), Radien, Schatten, Motion.
- **Komponenten**: genau eine Implementierung je Rolle (Button, Input, Dialog,
  Toast, Table). Zweite Variante nur mit Begründung, sonst zusammenführen.
- **Dokumentation**: wann welche Komponente, welche Zustände, Do/Don't.
- **Durchsetzung**: Tokens statt Rohwerten im Code (grep-basiert prüfbar);
  neue Rohfarben sind ein Finding.

## 5. Barrierefreiheit als Gate

`axe-core`-Lauf (vorhanden im Projekt) + manuelle Punkte, die axe nicht prüft:
Tastaturreihenfolge, Fokus-Sichtbarkeit, Screenreader-Lesbarkeit von
Statusänderungen, Verständlichkeit der Fehlermeldungen, Zeitlimits,
Bewegung/Animation (prefers-reduced-motion).

## 6. Vorgehen bei Reviews ohne Live-Zugriff

Wenn keine laufende App/Screenshots verfügbar sind: Befund auf Code-Basis
formulieren und als **nicht visuell verifiziert** kennzeichnen. Keine Aussage
über „wirkt aufgeräumt" ohne Ansicht.

## 7. Local-first UX (spezifisch)

Offline-Zustand sichtbar machen · Sync-Konflikte erklären und auflösbar machen ·
„lokal gespeichert" ehrlich anzeigen · Export/Backup als Erstklass-Funktion ·
keine blockierenden Netzabhängigkeiten im Startpfad.
