// Going to another page, but only ever within this site. Every redirect in the Library goes through goSameSite(), so
// a link to anyone else's website is refused, whatever address or message asked for it (for example a lesson name
// sent by another device, or a changed address). Returns whether it went.

export function sameSite(url) {
  try {
    return new URL(url, location.href).origin === location.origin;
  } catch {
    return false;
  }
}

export function goSameSite(url) {
  const to = String(url);
  if (!sameSite(to)) {
    console.warn('Blocked a link to another website.');
    return false;
  }
  location.href = to;
  return true;
}
