// Guardas SSRF para import_url (parcial). Pendiente de integrar con un fetch seguro:
// solo https, resolver DNS y validar TODAS las IPs, máx. 3 redirecciones revalidadas, timeout 8 s,
// tope 1 MB, solo text/html. Luego extract-jsonld.ts (Recipe) antes de llamar a Claude.

/** true si la IP (v4 o v6) es privada, loopback, link-local o reservada. */
export function isPrivateIp(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v.includes(':')) {
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb')) return true; // fe80::/10
    if (v.startsWith('fc') || v.startsWith('fd')) return true; // fc00::/7
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPrivateIp(mapped[1]) : false;
  }
  const p = v.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true; // inválida => rechazar
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

// TODO: export async function safeFetchHtml(url: string): Promise<string>
