# Splits

My own training hub: the runs, strength workouts and fitness from my COROS watch, on my own server. It only shows data and never changes anything in COROS.

The name fits both halves of my training: kilometre splits on the road, and a training split in the gym.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.webp">
  <img src="docs/screenshots/overview-light.webp" alt="Overview: the month on a running track, a VO2 max dial, a water bottle for recovery and running fitness as stairs">
</picture>

Every picture here shows made-up data.

## What it shows

**A run**, with its route coloured by pace, heart rate or height. Pointing at the map, a chart or a lap shows the same place on the others, and the run can be replayed.

![A run with a map, laps and charts](docs/screenshots/run.webp)

**A strength workout**, with the muscles it used. Each block is one set: as wide as the repetitions and as high as the weight.

![A strength workout with a body drawing and blocks for each set](docs/screenshots/strength.webp)

**A year**, with one bead for every day, medals, personal bests and the time spent on each sport.

![A year in review](docs/screenshots/year.webp)

**All activities**, filtered by sport, year and month.

![The list of activities](docs/screenshots/activities.webp)

**Activities without a route** have their own scene: a treadmill that follows the pace, a rope that turns, and a tower with the floors climbed.

| Indoor run | Jump rope | Floor climb |
|---|---|---|
| ![Indoor run on a treadmill](docs/screenshots/treadmill.webp) | ![Jump rope](docs/screenshots/rope.webp) | ![Floor climb as a tower](docs/screenshots/tower.webp) |

**On a phone**, light or dark.

![Overview, a run and the year on a phone](docs/screenshots/phone.webp)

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

It runs on my own computer today. A container and the deployment are planned.

## Start it

Needs Go, Node, pnpm, [mise](https://mise.jdx.dev) and PostgreSQL.

1. Make the databases `splits` and `splits_test`. The second is only for the tests. With Docker, use your own password here and in `.env`:

```bash
docker run -d --name splits-db -p 127.0.0.1:5440:5432 -v splits-db:/var/lib/postgresql -e POSTGRES_PASSWORD=change-me postgres:18
docker exec splits-db createdb -U postgres splits
docker exec splits-db createdb -U postgres splits_test
```

2. Copy `.env.example` to `.env` and replace the values. The comments in the file explain each one.
3. Run:

```bash
mise trust
mise run build
mise run start
```

4. Open http://127.0.0.1:8080 and sign in with `ADMIN_PASSWORD`.

## Make it yours

You are welcome to clone Splits for your own training, or fork it and build on it. Each copy is for one person: your own server, your own database and your own COROS account. Nothing is sent to me.

Set these in `.env`:

| Setting | What to choose |
|---|---|
| `TIME_ZONE` | Your own zone, for the start time of an activity and for when today begins |
| `COROS_MCP_URL` | The COROS server of your region |
| `GITHUB_USER`, `PORTFOLIO_ORIGIN` | Only for showing totals on your own site. Both may stay empty |

Good places to start a change:

| To change | Look in |
|---|---|
| Colours and type | `web/app/assets/css/main.css` |
| Which muscles an exercise uses | `internal/service/muscles.go` |
| A drawing or chart | `web/app/components`, one file for each |
| What the public address shows | `internal/service/stats.go` |
| How COROS text is read | `internal/coros/parse.go` |

Run `mise run check` and `mise run test` before you share a change. The tests use a made-up COROS server, so they need no account.

## Connect COROS

1. Go to Settings and press **Connect COROS**.
2. Sign in on the COROS page. It sends you back to Settings.
3. On the Overview page, press **Import activities**. Nothing is saved before this.

After that the server reads COROS every 6 hours. **Refresh** does it at once, at most every 5 minutes.

An activity deleted in COROS stays here. To start clean, press **Delete saved data** in Settings, under **Connection**, then connect and import again.

## About you

In Settings, under **About you**, you can enter your year of birth and sex. Splits uses them for two things only: to rate your VO2 max from Poor to Superior, and to choose the body drawing on strength pages. The ratings are those of The Cooper Institute, for ages 20 to 79. **Delete** removes both again.

## Maps

The route of a run is only in the original COROS file, and COROS limits how many files it gives per day. So Splits downloads a file only when you press **Show the map** on an activity. Activities without a route have **Show pace and heart rate** or **Show the heart rate** there. It then keeps at most about 1,200 points: place, height, heart rate and pace.

The map background comes from [OpenFreeMap](https://openfreemap.org). It sees which area you look at, but not your route.

## Muscles

COROS sends only the name of an exercise. `internal/service/muscles.go` has the rules that turn a name into muscles. An exercise without a rule says "Muscles not known". The body drawing is from [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter), MIT license, see `web/app/assets/body/LICENSE`.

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

Browsers let only the site in `PORTFOLIO_ORIGIN` read it, but anyone can open the address directly.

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

## License

[MIT](LICENSE). The body drawing has its own MIT license, see `web/app/assets/body/LICENSE`.

## Credits

- Map: [OpenFreeMap](https://openfreemap.org), with data from [OpenStreetMap](https://www.openstreetmap.org/copyright).
- Body drawing: [react-native-body-highlighter](https://www.npmjs.com/package/react-native-body-highlighter), MIT license.
- Splits is a personal project. It is not made or supported by COROS.
