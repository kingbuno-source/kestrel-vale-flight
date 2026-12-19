# kestrel-vale-flight

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/kingbuno-source/kestrel-vale-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/kingbuno-source/kestrel-vale-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Kestrel Vale** — a complete original chase-view flight game in plain canvas. Take off from Kestrel Field RWY 36, thread glowing ring courses over a river bend, a coastal town with a lighthouse and a snow-dusted ridge, then land home. Three sorties (Dawn Rings, Coastal Mail, Dusk Ridge), three difficulties, throttle/turn/stall flight model, fuel burn, wind and gusts, gear and flaps, damage, combos, centre-hit bonuses, a lit instrument panel (attitude, airspeed, altitude, VSI, RPM, fuel), compass and speed/altitude tapes, a vale chart minimap with route and trail, tower log, synthesized engine/wind audio, pause and graded results — all static files, no build step, plays offline.

## Run it

```sh
# play in a desktop browser (any static server works)
npx serve game        # then open the printed URL
# or hand the entry in exactly as the grader does:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD / arrows / mouse to fly, SHIFT / CTRL throttle, G gear, F flaps, B brake, P pause, M mute, R restart. Rotate at 55 kt; land on RWY 36 with gear down, under 92 kt, wings level.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tj9qhgkg&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
