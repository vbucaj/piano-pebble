// Only curated visual metaphors reach the image provider. No lesson, conversation,
// prompt from the user, or profile data is interpolated into these scenes.
const scenes = {
  steadyBeat: [
    "A steady beat",
    "Step from stone to stone at the same pace.",
    "marching along an evenly spaced row of stepping stones across a sparkling stream",
  ],
  rest: [
    "Count the silence",
    "Pause for the rest while the beat keeps moving.",
    "sitting quietly on a stone while a row of evenly spaced leaves floats past on a brook",
  ],
  legato: [
    "One flowing line",
    "Connect the notes like a ribbon flowing through the air.",
    "gliding gracefully with a flowing ribbon in one unbroken arc across the sky",
  ],
  staccato: [
    "Light, short hops",
    "Release each note like a little hop.",
    "bouncing lightly from one lily pad to the next, with separate little splashes",
  ],
  slowPractice: [
    "Small steps",
    "Play one small group slowly before adding the next.",
    "walking slowly alongside a friendly tortoise on a garden path",
  ],
  fingering: [
    "A path for your fingers",
    "Plan where each finger will land, like stepping along a path.",
    "following a winding path of separate purple and teal stepping stones toward a sunny clearing",
  ],
  together: [
    "Play together",
    "Bring the sounds together like birds landing at the same moment.",
    "landing on a branch at exactly the same time as two little blue birds",
  ],
  highLow: [
    "High and low",
    "Follow the tune up and down like a bird in flight.",
    "flying over rolling hills with a curving dotted flight path that rises and falls",
  ],
  crescendo: [
    "Growing louder",
    "Let the sound grow like a wave getting bigger.",
    "watching a tiny ripple swell into a big curling wave from a sunny beach",
  ],
  soft: [
    "A gentle touch",
    "Play as softly as a floating feather.",
    "watching a delicate feather drift down onto a cushion of moss",
  ],
  sustain: [
    "Let it ring",
    "Hold the key while the sound spreads out like ripples.",
    "watching one drop make expanding rings in a still pond",
  ],
};
export const sceneIds = Object.keys(scenes);
export function sceneFor(id, context) {
  const notes = context.steps[context.focus].notes;
  if (!sceneIds.includes(id))
    id = !notes.length
      ? "rest"
      : notes.some((n) => n.held)
        ? "sustain"
        : notes.length > 1
          ? "together"
          : "steadyBeat";
  const [title, caption] = scenes[id];
  return { id, title, caption };
}
export async function generatePicture(
  id,
  {
    key,
    signal,
    request = fetch,
    model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare",
  },
) {
  if (!sceneIds.includes(id)) throw Error("Unknown scene");
  return request("https://api.openai.com/v1/images/generations", {
    method: "POST",
    redirect: "error",
    signal,
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      n: 1,
      size: "1536x1024",
      quality: "low",
      output_format: "png",
      prompt:
        "Make one joyful, easy-to-read children's picture-book illustration. A round yellow songbird with rosy cheeks and lavender headphones is " +
        scenes[id][2] +
        ". Warm gouache, rich purple and teal accents, soft cream paper texture, simple landscape composition with a clear focal point. No words, letters, numerals, music notation, instruments, humans or borders.",
    }),
  });
}
