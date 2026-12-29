<div align="center">

<img src="web/public/favicon.svg" width="80" alt="">

# Splits

My COROS training, on my own server. It only reads, it never changes anything.

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.webp">
  <img src="docs/screenshots/overview-light.webp" alt="Overview: the month on a running track, VO2 max, recovery and running fitness">
</picture>

| Run | Strength |
|---|---|
| ![A run with a map, laps and charts](docs/screenshots/run.webp) | ![A strength workout with the muscles and sets](docs/screenshots/strength.webp) |

| Year | Activities |
|---|---|
| ![A year in review](docs/screenshots/year.webp) | ![The list of activities](docs/screenshots/activities.webp) |

| Indoor run | Jump rope | Floor climb |
|---|---|---|
| ![Indoor run on a treadmill](docs/screenshots/treadmill.webp) | ![Jump rope](docs/screenshots/rope.webp) | ![Floor climb as a tower](docs/screenshots/tower.webp) |

## Race my past self

Two runs on the same route start together. Who leads, and by how much?

![Two runs of one person racing on the map, with the seconds between them](docs/screenshots/race.webp)

## Studio

Turn a run, a walk, a ride, a month or a year into a picture or a video.

![Four Studio videos: Flyover, Arcade, Treasure map and 3D](docs/screenshots/studio.webp)

| Choose | Design |
|---|---|
| ![Choosing runs in the Studio](docs/screenshots/picker.webp) | ![The Studio editor with its templates](docs/screenshots/editor.webp) |

## On a phone

![Overview, a run and the Studio on a phone](docs/screenshots/phone.webp)

The pictures show made-up data.

## Start

Needs Go, Node, pnpm, [mise](https://mise.jdx.dev) and Docker.

```bash
docker run -d --name splits-db -p 127.0.0.1:5440:5432 -v splits-db:/var/lib/postgresql \
  -e POSTGRES_PASSWORD=change-me -e POSTGRES_DB=splits postgres:18

cp .env.example .env    # fill in ADMIN_PASSWORD, TOKEN_KEY and TIME_ZONE
mise trust
mise run build
mise run start
```

Open http://127.0.0.1:8080, sign in, and connect COROS in Settings.

The settings, the Studio, the public API and safety are in the [guide](docs/guide.md).

## License

[MIT](LICENSE). Map by [OpenFreeMap](https://openfreemap.org) and [OpenStreetMap](https://www.openstreetmap.org/copyright). Not made or supported by COROS.
