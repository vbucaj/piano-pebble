import { noteName } from "../notation.js";
import { fingers } from "../lessons.js";
const name = (m) => (m === 60 ? "middle C" : noteName(m));
const beats = (n) => n + " beat" + (n === 1 ? "" : "s");
const list = (items) => new Intl.ListFormat("en").format(items);
function lessonGoal(s) {
  const names =
    s.pitches.length <= 5
      ? list(s.pitches.map(name))
      : name(s.pitches[0]) + " through " + name(s.pitches.at(-1));
  if (s.changes && s.pitches.length === 1)
    return (
      "One key, different fingers! Keep your eyes on " +
      names +
      " and change fingers when the number changes."
    );
  if (s.sustained)
    return "Practice keeping one key down while other notes move. Look for the arrow next to a note that keeps ringing.";
  if (s.left && s.right)
    return (
      "Watch the colors to see when each hand joins in. Teal is for your left hand and purple is for your right." +
      (s.together ? " Listen for notes that sound together." : "")
    );
  if (s.together)
    return "Make two or more keys sound like one big sound. Get your fingertips ready before pressing them together.";
  if (s.rests)
    return "Play the notes and count through the quiet spaces. A rest gives your hands a break while the beat keeps going.";
  return (
    "Use your " +
    (s.left ? "left" : "right") +
    " hand for " +
    names +
    ". Listen to the tune once, then trace the moves on the keys without pressing."
  );
}
function stepGuide({ notes, beats: b }) {
  if (!notes.length)
    return (
      "Lift your fingers. This quiet space is a rest. Keep counting for " +
      beats(b) +
      " before you play again."
    );
  const actions = notes.map(
    (n) =>
      (n.held ? "Keep " : "Put ") +
      "your " +
      n.hand +
      " " +
      fingers[n.finger - 1] +
      " on " +
      name(n.midi) +
      ".",
  );
  return (
    actions.join(" ") +
    (notes.length > 1 && notes.every((n) => !n.held)
      ? " Press together."
      : "") +
    " Hold for " +
    beats(b) +
    "."
  );
}
export function localAdvice(ctx) {
  const { summary, steps, focus } = ctx;
  const notes = steps.flatMap((s) => s.notes);
  const twoHands = new Set(notes.map((n) => n.hand)).size === 2;
  const held = notes.some((n) => n.held),
    chord = steps.some((s) => s.notes.length > 1);
  const rest = steps.some((s) => !s.notes.length);
  const switchFinger = steps.some((s, i) =>
    s.notes.some((n) =>
      steps[i - 1]?.notes.some(
        (p) => p.midi === n.midi && p.finger !== n.finger,
      ),
    ),
  );
  const longest = Math.max(...steps.map((s) => s.beats));
  const repeated = steps.some((s, i) =>
    s.notes.some(
      (n) => !n.held && steps[i - 1]?.notes.some((p) => p.midi === n.midi),
    ),
  );
  let parent =
    "Tap a steady beat together. Listen for an even pace when the fingers move from one key to the next.";
  let exercise =
    "Tap the rhythm on your knees first. Then copy the fingers on the piano.";
  if (held) {
    parent =
      "Look for one finger staying down while the other fingers move. Listen for one long sound under the new notes.";
    exercise =
      "Keep your finger down when the same key stays colored. Listen for its sound under the next note.";
  } else if (switchFinger) {
    parent =
      "Listen for the same sound while the finger number changes. Check that the hand stays relaxed.";
    exercise = "Say each finger number out loud before you press the key.";
  } else if (chord) {
    parent =
      "Listen for a single start to the sound. If you hear the notes one after another, try resting the fingertips on the keys first.";
    exercise =
      "Rest your fingers on the colored keys. Press together, then release together.";
  } else if (rest) {
    parent =
      "Count out loud through the rests so the next note comes in on time.";
    exercise =
      "Tap the beat with your foot. Keep tapping even when your hands are quiet.";
  } else if (repeated) {
    parent =
      "Listen for a fresh sound each time the same key lights up. The key needs to come back up between taps.";
    exercise =
      "Notice when a key repeats. Lift your finger just enough to let the key come back up.";
  } else if (longest > 1) {
    parent =
      "Count the longest note out loud for " +
      beats(longest) +
      ". Check that it lasts until the next beat.";
    exercise =
      "Count to " +
      longest +
      " as you hold the longest note. Let go when the next beat starts.";
  }
  if (!notes.length) {
    parent =
      "Keep a steady count through this quiet passage. See if your child can wait until the silence ends.";
    exercise =
      "No keys this time. Count along with the moving beat, keeping your fingers off the keys.";
  }
  const isolate = twoHands && !held;
  if (isolate)
    exercise =
      "Try just your left hand first. Count through any quiet beats. Then bring both hands together in the lesson.";
  const rhythm = steps.map((s) =>
    s.notes.length
      ? s.notes.every((n) => n.held)
        ? "hold"
        : s.notes.map((n) => (n.held ? "hold " : "") + name(n.midi)).join(" + ")
      : "rest",
  );
  const measure =
    steps.length <= 8 && notes.length <= 12
      ? rhythm.join(" → ") +
        ". " +
        (chord
          ? "Notes joined by a plus sign sound together."
          : "Count " +
            beats(+steps.reduce((a, s) => a + s.beats, 0).toFixed(3)) +
            " in this part.")
      : "Follow one group of colored keys at a time. Keep counting through longer notes and any quiet beats.";
  return {
    intro: lessonGoal(summary),
    step: stepGuide(steps[focus]),
    measure,
    parent,
    exercise,
    hand: isolate ? "left" : "all",
    speed: 0.5,
    repeats: 2,
  };
}
