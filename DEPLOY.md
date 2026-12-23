# Deploying the Phosphofit web tool on Vercel

Two Vercel projects from one GitHub repository: the **API** (`api/`, Python) and the **frontend** (`frontend/`, Vite and React). Nothing here has been deployed from this working copy; the steps below were written against the files in this folder and the local runs described at the end.

## 0. Put the folder on GitHub

This folder is the whole repository: `api/` and `frontend/` side by side, no history. Copy its contents to an empty folder outside this working copy (so no earlier history is carried over) and run:

```
git init -b main
git add .
git commit -m "Phosphofit web tool"
git remote add origin https://github.com/<account>/<repository>.git
git push -u origin main
```

- The three SQLite files in `api/data/` are 20.7, 36.3 and 49.5 MB. Each is under GitHub's 100 MB file limit (GitHub warns above 50 MB); `.gitattributes` marks them as binary. Nothing else is large.
- Before the first push run `py -3.13 api/scripts/scan_release.py`; it must print `clean`.
- Fields still empty in `frontend/src/config/contact.ts` (repository URL, issue tracker URL, citation text and link, code licence) are not shown on the site. Fill them in when they exist. The data licences are stated on every record and in `frontend/public/downloads/LICENCE_NOTICE.md`.
- Rebuilding the data files from the release tables (not needed for deployment): `py -3.13 api/scripts/build_data.py --tables DIR --results-root DIR --acceptance FILE`.

## 1. API project (Vercel)

1. **Add New, Project**, import the GitHub repository.
2. **Project Name**: for example `phosphofit-api`. **Root Directory**: `api`. **Framework Preset**: Other. Leave build and output settings empty.
3. `api/vercel.json` selects the Python runtime for `index.py`, includes `data/**` in the function and routes every path to it. `api/requirements.txt` installs FastAPI and Pydantic only; `api/.python-version` asks for Python 3.12.
4. **Environment variable**: `CORS_ORIGINS` = `https://phosphofit.habdsk.org` (several origins separated by commas; this is also the default).
5. Deploy. Open `https://<api-project>.vercel.app/api/health` (`{"status":"ok"}`), `/api/meta` (366,483 sites) and `/api/docs`.

## 2. Frontend project (Vercel)

1. **Add New, Project**, import the same repository.
2. **Project Name**: for example `phosphofit`. **Root Directory**: `frontend`. **Framework Preset**: Vite (build `npm run build`, output `dist`, from `frontend/vercel.json`).
3. **Environment variable** (Production and Preview): `VITE_API_BASE_URL` = `https://<api-project>.vercel.app` (no trailing slash). It is read at build time: redeploy after changing it.
4. Deploy. `frontend/vercel.json` sends every path except `/downloads/` and `/assets/` to the single page, so `/protein/P38116` also works when opened directly.

## 3. Custom domain https://phosphofit.habdsk.org/

1. In the **frontend** project: Settings, Domains, add `phosphofit.habdsk.org`.
2. At the DNS host of `habdsk.org` add a **CNAME** record: name `phosphofit`, value `cname.vercel-dns.com` (if the Domains page shows a different target, use that). DNS can take minutes to a day.
3. When the entry shows "Valid Configuration", Vercel issues the HTTPS certificate on its own.
4. Check `https://phosphofit.habdsk.org/`: the home page shows the counts in its side block. The browser calls the API project directly, which is why `CORS_ORIGINS` must contain `https://phosphofit.habdsk.org`.

Optional, API on the same domain (no CORS): in `frontend/vercel.json` add as the first entry of `rewrites` `{ "source": "/api/:path*", "destination": "https://<api-project>.vercel.app/api/:path*" }`, leave `VITE_API_BASE_URL` empty and redeploy. Optional, own API address: add a second domain such as `api-phosphofit.habdsk.org` to the API project (CNAME as above) and use it as `VITE_API_BASE_URL`.

Updates: every push to `main` redeploys both projects. A push that changes only `frontend/` or only `api/` still builds both unless "Ignored Build Step" is set in the project settings.

## 4. After the first deployment: check

- Home page shows the counts; Search for `P38116` finds one protein; the protein page shows the sequence with four sites.
- Site Checker: press "Load an example", then "Check sites": nine sites, four correct (P38116 S136, D6VTK4 S310, A5Z2X5 S61 and S62), two fixable (P38116 S140 is returned with corrected position 136 and D6VTK4 S313 with corrected position 310) and three wrong (A5Z2X5 T61 with a wrong residue letter, O13563 S104 which belongs to isoform O13563-2, and D6VTK4 S710 beyond the end of the protein).
- Statistics: the five charts draw, each "Show table" opens, the Downloads links start a download.
- `https://<frontend>/downloads/manifest.json` loads; compare one SHA-256 with the file you download.

## 5. Limits that apply

Values are those documented by Vercel when this was written; confirm them for your plan before the first deployment.

- **Function size**: the API function holds about 106 MB of data plus FastAPI and Pydantic; the documented limit for a Python function is 250 MB unzipped. `api/vercel.json` sets `maxLambdaSize` to 250 MB.
- **Request and response body**: 4.5 MB on a serverless function. The checker accepts at most 2,000 rows per request (about 300 KB); table downloads are static files of the frontend project (largest: 2.9 MB), not API responses.
- **Cold start**: the first request after idle time opens the data files and takes longer; the sequence reads are cached per instance.
- **No state**: the API is read-only and stores nothing, including the lists sent to the checker.
- **No rate limiting** is built in. Use Vercel's firewall or rate-limit settings if the service is announced widely.

## 6. Running it locally

```
# API (port 8000)
cd api
py -3.13 -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements-dev.txt
.venv/Scripts/python.exe -m pytest tests -q
.venv/Scripts/python.exe -m uvicorn index:app --port 8000

# frontend (port 5173, forwards /api to port 8000)
cd frontend
npm install
npm test
npm run dev

# every route in a real browser (needs `pip install playwright` and Chrome; API on 8000, `npx vite preview --port 4173`)
py -3.13 e2e/routes_console.py http://127.0.0.1:4173
```

## 7. What the owner has to supply

Contact fields to change (the shipped ones are in `contact.ts`), repository and issue tracker URLs, the citation text and link, the licence of the code, whether the sentence about the command-line checker stays in the FAQ, a statement on commercial use of the data if one is wanted (the data licences already allow it where CC0, CC BY, CC BY 4.0 or MIT apply).
