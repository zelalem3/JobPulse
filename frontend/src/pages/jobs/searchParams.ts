export function parseArraySearchParam(value: string | null): string[] {
  if (!value) return [];

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function applySearchParamUpdates(
  current: URLSearchParams,
  updates: Record<string, string | null>,
): URLSearchParams {
  const next = new URLSearchParams(current);

  Object.entries(updates).forEach(([key, value]) => {
    if (value === null || value === "") {
      next.delete(key);
    } else {
      next.set(key, value);
    }
  });

  return next;
}
