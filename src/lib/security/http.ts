import "server-only";

export function jsonError(status: number, message: string, extra?: Record<string, unknown>, headers?: HeadersInit) {
  return Response.json({ error: { message, ...extra } }, { status, headers });
}

export function rateLimited(retryAfterSeconds: number, message = "Too many requests. Please wait and try again.") {
  return jsonError(429, message, { retryAfterSeconds }, { "Retry-After": String(retryAfterSeconds) });
}

/** Read and parse a JSON body with a size cap. */
export async function readJson(request: Request, maxBytes = 20_000): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new RequestError(413, "Request body too large");
  try {
    return JSON.parse(text);
  } catch {
    throw new RequestError(400, "Request body must be valid JSON");
  }
}

export class RequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
