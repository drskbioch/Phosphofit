# Phosphofit web tool

A searchable site for the Phosphofit release: phosphosites of four species with evidence tiers, human sites with localisation probability, a position checker for site lists, and the statistics of the study behind them.

- `api/`: FastAPI service over read-only SQLite files (search, browse, protein, site, check, statistics, downloads). Tests in `api/tests`.
- `frontend/`: Vite, React, TypeScript and Tailwind single-page site (Home, Search, Browse, Site Checker, How To Use, Statistics / Downloads, Useful Links, Contact Us / FAQ). Unit tests in `frontend/src/tests`; `frontend/e2e/routes_console.py` opens every route in a real browser (desktop and phone width) and fails on any console error, uncaught exception or failed request (`pip install playwright`, Chrome installed; run `vite preview` with the API on port 8000 first). Light theme only; the frame, menu, cards and footer follow the lab's AVPCD 2.0 site and the Site Checker and data tables follow the UbiFilter site.
- `api/scripts/build_data.py`: builds the SQLite files, the statistics file and the download files from the release tables (every row keeps its source build and licence).
- `api/scripts/scan_release.py`: scan for file size, restricted source names, internal paths and licences.
- `DEPLOY.md`: Vercel steps, environment variables, limits, local run.

Only tables of the staged release (CC0, CC BY, CC BY 4.0 and MIT records and UniProt sequences) are used. The site contains no data from restricted sources.
