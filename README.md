# Zhelezno

A free gym tracker with 3D exercises, made as a Telegram Mini App. The interface is in Russian.

- 674 exercises with a live 3D figure: turn it, zoom it, tap a muscle
- Ready programs and your own ones
- Rest timer, timed sets, personal records, progress charts
- No ads, no subscriptions, no sign-up. Workouts are kept on the phone, inside Telegram also in the user's own CloudStorage

## Commands

- `npm run dev` starts the app
- `npm run phone` does the same and also opens it to phones on the same Wi-Fi
- `npm test` checks the logic
- `npm run test:e2e` checks every screen in Chrome (the Telegram checks load `telegram-web-app.js`)
- `npm run build` builds into `dist`

A push to `main` publishes the app to GitHub Pages.

## Layout

- `src/core`: workout, rest, program, records and the cloud copy. No interface, covered by tests.
- `src/data`: exercises, guides and ready programs.
- `src/screens`, `src/ui`: screens and shared parts.
- `src/telegram.ts`, `src/sync.ts`: everything that depends on Telegram.
- `src/player`: TalktoFit code that draws the 3D figure, shown by `src/ui/Figure.tsx`.
- `bot`: texts for the bot.

To add an exercise, add a line to `src/data/exercises.tsv`, run
`node scripts/assets.mjs <catalog.json> <data folder>` on the set from [gymapp](https://github.com/gaurav4123/gymapp) with the female files of TalktoFit added, then `npm run posters`. The same script rebuilds the muscle map (`scripts/body.mjs`), which joins the muscles marked in all the exercises.

## Credits

3D models and the code that shows them come from [TalktoFit](https://github.com/cihataykas/talktofit-3d-exercises), machines from [gym3d](https://github.com/devteamdrew/gym3d), some of the technique notes from [gymapp](https://github.com/gaurav4123/gymapp). All under MIT, licence texts are in `public/licenses`.

Exercise models are from TalktoFit commit `61230a8` (28 December 2026). `windshield-wipers` is not in that set, it comes from gymapp and has only the male figure.

The app gives general information and does not replace a doctor or a coach.
