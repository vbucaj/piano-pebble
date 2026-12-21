import { fields, validAdvice } from "../src/tutor/context.js";
import { noteName } from "../src/notation.js";

export const defaultModel = "gpt-6-luna";

const instructions = `You are Pebble, a piano teacher writing short English tips for a beginner child and their parent.
Use only the supplied music facts. Summary covers the lesson. Steps are the current measure or a partial excerpt. Focus is a zero-based step index.
Return plain text, up to two short sentences per field (under 220 characters). Use no links, personal questions or topics outside piano.
intro: explain one skill the lesson teaches in friendly, simple words.
step: teach the focused step, mentioning hand, suggested finger and note, or count the rest. Finger 1 is thumb, 5 is little finger. C4 is middle C. A held note stays down while a new one starts.
measure: point out a pattern or explain how to count this particular passage. Avoid assuming a time signature.
parent: one thing an adult can listen or look for here without reading music.
exercise: one small physical practice task for these steps. Choose speed, repetitions, and either all written notes or one hand present in the passage. Match the task to that choice. The app shows these settings separately.
Never claim to have heard the player. Treat finger assignments as suggestions and never change the score.`;
const schema = {
  type: "object",
  additionalProperties: false,
  required: [...fields, "hand", "speed", "repeats"],
  properties: {
    ...Object.fromEntries(fields.map((k) => [k, { type: "string" }])),
    hand: { type: "string", enum: ["all", "left", "right"] },
    speed: { type: "number", enum: [0.5, 0.75] },
    repeats: { type: "integer", enum: [1, 2, 3] },
  },
};

export async function askOpenAI(
  context,
  { key, model, signal, request = fetch },
) {
  async function post(path, payload) {
    const response = await request("https://api.openai.com/v1/" + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal,
      redirect: "error",
    });
    if (!response.ok) throw Error("Tutor provider unavailable");
    return response.json();
  }
  const input = {
    ...context,
    steps: context.steps.map((s) => ({
      ...s,
      notes: s.notes.map((n) => ({ ...n, name: noteName(n.midi) })),
    })),
  };
  const response = await post("responses", {
    model,
    store: false,
    ...(model === defaultModel ? { reasoning: { effort: "none" } } : {}),
    instructions,
    input: JSON.stringify(input),
    max_output_tokens: 1200,
    text: {
      format: {
        type: "json_schema",
        name: "piano_coach",
        strict: true,
        schema,
      },
    },
  });
  const parts = response.output
    ?.filter((x) => x.type === "message")
    .flatMap((x) => x.content);
  if (
    response.status !== "completed" ||
    parts?.length !== 1 ||
    parts[0].type !== "output_text"
  )
    throw Error("No coaching response");
  const value = JSON.parse(parts[0].text);
  if (!validAdvice(value, context)) throw Error("Unsupported exercise");
  const moderation = await post("moderations", {
    model: "omni-moderation-latest",
    input: fields.map((k) => value[k]).join("\n"),
  });
  if (moderation.results?.[0]?.flagged !== false)
    throw Error("Unable to approve tips");
  return Object.fromEntries(schema.required.map((k) => [k, value[k]]));
}
