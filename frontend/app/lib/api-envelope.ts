// In Dec 2026 the auth and lookup endpoints started answering like the rest
// of the API: { success, data, error }. Before, they answered the data
// itself. Reads either, so the app works with the server before and after.
export function apiData<T>(body: unknown): T {
  if (
    body &&
    typeof body === "object" &&
    "success" in body &&
    "data" in body &&
    (body as { success: unknown }).success === true
  ) {
    return (body as { data: T }).data;
  }
  return body as T;
}
