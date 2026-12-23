# Piano Pebble working agreements

## Branches

- Start each independent feature from the latest `origin/main`. Keep unrelated changes off existing branches and pull requests.
- Use `feature/<short-kebab-case-description>` for features, for example `feature/piano-photo-match`. Never use the `codex/` prefix.
- When publishing a branch, use the same name locally and on `origin` and set the upstream. Leave merging into `main` to a separate request.

## Lesson piano

- Keep the standard piano as the default. Photo matching is optional and belongs in Practice settings.
- Preserve note positions, finger guidance and playback when changing the piano's appearance.

## Physical motion

- Respect the physical constraints of objects in every pose and throughout transitions. Keep connected parts together, preserve their proportions, and account for joint limits and contact with other objects.
- For piano hands, move the wrist and palm with the fingers. Release before shifting, keep held fingertips planted, and curl or spread fingers only within their reach. If a chord cannot be shown physically, keep the notes and finger numbers visible without stretching the hand.
- Check intermediate frames as well as endpoints, including large jumps, held chords, black keys and photo-matched keyboards.
