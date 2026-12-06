import { boot, route } from "../server.mjs";
import { posthog } from "../posthog.mjs";

let booted = false;

export default async function handler(req, res) {
  try {
    if (!booted) {
      await boot();
      booted = true;
    }
    await route(req, res);
  } catch (e) {
    posthog?.captureException(e);
    res.writeHead(e.status ?? 500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: e.message }));
  } finally {
    if (posthog) await posthog.flush().catch(() => {});
  }
}
