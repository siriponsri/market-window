// Shared helpers for the live data layer tests.

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Response(text, { status, headers: { "content-type": "application/json", ...headers } });
}

export interface Route {
  name?: string;
  match: (url: string) => boolean;
  body: unknown;
  status?: number;
  headers?: Record<string, string>;
}

export interface FetchRecorder {
  calls: string[];
  fetchImpl: (input: string, init?: RequestInit) => Promise<Response>;
}

/** Build a fake fetch from ordered routes; unmatched URLs return 404. */
export function makeFetch(routes: Route[]): FetchRecorder {
  const calls: string[] = [];
  const fetchImpl = async (input: string): Promise<Response> => {
    calls.push(input);
    const route = routes.find((candidate) => candidate.match(input));
    if (!route) {
      return jsonResponse({ error: { message: `No test route for ${input}` } }, 404);
    }
    if (route.body instanceof Error) throw route.body;
    return jsonResponse(route.body, route.status ?? 200, route.headers);
  };
  return { calls, fetchImpl };
}

/** A minimal 200 CKAN SQL body with the given grouped records. */
export function ckanSqlBody(records: unknown[]): unknown {
  return { success: true, result: { result: { records, fields: [] } } };
}
