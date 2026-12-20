# Audit of GPT's "phase5-6-patch" — errors, mistakes, loopholes

Method: the 12 MB source dump you pasted was rebuilt into a project, GPT's patch applied on top,
and everything was run: the full `npm test`, `npm run test:dom`, `node --check` on every module,
and the **real game in headless Chromium** (three.js r128, placeholder box GLBs for the cars because
the real .glb files are not in the dump).

GPT's own claims that held up: 50 levels, bosses on 10/20/30/40/50, Bolide removed from the garage,
cars ordered slow to fast, nitro reduced, left/right now mean one lane (direction is correct in the browser).
Everything below is what GPT missed. "Verified" = observed in the running game.

## Bugs and loopholes (ordered by severity)

| # | Sev | Problem | Evidence | Status |
|---|-----|---------|----------|--------|
| 1 | High | **Boss coin exploit.** `defeatBoss()` did `S.coins += 160..550` and called `tracker.coin()` that many times. Those are *run coins*: paid again on EVERY replay, give 1 XP per coin, count toward the "collect N coins" star and daily challenges. The same reward is ALSO inside `level.rewardCoins`, so it was paid twice on first win. | Verified: level 10, run coins 17 -> 225 in one boss pass. After fix: 13 -> 38 (only normal pickups). | Fixed |
| 2 | High | **Drifting is broken.** Lane-snap steering gives full sideways speed for only ~0.2 s, so the handbrake slide never reaches the 8 m needed for drift points / combo / nitro refill / Drift Master. Violates "preserve existing gameplay". | Verified: longest slide 3.1 m (GPT) vs 14.8 m (fixed). | Fixed: handbrake = analog drift steering, lane-snap otherwise |
| 3 | High | **Fast cars unplayable.** Top speeds went to 45 m/s but the gap between obstacle rows stayed 14-20 m = 0.3 s to react. | Maths: 14 m / 45 m/s = 0.31 s. | Fixed: gap scales with speed (>= 0.56 s even at 45 m/s) |
| 4 | High | **You could not buy cars with coins.** Cars were still gated by mission/stars/*player level 10 and 20*. Level 20 needs ~10,450 XP, more than the whole 50-mission campaign gives, so the last car was practically unreachable. | `vehicles.js`, `ProgressionConfig.js` XP curve. | Fixed: every car is coin-only |
| 5 | Med | Players who already bought Bolide lose it with no refund (id stays in the save, hidden in the garage). | `SaveSystem.js` keeps unknown ids. | Fixed: one-time 2500 refund + test |
| 6 | Med | Original missions 1-5 weather silently changed (`random` became `clear` on 2, 4, 5) while README says the originals are preserved. | GPT: clear,clear,random,clear,clear. Original: clear,random,random,random,random. | Fixed |
| 7 | Med | All 5 bosses used the "Grand Delivery" all-biome route: "Jungle Guardian" was fought on the sea bridge, level 10 was 2,520 m. | Route dump. | Fixed: desert / jungle / sea / desert / all-biome themed routes |
| 8 | Med | Boss could spawn on top of an obstacle/traffic row that was already generated for that spot. | Spawner order of operations. | Fixed: boss is spawned inside the spawn loop |
| 9 | Med | Mobile HUD: objective pill sat on the boss bar, progress bar hidden behind hearts and buttons. | Verified with a 390x844 screenshot. | Fixed (CSS) |
| 10 | Low | Boss's cloned materials were never disposed (small leak per attempt). | `EntityStore.remove` only removed the mesh. | Fixed: dispose hook + test |
| 11 | Low | DRIFT tag hidden together with the weather tags (`#statusTags {display:none!important}`). | style.css | Fixed: only weather/wet hidden |
| 12 | Process | **Tests were bent to fit the changes** and nothing tests GameManager / Spawner / boss payout, so bugs 1, 2, 3 and 8 passed `npm test`. Examples: acceleration `=== 21` became `> 0`; exact threshold checks replaced by loose inequalities; a nitro test manually zeroes `boost` before asserting it is zero. | Test diffs. | Added real tests + browser scenarios (see TEST_REPORT.md) |

## Still true / not fixed (your call)
* The boss is a "road boss": a big red moving truck that changes lanes; you defeat it by **overtaking** it (or smashing it with nitro), and it is auto-defeated at the end of its window. It has no health bar or attacks. A real boss fight needs a design decision.
* Levels 6-50 reuse the 5 route templates (longer + denser as you go). Names and difficulty differ, scenery does not.
* Score is hidden in the HUD (kept, because you asked for less text). It still appears on the results screen.
* `sk_bolide.glb` is still preloaded by `ModelLibrary.js` even though the car is gone (harmless; remove its line to save load time).
* Racer and Sports Lite are `optional` models: if their .glb is missing the garage behaviour was not verified.

## Update 2 — feel tuning
* Lane change is now smooth (eased sideways speed, ~0.45 s per lane, no overshoot, chained taps continue from the target lane) instead of an instant snap.
* Traffic raised a little (levels, campaign pattern mix and Endless weights); obstacles unchanged.
