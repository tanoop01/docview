import dns from 'dns';
import ipaddr from 'ipaddr.js';
import { URL } from 'url';

/**
 * Validates that a target URL is public, uses HTTP/HTTPS, and does NOT resolve
 * to private IP ranges, localhost, link-local, or cloud metadata endpoints.
 */
export async function validateSafeUrl(rawUrl: string): Promise<{ isSafe: boolean; reason?: string; resolvedIp?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { isSafe: false, reason: 'Invalid URL format' };
  }

  // Enforce HTTP / HTTPS
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { isSafe: false, reason: `Unsupported protocol: ${parsed.protocol}. Only http and https are permitted.` };
  }

  const hostname = parsed.hostname;

  // Reject raw localhost names
  if (
    hostname.toLowerCase() === 'localhost' ||
    hostname.toLowerCase() === 'localhost.localdomain' ||
    hostname.endsWith('.localhost')
  ) {
    return { isSafe: false, reason: 'Access to localhost is prohibited' };
  }

  try {
    // Resolve DNS lookup for all addresses (IPv4 & IPv6)
    const addresses = await dns.promises.lookup(hostname, { all: true });

    if (!addresses || addresses.length === 0) {
      return { isSafe: false, reason: 'Unable to resolve hostname' };
    }

    for (const record of addresses) {
      const ipStr = record.address;
      if (!ipaddr.isValid(ipStr)) {
        return { isSafe: false, reason: `Invalid IP resolved: ${ipStr}` };
      }

      const addr = ipaddr.parse(ipStr);
      const range = addr.range();

      // Check forbidden ranges: loopback, private RFC1918, linkLocal, carrierGradeNat, uniqueLocal, multicast, reserved
      const forbiddenRanges = [
        'loopback',
        'private',
        'linkLocal',
        'carrierGradeNat',
        'uniqueLocal',
        'multicast',
        'reserved',
        'broadcast',
      ];

      if (forbiddenRanges.includes(range)) {
        return {
          isSafe: false,
          reason: `Access to private or restricted network address (${ipStr} - ${range}) is forbidden`,
          resolvedIp: ipStr,
        };
      }

      // Explicit Cloud Metadata check (169.254.169.254)
      if (ipStr === '169.254.169.254' || ipStr === '169.254.170.2') {
        return { isSafe: false, reason: 'Access to cloud metadata endpoints is forbidden', resolvedIp: ipStr };
      }
    }

    return { isSafe: true, resolvedIp: addresses[0].address };
  } catch (err: any) {
    return { isSafe: false, reason: `DNS lookup failed for ${hostname}: ${err?.message || err}` };
  }
}
