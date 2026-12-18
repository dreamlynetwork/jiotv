import net from "node:net";

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  if (net.isIPv4(clean)) return isPrivateOrReservedIpv4(clean);
  if (net.isIPv6(clean)) {
    if (clean === "::" || clean === "::1") return true;
    if (clean.startsWith("::ffff:")) {
      const v4 = clean.slice(7);
      if (net.isIPv4(v4)) return isPrivateOrReservedIpv4(v4);
    }
    if (/^(fc|fd|fe[89ab])[0-9a-f]/i.test(clean)) return true; // ULA / link-local
    return false;
  }
  return false;
}

/**
 * Validates that a user-supplied URL (e.g. XMLTV guide URL) is public http(s) and does not target
 * loopback, link-local metadata, or private RFC1918/ULA addresses.
 */
export function assertSafeExternalUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new Error("Invalid URL");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error("URL must start with http:// or https://");
  }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateOrReservedIp(host)
  ) {
    throw new Error("Refusing private, loopback, or link-local URL");
  }
  return u;
}
