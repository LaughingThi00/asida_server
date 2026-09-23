export function parseTrustProxy(value: string): false | string[] {
  const normalized = value.trim();
  if (normalized === 'false') return false;
  if (/^\d+$/.test(normalized)) {
    throw new Error(
      'TRUST_PROXY no longer accepts hop counts; configure explicit trusted proxy IPs or CIDRs',
    );
  }

  const proxies = normalized
    .split(',')
    .map((proxy) => proxy.trim())
    .filter(Boolean);
  if (proxies.length === 0) {
    throw new Error('TRUST_PROXY must be false or a comma-separated list of trusted IPs or CIDRs');
  }
  return proxies;
}
