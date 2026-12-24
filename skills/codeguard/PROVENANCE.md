# CodeGuard — Provenance & Update Record

| Feld | Wert |
|---|---|
| Upstream | https://github.com/cosai-oasis/project-codeguard (offizielle Organisation COSAI/OASIS) |
| Subtree | `skills/codeguard` (native Agent Skill, agentskills.io-Format) |
| Commit | `1da7e109679306267fab779126a566c1d237fd20` |
| Commit-Datum | 2026-11-18 16:27:31 -0500 |
| Skill-Version (Frontmatter) | 1.5.0 |
| Abgerufen | 2026-11-25 |
| Lizenz | CC-BY-4.0 (Attribution 4.0 International) — Attribution siehe `LICENSE.md` |
| Regeln | 23 Dateien: 20 × `codeguard-0-*`, 3 × `codeguard-1-*` |
| Lokale Modifikationen | **keine** — Inhalt byte-identisch zum Upstream-Subtree (diff-verifiziert 2026-11-25) |

## Abgrenzung zum alten Repository

Das frühere Repository `project-codeguard/rules` wird **nicht** verwendet. Geprüft
am 2026-11-25: keine Referenzen auf `project-codeguard/rules` in den lokalen
Konfigurationen. Einzige Quelle ist `cosai-oasis/project-codeguard`.

## Update-Verfahren (reproduzierbar, kein Auto-Update)

```bash
git clone --depth 1 https://github.com/cosai-oasis/project-codeguard.git /tmp/cg
cp -r /tmp/cg/skills/codeguard/. ~/.agents/skills/codeguard/
cp /tmp/cg/LICENSE.md ~/.agents/skills/codeguard/LICENSE.md
git -C /tmp/cg rev-parse HEAD   # neuen Commit hier eintragen
diff -r /tmp/cg/skills/codeguard ~/.agents/skills/codeguard
```

Regeln: (1) Update nur nach Sichtung des Upstream-Diffs (Regeln sind
Sicherheitsinhalt, kein Code). (2) Kein unkontrolliertes Auto-Update.
(3) Lokale Anpassungen nie im Upstream-Subtree, sondern als separate Datei
(z. B. `PROJECT-NOTES.md`) — sonst ist die Integritätsprüfung wertlos.
(4) Nach dem Update Frontmatter-Version prüfen und hier eintragen.

## Integritätsprüfung

```bash
git clone --depth 1 https://github.com/cosai-oasis/project-codeguard.git /tmp/cg-check
diff -r /tmp/cg-check/skills/codeguard ~/.agents/skills/codeguard
# Erwartung: nur PROVENANCE.md/LICENSE.md unterscheiden sich
```
