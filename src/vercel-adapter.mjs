import { BreakwaterEngine } from "../src/engine.mjs";
import { handleApiRequest, SECURITY_HEADERS } from "../src/routes.mjs";

const engine = new BreakwaterEngine();

export function createVercelRoute(fixedPathname) {
  return async function handler(req, res) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    if (req.method === "OPTIONS") return res.status(204).end();

    const { status, data } = await handleApiRequest({
      method: req.method,
      pathname: fixedPathname,
      rawBody: req.body,
      engine
    });
    return res.status(status).json(data);
  };
}
