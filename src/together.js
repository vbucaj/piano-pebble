// Use the score's measure boundaries, including pickups and uneven scans.
// The end is exclusive, just like Array.slice and the audio player's count.
export function passage(song, pos) {
  const bar = song[pos].bar;
  let first = pos,
    end = pos + 1;
  while (first && song[first - 1].bar === bar) first--;
  while (end < song.length && song[end].bar === bar) end++;
  return { first, end, bar, ...promptFor(song.slice(first, end)) };
}

function promptFor(part) {
  const notes = part.flatMap((step) => step.keys);
  if (!notes.length)
    return {
      question: "Shall we tap the beat while the piano is quiet?",
      listen:
        "Keep tapping through the silence. Leave the keys up until the next part.",
    };
  if (notes.some((key) => key.held))
    return {
      question: "Can you spot the finger that stays down?",
      listen:
        "Follow the key that stays lit. Let its sound ring until the color goes away.",
    };
  if (part.some((step) => !step.keys.length))
    return {
      question: "Can you hear where the music takes a breath?",
      listen:
        "Tap a steady beat, even in the quiet spots. Listen for the next note to come back in time.",
    };
  if (part.some((step) => step.keys.length > 1))
    return {
      question: "Can we make these keys sound like one big sound?",
      listen:
        "Listen for the notes to start together. Try resting the fingers on the keys before pressing.",
    };
  if (
    notes.some(
      (key, i) => notes[i - 1]?.m === key.m && notes[i - 1].f !== key.f,
    )
  )
    return {
      question: "Which finger takes over on the same key?",
      listen:
        "Listen for the same sound as the finger changes. Give the key time to come back up.",
    };
  const longest = Math.max(...part.map((step) => step.b));
  if (longest > 1 && Number.isInteger(longest)) {
    const varied = part.some((step) => step.b < longest);
    return {
      question: varied
        ? "Which sound lasts the longest?"
        : "Can we count the beats together?",
      listen:
        "Count " +
        longest +
        " steady beats for " +
        (varied ? "the longest sound." : "each sound."),
    };
  }
  if (notes.some((key, i) => notes[i - 1]?.m === key.m))
    return {
      question: "Can you hear the same key playing again?",
      listen:
        "Listen for a clear new sound each time. The key needs to lift a little between taps.",
    };
  if (notes.length === 1)
    return {
      question: "Can you find the matching key on your piano?",
      listen:
        "Let your child find the key. Play it once together and compare the sounds.",
    };
  return {
    question: "Does the tune go up or down at first?",
    listen:
      "The second sound is " +
      (notes[1].m > notes[0].m ? "higher" : "lower") +
      " than the first. Trace the tune in the air with your hand.",
  };
}
