# Roadmap — عين المدينة | City Eye
- [x] Design system, data layer, AI agent contracts
- [x] Default map city: Hadramout (Al-Mukalla)
- [x] Pages: landing, report, map, track, admin, agents
- [x] Tests + verification
- [ ] Later (needs user go-ahead): connect a database and admin login
- [ ] Later (needs an AI API choice): activate the four agents

## Phase 2 — real backend + AI (requested 2026-11-18)
- [ ] Database: grants, RLS, admin role check, agent results table, demo rows flagged
- [ ] Secure server functions: submit, track by code, public map/stats, admin ops
- [ ] Image upload to private storage + signed URLs
- [ ] Admin sign-in (Supabase Auth + user_roles)
- [ ] Four AI agents via Lovable AI (vision → verification → decision → monitoring) persisted
- [ ] Scheduled + admin-triggered monitoring
- [ ] Wire all six pages to real data
- [ ] End-to-end test, README, roadmap

## Phase 3 — requested 2026-11-20 (scope limited to two items)
- [x] Admin: "عرض التحليل" dialog with the four agents' real outputs + approve/reject (human decision) — built; live admin sign-in not verifiable from the sandbox
- [x] Agents page: live per-agent status from agent_runs (success/failed/last run, auto-refresh every 15s) — verified in browser against real DB rows

## Phase 4 — requested 2026-11-21
- [x] Gemini: auto-retry (2s, 5s) on temporary errors, then fallbacks gemini-3.7-flash → gemini-3.5-flash — unit-tested; live retry of CE-BKSFTXVS completed on primary model
- [x] Admin: "إعادة التحليل" button for failed reports (same report, no duplicate; report count unchanged in live test)
- [x] Reverse geocoding (OpenStreetMap Nominatim, Arabic) fills the address on map pick; manual entry kept; coordinates unchanged — verified in browser desktop + mobile
