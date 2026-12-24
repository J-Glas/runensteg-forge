# Discovery Questionnaire (Grill-Me phase)

Answer with the owner BEFORE any architecture proposal. The AI must challenge vague
answers ("fast" → how fast, measured how?) and record assumptions separately from
verified findings. Unanswered questions stay open items, never silently assumed.

## Product
1. What problem does this solve, in one sentence a stranger understands?
2. Who exactly has this problem (segment, size, context)?
3. What do they do TODAY (the workflow you replace)?
4. What is the smallest thing that proves value (walking skeleton)?

## Users & workflows
5. Name the 3 core user workflows, step by step.
6. Which workflow matters most for the first release?
7. Who are the first 5 real users and how do you reach them?

## Business
8. Business model (paid/free/open-source/hybrid)? Price point, if paid?
9. Budget for infrastructure/tools/month (hard cap)?
10. Time budget: solo, part-time, team? Deadline pressure?
11. What would make you kill this project (kill criteria)?

## Privacy & data
12. What personal data exists and where does it live?
13. Local-first (data stays on device) or cloud by default? Why?
14. Compliance constraints (GDPR, university policies, age groups)?
15. What must NEVER leave the device / NEVER be stored server-side?

## Platform & integrations
16. Target platforms, priority order?
17. External integrations (APIs, SSO, marketplaces) and their terms?
18. Offline requirements?

## Non-negotiables
19. Security rules that may never be bent?
20. Technologies you refuse / require?
21. Definition of "ready for real users" (explicit gates)?

## Operations
22. Who operates it (you, a service, nobody)?
23. Backup/restores: whose responsibility for user data?
24. Support channel for the first users?

---

**Output of this phase (AI generates, owner approves):**
- Product brief (10 lines), prioritized workflows, privacy floor, platform list,
  budget envelope, kill criteria, open items list. This becomes the seed of
  `PROJECT-STATE.json` and ADR-0001.
