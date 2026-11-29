# Translation review

One CSV per language (open in Excel / Google Sheets). Rows marked **HIGH** are spoken aloud or shown on every run — review those first.
Fill in `ok? (Y/N)` and `suggested fix`. Keep `{placeholders}` exactly as they are.

hi.json and en.json are the source texts. Hinglish was hand-written; mr and te were machine-translated with Gemini; the other 9 were drafted by Claude. None are verified by native speakers yet.

Regenerate after edits: see the generator command in the Phase 3 notes, or just edit `frontend/src/i18n/locales/<code>.json` directly — `npm test` checks keys and placeholders.
