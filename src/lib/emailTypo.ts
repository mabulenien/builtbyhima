// Catches common email typos before a code is sent (gmail.con, gmial.com, hotmial.com, icloud.co).
// Returns the corrected email, or null when it looks fine.
const COMMON = ['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com', 'icloud.com', 'live.com', 'me.com', 'msn.com', 'aol.com', 'outlook.sa', 'hotmail.co.uk', 'yahoo.co.uk', 'mail.com', 'gmx.com', 'yandex.com', 'proton.me', 'protonmail.com', 'mail.ru', 'ymail.com', 'mac.com'];

function dist(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // two letters swapped (gmial)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

export function emailTypo(email: string): string | null {
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const domain = email.slice(at + 1).toLowerCase();
  if (COMMON.includes(domain)) return null;
  let best: string | null = null;
  let bestD = 3;
  for (const c of COMMON) {
    const x = dist(domain, c);
    if (x < bestD) {
      bestD = x;
      best = c;
    }
  }
  // one or two letters off a common provider (only for short slips, never a real other domain)
  if (best && bestD <= (domain.length >= 8 ? 2 : 1)) return `${email.slice(0, at)}@${best}`;
  return null;
}
