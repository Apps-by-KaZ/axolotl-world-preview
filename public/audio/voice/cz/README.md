# Dabing axolotla (čeština)

Sem můžete nahrát opravdové hlasové nahrávky (`.mp3` nebo `.wav`) podle klíčů v `src/audio/AudioManager.ts`:

- `greet.mp3` — pozdrav při spuštění
- `hatch.mp3` — radost při vylíhnutí z vajíčka
- `happy.mp3` — veselé zachichotání
- `eat_worm.mp3`, `eat_melon.mp3`, `eat_banana.mp3` — mňam při krmení
- `bath_soap.mp3`, `bath_shower.mp3` — koupání a bublinky
- `sleep_night.mp3`, `wake_morning.mp3` — dobrou noc / dobré ráno
- `hug.mp3`, `plushie.mp3` — objetí a hraní s plyšáčkem
- `sing_1.mp3` až `sing_5.mp3` — zpívání v hodině zpívánek

Poté stačí v `src/audio/AudioManager.ts` přepnout příslušný klíč na `available: true` a hra okamžitě použije originální dabing bez přepisování kódu.
