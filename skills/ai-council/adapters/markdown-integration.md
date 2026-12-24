# Adapter: no native skill support — status: VERIFIED by construction

The core is plain Markdown, so any agent that accepts injected instructions
can use it:

1. Read `SKILL.md` (and on demand `references/*.md`) and include it in the
   system prompt or as a referenced document.
2. Follow the workflow and capability-detection sections exactly; where the
   host lacks subagents, persistence, or parallel execution, the SKILL.md
   fallback rules already cover it.
3. Removal: remove the injected content. No config changes were made.
