import { isIP } from 'node:net';

export function parseTrustProxy(value: string): false | string[] {
  const normalized = value.trim();
  if (normalized === 'false') return false;
  if (/^\d+$/.test(normalized)) {
    throw new Error(
      'TRUST_PROXY no longer accepts hop counts; configure explicit trusted proxy IPs or CIDRs',
    );
  }

  const proxies = normalized.split(',').map((proxy) => proxy.trim());
  for (const proxy of proxies) {
    const [address = '', prefix, ...extra] = proxy.split('/');
    const family = isIP(address);
    if (
      family === 0 ||
      extra.length > 0 ||
      (prefix !== undefined &&
        (!/^[1-9]\d*$/.test(prefix) || Number(prefix) > (family === 4 ? 32 : 128)))
    ) {
      throw new Error('TRUST_PROXY must be false or a list of explicit trusted IPs or CIDRs');
    }
  }
  return proxies;
}
