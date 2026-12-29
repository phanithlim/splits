# Guide

## How it works

```mermaid
flowchart LR
  COROS -- "read only, every 6 hours" --> Splits
  GitHub -- "public calendar" --> Splits
  Splits <--> PostgreSQL
  Splits -- "login" --> Me
  Splits -- "public totals" --> Portfolio
```

One Go program serves the API and the built Nuxt pages. It reads COROS through the official COROS MCP server and keeps the data in PostgreSQL. My portfolio reads one public address with totals only.

| Part | Built with |
|---|---|
| Server | Go `net/http`, pgx, sqlc, MCP Go SDK |
| Pages | Nuxt 4, Nuxt UI, Tailwind CSS, MapLibre |
| Drawings and charts | SVG and HTML, without a chart library |
| Data | PostgreSQL |

It runs on any computer or server that has PostgreSQL. Mine is a container on Google Cloud Run with a hosted PostgreSQL. [Put it online](#put-it-online) shows how.

## Make it yours

You are welcome to clone Splits for your own training, or fork it and build on it. Each copy is for one person: your own server, your own database and your own COROS account. Nothing is sent to me.

Set these in `.env`:

| Setting | What to choose |
|---|---|
| `TIME_ZONE` | Your own zone, for the start time of an activity and for when today begins |
| `COROS_MCP_URL` | The COROS server of your region |
| `GITHUB_USER`, `PORTFOLIO_ORIGIN` | Only for showing totals on your own site. Both may stay empty |
| `SYNC_KEY` | Only for a server that sleeps, see [Let the server sleep](#let-the-server-sleep). Empty means Splits updates by its own clock |

Good places to start a change:

| To change | Look in |
|---|---|
| Colours and type | `web/app/assets/css/main.css` |
| The logo | `web/public/favicon.svg` for the browser tab and `web/app/components/SplitsMark.vue` for the pages |
| Which muscles an exercise uses | `internal/service/muscles.go` |
| A drawing or chart | `web/app/components`, one file for each |
| A Studio template | `web/app/utils/studio/designs`, one file for each. A new one also needs its name in `web/app/utils/studio/design.ts` |
| The colours of the Studio pictures | `web/app/utils/studio/palette.ts` |
| The person in Flyover | `web/app/utils/studio/person.ts` |
| What the public address shows | `internal/service/stats.go` |
| How COROS text is read | `internal/coros/parse.go` |

Run `mise run check` and `mise run test` before you share a change. The tests use a made-up COROS server, so they need no account.

## Studio

Make a picture or a video of your training. Open **Studio** and choose **Running**, **Walking**, **Cycling** or **All**. Then take the latest, the longest, a week, a month, the year, or any of them by hand, up to 60. The picture beside them changes at once. **Open in Studio** on an activity or on **Year review** goes to the same editor, also for sports without a distance.

| Tool | What it does |
|---|---|
| Template | The design, the size and your own photo |
| Colour | Eleven colours or any colour of your own, a dark or light background, and lights, snow or fireworks. **Use on every template** copies the colour and the background to all of them |
| Parts | The big number, up to three figures, the drawing, and what to hide. **Live in the video** chooses which numbers count on the way |
| Text | Title, any place name you like, and your own words |
| Video | Exports an MP4 of 5 to 120 seconds, 30 at first. It has no sound |

There are 34 templates. You see only those that fit:

| Style | Templates | Needs |
|---|---|---|
| Routes | Flyover and Map, on the real streets | One route |
| | Treasure map, 3D, Contour, Gallery | A route. Contour and Gallery also work without one |
| | Metro | One to eight routes |
| | Heat map, where the streets you use most shine the most | Two routes near each other |
| | Flower, with a petal for each activity | Three routes |
| Graphs | City, Ridges, Dots, Track, Ring, Columns | Track and Columns need several kilometres, days or months |
| Minimal | One line, Split, Big number, Sticker | Nothing. Sticker has no background, to put on a photo in another app |
| Developer | Terminal, Commits, Blueprint | Blueprint needs a route |
| Games | Arcade, Snake | Snake needs a route |
| Things | Receipt, Stamp, Music, Comic, Sky, Neon, Race bib, Instant photo | Nothing |
| Festive | Christmas, New Year | Nothing |

In **Flyover** you run, walk or ride over your streets, and the camera goes around you. A long way in a short video is seen from farther away, so you still move at a natural speed. For a closer look, make the video longer. Each template moves in its own way: choose it, or hold the mouse over it, to see how. Two activities on the same way are one drawing with **2×** beside it.

Live numbers come from the file of the watch: time, pace or speed, heart rate and climb. Without the file, the pace is the one of each kilometre. The end of the video always shows the figures of the whole training.

A route shows up after Splits has read its file. **Add them** at the top of the templates reads those that are missing. COROS gives only some files per day, so a whole year takes several days. The streets come from OpenFreeMap, which then knows the area of the map, but not your route.

| Size | For |
|---|---|
| Story | Stories on Instagram and Facebook |
| TikTok | TikTok and Reels. The edges stay empty, because the app puts its buttons there |
| Post | Posts on Instagram and Facebook |
| Square | A post anywhere |

Drag a part on the picture to move it, and pull its corner to change its size. The arrow keys, plus and minus do the same.

The picture and the video are made in your browser and nothing is uploaded. Keep the page open during an export. A video of 30 seconds takes about half a minute on a laptop, longer on a phone.

The whole route is drawn, also where you start and finish. In **Parts**, choose another drawing to leave it out. Several activities show the routes that Splits has already. **Add routes** reads the others from COROS.

**Map**, **Heat map** and **Flyover** ask OpenFreeMap for the streets around your route, like the map on the activity page. The names of the map makers are not on the picture, but their license asks for them wherever the map is shown. Press **Copy** and paste the line under your post.

## Tests

They need their own database. With the Docker command from the README:

```bash
docker exec splits-db createdb -U postgres splits_test
mise run test
```

## Connect COROS

1. Go to Settings and press **Connect COROS**.
2. Sign in on the COROS page. It sends you back to Settings.
3. On the Overview page, press **Import activities**. Nothing is saved before this.

After that the server reads COROS every 6 hours. **Refresh** does it at once, at most every 5 minutes.

## Put it online

`Dockerfile` builds one small image with the program and the pages. It listens on port 8080 and creates its tables by itself. Any container host works:

```bash
docker build -t splits .
```

Give the container the settings from `.env.example` as environment variables. Three of them differ from your computer:

| Setting | Online |
|---|---|
| `APP_URL` | The address you open, like `https://splits.example.com`. COROS sends you back there |
| `DATABASE_URL` | Your hosted PostgreSQL |
| `LISTEN_ADDR` | Leave it out, the image sets it |

Run one instance only. A second one would read COROS at the same time.

### Let the server sleep

Splits normally keeps its own clock, so one instance has to stay on all day. On Cloud Run you pay for that time. With `SYNC_KEY` set, a timer outside wakes the server for each update, and it can sleep in between.

```bash
KEY=$(openssl rand -hex 32)

# The server sleeps when nobody uses it
gcloud run services update splits --region=REGION \
  --update-env-vars=SYNC_KEY=$KEY \
  --min-instances=0 --max-instances=1 --cpu-throttling --timeout=300

# A timer wakes it every 6 hours
gcloud services enable cloudscheduler.googleapis.com
gcloud scheduler jobs create http splits-sync --location=REGION \
  --schedule="0 */6 * * *" --time-zone="YOUR_TIME_ZONE" \
  --uri=https://splits.example.com/api/v1/sync/timer --http-method=post \
  --headers="Authorization=Bearer $KEY" --attempt-deadline=300s

# Try it once, then look at "Updated" in Settings
gcloud scheduler jobs run splits-sync --location=REGION
```

- The first page after a quiet time takes some seconds longer, because the server has to wake up.
- Finish **Connect COROS** without a long break. If it says that the login expired, press it again.
- To go back, remove `SYNC_KEY`, delete the timer, and set `--min-instances=1 --no-cpu-throttling`.

An activity deleted in COROS stays here. To start clean, press **Delete saved data** in Settings, under **Connection**, then connect and import again.

## About you

In Settings, under **About you**, you can enter your year of birth and sex. Splits uses them for two things only: to rate your VO2 max from Poor to Superior, and to choose the body drawing on strength pages. The ratings are those of The Cooper Institute, for ages 20 to 79. **Delete** removes both again.

## Maps

The route of a run is only in the original COROS file, and COROS limits how many files it gives per day. So Splits downloads a file only when you ask for it, in one of two ways:

- **Show the map** on an activity. Activities without a route have **Show pace and heart rate** or **Show the heart rate** there.
- **Get new routes by itself** in Settings, under **Connection**. It is off at first. After each update Splits then reads the routes that are missing, the newest first, up to 10 files a day. Files you ask for by hand count too. When COROS says no, it waits until the next day.

Of each file it keeps at most about 1,200 points: place, height, heart rate and pace.

The map background comes from [OpenFreeMap](https://openfreemap.org). It sees which area you look at, but not your route.

## Race my past self

Press **Race my past self** on an activity with a map. Two of your activities on the same route start together: you see who leads, by how many seconds, and where on the way you won or lost the time. **Photo finish** puts all of them in order. Choose another one there to race it.

Two routes are the same when the sport is the same, the length differs by at most 10%, and at least 70% of the way is shared. Both need their map. The gap is measured at the same distance, not at the same place, and pauses do not count.

## Muscles

COROS sends only the name of an exercise. `internal/service/muscles.go` has the rules that turn a name into muscles. An exercise without a rule says "Muscles not known". The body drawing is from [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter), MIT license, see [its license](../web/app/assets/body/LICENSE).

## Public stats

`GET /api/public/stats` needs no login and has only these fields. Settings has an **API** tab with this address, code examples and the live response. The numbers below are made up:

```json
{
  "updated_at": "2026-02-15T01:00:00Z",
  "running": { "distance_km": 1234.5, "runs": 150, "longest_run_km": 21.1, "since": "2025-01" },
  "personal_bests": [{ "name": "5 km", "time_s": 1500, "date": "2026-01-20" }],
  "years": [
    {
      "year": 2026,
      "activities": 30,
      "active_days": 26,
      "hours": 24.5,
      "distance_km": 140.2,
      "longest_run_km": 21.1,
      "climb_m": 310,
      "sports": [{ "sport": "Outdoor Run", "kind": "run", "activities": 18, "hours": 14.1, "distance_km": 120.4 }],
      "months": [{ "month": 1, "runs": 12, "distance_km": 80.4, "pace_s_per_km": 372 }],
      "week_hours": [3.5, 4.1, 0, 5.2]
    }
  ],
  "github": {
    "user": "octocat",
    "years": [{ "year": 2026, "contributions": 9, "active_days": 3, "longest_streak": 2, "days": [0, 4, 3, 0, 2] }]
  }
}
```

- `years` has the newest year first and counts every sport. `sports` starts with the most time.
- `week_hours` has one number per 7 days, starting on 1 January.
- `github` is null without `GITHUB_USER`. It is read every 6 hours from the calendar that anyone can see on the profile. `days` starts on 1 January and ends today.
- `running`, `months` and `longest_run_km` count runs only: road, indoor, trail and track. `pace_s_per_km` is null in a month without runs.
- `climb_m` is null until every activity with a distance in that year has been read. Each sync reads 60 older ones.
- `personal_bests` are the all-time ones COROS reports: 1 km, 5 km, 10 km, half marathon and marathon.

Heart rate, places, routes, single activities, age and sex are never in it. Before the first import has finished it answers 503.

The Year page of the portfolio shows these figures. Set `NUXT_PUBLIC_MYHUB_URL` there to the address of this server.

Browsers let only the site in `PORTFOLIO_ORIGIN` read it. Write that address exactly as the browser shows it: `https://www.example.com` and `https://example.com` are two different sites. Still, anyone can open the address directly.

## When COROS changes its text

COROS answers in text made for AI apps. If the layout changes, the sync stops with a clear message and keeps the saved data. `mise run sample` then saves raw replies in `.local/coros-sample/` to compare with `internal/coros/parse.go`. They hold real training data: the folder is ignored by git, and should be deleted afterwards.

## Commands

| Command | What it does |
|---|---|
| `mise run dev` | Run the Go server from source |
| `mise run web` | Run the pages with live reload. Set `APP_URL=http://127.0.0.1:3000` while using it |
| `mise run build` | Build everything into `bin/splits` |
| `mise run test` | Go tests. Database tests use `TEST_DATABASE_URL` only |
| `mise run check` | Vet, lint and type checks |
| `mise run fmt` | Format Go code |
| `mise run sqlc` | Generate `internal/store/db` again after changing a migration or a query |

## Safety

- COROS has no read-only login, so the program keeps a short list of reading tools and refuses all others. See `internal/coros/tools.go`.
- COROS tokens are encrypted in the database with `TOKEN_KEY`, and never sent to the browser or written to the log.
- Changing `TOKEN_KEY` means connecting COROS again.
