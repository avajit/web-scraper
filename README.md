# Upwork Freelancer Project Data — Manual Collection Tool

Collects completed-project data (title, description, budget, cost, duration)
from a single Upwork freelancer's profile, one profile at a time, into a
single JSON file.

## Why this exists / how it works (read this first)

Upwork actively blocks automated scraping (Cloudflare bot detection). This
tool does **not** try to get around that. Instead, it runs as a small script
inside **your own already-logged-in Chrome tab** — it just automates the
repetitive clicking (expanding descriptions, paging through Work History,
opening each project's detail popup) that you'd otherwise do by hand. Nothing
runs outside your normal browser session, and nothing is scraped in bulk
across many accounts — it's one profile at a time, by hand, on purpose.

Because of that, there is **no fully unattended automation** here — you run
the script yourself in DevTools each time you want to collect one profile's
data.

## Prerequisites

- Google Chrome, logged into Upwork **as a client**.
- Python 3.9+ installed (only used for merging results — no extra packages
  needed, it's plain `json`).

## Folder contents

| File | Purpose |
|---|---|
| `scrape_snippet_v2.js` | The script you paste into DevTools Console on a profile page. |
| `merge_data.py` | Merges a downloaded profile JSON into the master file. |
| `data/freelancers.json` | The master output file — one entry per freelancer collected so far. |

## Step-by-step: collecting one profile

1. **Allow pop-ups for upwork.com** (one-time setup, needed so the script
   can open each project's full job-post page as a fallback for data the
   popup doesn't show):
   - Click the tune/site-info icon at the left of the address bar while on
     an upwork.com page → **Site settings** → **Pop-ups and redirects** →
     set to **Allow** → refresh the page.

2. **Open the freelancer's profile** in Chrome (you must be logged in and
   able to see their Work History section). Make sure it's showing Work
   History **page 1** (refresh if you'd navigated pages already).

3. **Open DevTools** (press `F12`) → click the **Console** tab.

4. **Open `scrape_snippet_v2.js`** in any text editor, copy its entire
   contents (everything below the comment header at the top), paste it into
   the Console, and press **Enter**.

5. **Let it run untouched.** It will:
   - Expand every truncated description/feedback quote on the page.
   - Click into each completed project's detail popup, read its
     description/budget, and (as a fallback) briefly open its full job-post
     page in a new tab to fill in anything the popup didn't show (like a
     separate "Deliverables" section).
   - Skip anything still **in progress** (no final cost yet).
   - Skip anything marked **private** by the client (no usable data there).
   - Move to the next Work History page automatically, repeating until
     there are no more pages.
   - This takes a few minutes for a profile with 20-50 projects — the full
     job-post fallback adds several seconds per project.

6. When it finishes, the Console prints a line like:
   ```
   DONE. 26 completed non-private projects. File downloaded: rajivgandhi-s-data.json
   ```
   and that file lands in your **Downloads** folder.

7. **Merge it into the master file:**
   ```
   python merge_data.py "C:\Users\<you>\Downloads\rajivgandhi-s-data.json"
   ```
   Running this again later for the *same* freelancer replaces their old
   entry instead of duplicating it — safe to re-run anytime their profile
   changes.

8. Repeat steps 2-7 for the next profile.

## Output format (`data/freelancers.json`)

A single JSON array, one object per freelancer:

```json
[
  {
    "freelancer_name": "RajivGandhi S.",
    "projects": [
      {
        "project_title": "Hardware Engineer – High-Speed PCB Design (Xilinx Zynq UltraScale+ SoC)",
        "project_description": "Project Overview\n...\n\nDeliverables\n...",
        "original_budget": "5000 USD",
        "cost": "$750.00",
        "duration": "Dec 24, 2025 - May 23, 2026"
      }
    ]
  }
]
```

## What gets filtered out, and why

- **Still in progress** (end date shows "Present") — skipped silently, no
  final cost exists yet.
- **Private jobs** — skipped (logged in the Console as
  `skipped (private): <title>`), since Upwork shows no real description or
  budget for these.
- **Duplicates** (same title + same date range appearing twice, which
  happens because Upwork re-shows some entries across pages) — only kept
  once.

## Known quirks

- `original_budget` is sometimes blank, or literally `"$0.00"` / `"0 USD"` —
  this means the client didn't disclose a fixed budget (common for hourly
  contracts), not that the job actually had a $0 budget. Treat it as
  "not available," not a real zero, if you do any math on this field.
- `project_description` for private jobs is naturally unavailable — those
  are filtered out entirely rather than stored with empty text.
- Occasional stray character glitches (e.g. `–` showing oddly) can appear
  from Chrome's `Save As` HTML encoding in older data — this doesn't affect
  data collected via the current script.

## If something breaks

- **Console prints `popup blocked`**: the pop-up permission (step 1) wasn't
  applied to this tab — redo it and refresh the page, then re-run.
- **A project's title/cost is missing**: Upwork occasionally tweaks its
  page markup; if this starts happening consistently, the CSS selectors in
  `scrape_snippet_v2.js` (search for `assignments-item`, `up-n-link`,
  `air3-grid-container`) may need updating to match the new markup.
- **Nothing downloads at all**: make sure you're on Work History page 1 and
  that Chrome isn't blocking the JSON download itself (check the download
  icon in the address bar for a blocked-download prompt).
