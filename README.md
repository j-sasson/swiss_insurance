# Should I raise my deductible before 31 December? (Switzerland, 2027)

Free, information-only tool comparing KVG/LAMal deductible levels at the user's **current insurer and product**,
using official FOPH (BAG) 2027 premium data. All calculations run in the browser; no health data leaves the device.

- `npm run dev` – local dev server
- `npm test` – unit tests (cost formula) + regression fixtures
- `npm run build` – static site in `dist/`
- `npm run data` – rebuild `public/data/` from `data/raw/` (see `data/SOURCE.md`)

Legal guardrails: no insurer ranking/recommendation, no quotes, no affiliate links; disclaimer on every result;
waitlist is a separate, optional, double opt-in step (`VITE_WAITLIST_ENDPOINT`).
