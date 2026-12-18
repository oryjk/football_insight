export function buildLongquanUrl(baseUrl: string, code?: string): string {
  return `${baseUrl}?app=football${code ? `&ticket=${encodeURIComponent(code)}` : ''}`
}

export async function resolveLongquanUrl(
  baseUrl: string,
  loggedIn: boolean,
  createCode: () => Promise<{ code: string }>,
): Promise<string> {
  if (!loggedIn) return buildLongquanUrl(baseUrl)
  try {
    return buildLongquanUrl(baseUrl, (await createCode()).code)
  } catch {
    return buildLongquanUrl(baseUrl)
  }
}
