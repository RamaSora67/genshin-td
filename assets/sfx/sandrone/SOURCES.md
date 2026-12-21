# Sounds for Sandrone, her machines and the Landcruisers

## The user's clips

These four came from the user on December 19, 2026. Leave them as they are.

| Clip | Cut from | Seconds | Used for |
|---|---|---|---|
| laser | Laser sound effects, transition impacts Studio FX, Serene Bits | 9.6 to 10.4 | Every single shot of Fagio until December 20, 2026, now `real-bullet-*`. Dottore still uses it |
| cosmic-beam | Cosmic Beam [Sound Design], Matthieu Rauber | 6.5 to the end | The held beam of the last Q.E.D. |
| pillar | Anime Explosion Sound Effect, Weeboo Bird | 1.9 to the end | The pillar after Pulonia's palm laser |
| shell | Small explosion (sound effect), SFX | 2.74 to 3.6, made louder | The shells of Pulonia's barrage |

The user asked for 10 to 10.9 in the first file. That stretch is nearly silent, so the clip is the complete hit right beside it. They asked for 2 s onward in the small explosion. The first 0.7 s of that is only hiss, and would make the bang late.

## All other clips

Built on December 20, 2026, by `tools/build_sandrone_sfx.py`, which layers recordings that were already in `assets/sfx/`. Nothing was downloaded and nothing is synthesized. The script lists the layers of every clip. Run it with clip names to rebuild only those.

- Most layers are CC0 clips from OpenGameArt, listed in the credits of [capitano](../capitano/CREDITS.md), [hearth](../hearth/CREDITS.md) and [water](../water/CREDITS.md). `lightning.ogg` from `assets/sfx/abyss/` is in there too.
- `palm-charge`, `palm-laser`, `pulse` and `qed-lasers` contain the two Bloodbeam clips the user supplied for Arlecchino. Their license is not known, see the end of the Capitano credits.
- `robot-*` clips belong to the Landcruisers and roaming devices, the rest to Sandrone, Pulonia and Fagio. Which attack plays which clip is in `_sandrone` and `_robot` in `src/audio.js`.

## The `real-*` clips

Cut by `tools/build_sandrone_real_sfx.py` from the recording the user gave, the sound of [this video by GamingLuxe](https://www.youtube.com/watch?v=mXg5UI-KeaI). These are Genshin Impact's own sounds and belong to HoYoverse. They are not free to use like the clips above. Which move plays which one is in [her file](../../../docs/sandrone.md#her-real-sounds).
