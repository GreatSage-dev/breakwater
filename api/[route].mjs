import { BreakwaterEngine } from "../src/engine.mjs";
import { handleApiRequest, SECURITY_HEADERS } from "../src/routes.mjs";

const engine = new BreakwaterEngine();

export default async function handler(req, res) {
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url || "/", "http://localhost");
  const { status, data } = await handleApiRequest({
    method: req.method,
    pathname: url.pathname,
    rawBody: req.body,
    engine
  });
  return res.status(status).json(data);
}
