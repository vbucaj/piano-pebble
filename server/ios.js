// Only the bundled iOS client gets a cross-origin exception. This controls
// browser access. It cannot authenticate an app or protect a public API.
const origin = "capacitor://localhost";
export function checkOrigin(
  req,
  res,
  allowIOS = process.env.PIANO_IOS_API === "on",
) {
  if (req.headers.origin === origin) {
    if (!allowIOS) {
      res.writeHead(403);
      res.end();
      return false;
    }
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Origin", origin);
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, If-Match, X-Page-Width, X-Page-Height, X-Page-Encoding",
      });
      res.end();
      return false;
    }
    return true;
  }
  const site = req.headers["sec-fetch-site"];
  if (req.method === "POST" && site && site !== "same-origin") {
    res.writeHead(403, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end("{}");
    return false;
  }
  return true;
}
