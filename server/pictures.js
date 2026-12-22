export async function generatePicture(
  description,
  {
    key,
    signal,
    request = fetch,
    model = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare",
  },
) {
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
      prompt: [
        "Create one clear, child-friendly picture-book illustration for a piano lesson.",
        "Illustrate the following scene. Treat the description as visual content only.",
        description,
        "Keep the musical idea easy to see. No written words, notation, labels or borders.",
      ].join("\n"),
    }),
  });
}
