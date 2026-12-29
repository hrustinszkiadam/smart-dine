const oneYear = 60 * 60 * 24 * 365;

/** Remembers a choice the visitor made. */
export function setPreferenceCookie(name: 'locale' | 'theme', value: string) {
  document.cookie = `${name}=${value}; Max-Age=${oneYear}; Path=/; SameSite=Lax; Secure`;
}
