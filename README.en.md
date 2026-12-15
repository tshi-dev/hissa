<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo.svg" width="300" alt="Hissa, حصة">
</picture>

**The timetable, cover lessons and student activities, on every teacher's phone.**

[العربية](README.md) &nbsp; [Proposal](PROPOSAL.en.md) &nbsp; [Set it up](#set-it-up-for-a-school) &nbsp; [Contribute](CONTRIBUTING.md)

</div>

![A teacher's cover duty, the principal choosing who covers a lesson, and the ready message](docs/hero.png)

Hissa (حصة, "a class period") is an Arabic web portal for one school. It is a static site with a Supabase database behind it. There is no framework and no server to maintain.

**Every name in this repository is invented.** The school, staff, timetable and numbers are sample data.

The [proposal](PROPOSAL.en.md) explains the problem, the idea and what could come next.

## How a cover lesson works

1. The principal taps the absent teacher's lesson.
2. The portal lists who is free that period: reserves first, then whoever has the fewest lessons that day.
3. One tap assigns the cover. The teacher gets a notification, and a WhatsApp message is ready to send.
4. The duty appears at the top of the teacher's own page.

## What each person gets

| Who | What they can do |
| --- | --- |
| Visitor | See published activities, competitions and the school's totals |
| Teacher | See their own timetable, current lesson, cover duties and activity lessons, and nobody else's |
| Principal | Pick an absent teacher, see who is free that period, assign cover by notification or WhatsApp |
| Activity coordinator | Record activities with photos, write and print reports, track the activity plan, export the register to Excel, restore a backup |

## Screens

| Home | Activities | Register | Activity plan |
| --- | --- | --- | --- |
| <img src="docs/home.png" alt="Home page with the school's activity numbers"> | <img src="docs/activities.png" alt="Published activities with their pictures"> | <img src="docs/register.png" alt="Register of completed activity programmes"> | <img src="docs/plan.png" alt="Progress of the activity plan by class"> |

Reports print on one page, with the pictures and signatures in place:

<img src="docs/report.png" width="460" alt="A printed activity report">

## Try it on your computer

You need Python 3.10 or newer.

```
pip install -r requirements.txt
python build.py
python -m http.server 8000 -d dist
```

Open http://localhost:8000. The public pages work straight away. Logging in needs the database below.

## Set it up for a school

1. Create a Supabase project. Put its URL and publishable key in `config.json`, with the school's names.
2. Replace the files in `data/` with the school's own. `schedule.json` rows are `[class, subject, teacher, day 0 to 4, period]`, and `wait.json` keys are `day|period|order`. Teacher names must be spelled the same in every file.
3. Run `python seed.py`. It writes `supabase/seed.sql`, plus `codes.csv` with a random login code for each person.
4. In the Supabase SQL editor run `schema.sql`, then `extras.sql`, then `seed.sql`.
5. Run `python build.py` and upload the `dist` folder to any static host, such as Netlify.

Running `seed.py` again makes new codes for everyone.

Keep a real school's `data/` folder in a private repository. `dist` never contains teacher names except the coordinator and principal from `config.json`.

### Optional parts

Each one is a Supabase Edge Function. Deploy it with JWT verification off, because the function checks the person's code itself. The portal works without them.

| Function | Purpose | Secrets |
| --- | --- | --- |
| `portal-push` | Phone notifications for cover duties | `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` (a `mailto:` address). Put the public key in `config.json` and the private key in table `portal_cfg` under `vapid_priv` |
| `portal-ai` | Drafts activity reports, only when asked | `DEEPSEEK_API_KEY`, `OPENROUTER_API_KEY` |
| `portal-drive` | Copies reports and backups to Google Drive | `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN`, and optionally `DRIVE_ROOT` |

### Your authority's Excel register

The export fills a plain workbook made by `xlsx_template.py`. To fill an official one instead, see the note at the end of `build.py`.

## How it is built

```mermaid
flowchart LR
  P[Phone browser] -->|static files| H[Any static host]
  P -->|login code| D[(Supabase database)]
  D -->|only that person's rows| P
  P -.optional.-> F[Edge Functions]
  F -.-> N[Notifications, AI drafts, Google Drive]
```

| Path | What it holds |
| --- | --- |
| `config.json` | School names and the database address |
| `data/` | Sample timetable, reserves, activity plan and register |
| `src/` | The portal's code and styles |
| `build.py` | Puts everything together in `dist/` |
| `seed.py` | Makes the login codes and the database's first data |
| `supabase/` | Database tables, access rules and the optional functions |
| `tests/` | Browser tests against a fake database |

The browser can read one table directly, `portal_state`, which holds only what is published. Everything private goes through a database function that checks the code and returns only what that person may see.

## Tests

The tests run the built site in a browser against a fake database.

```
playwright install chromium
python build.py
python tests/e2e_mock.py
```

Run the other files in `tests/` the same way. `bell_mock.py` and `weekend_mock.py` also need the project folder, and `bell_mock.py` an output folder: `python tests/bell_mock.py . .`

GitHub runs all of them on every change. They expect the sample data and names that come with the repository.

## Limits to know about

- Login is a six digit code. Twenty wrong tries from one address within ten minutes block that address. That suits a timetable. It does not suit grades or medical records.
- Supabase pauses free projects that see little use, and the portal stops until someone resumes the project. Check it after a school holiday.
- Photos of pupils become public when an activity is published. Get the consent your school requires first.

## License

MIT. `assets/` also contains JSZip and html2canvas, under their own licences. The word in the logo is drawn from the [Cairo](https://fonts.google.com/specimen/Cairo) typeface, SIL Open Font License.

To use your school's own logo in the portal, replace `assets/logo.png`.
