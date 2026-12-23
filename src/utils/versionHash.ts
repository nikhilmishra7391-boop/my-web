/**
 * Generates deterministic safe alphanumeric IDs for version-based download accounting.
 * Uses Web Crypto SHA-256 so editing the document produces a brand new versionId,
 * while exporting or refreshing the exact unchanged state reuses the same versionId.
 */
export async function sha256ShortHex(input: string, length = 24): Promise<string> {
  const data = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(hashBuffer);
    let hex = '';
    for (let i = 0; i < bytes.length; i += 1) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex.slice(0, length);
  }
  // Safe deterministic fallback if subtle crypto is unavailable in an older context
  let h1 = 0xdeadbeef ^ data.length;
  let h2 = 0x41c6ce57 ^ data.length;
  for (let i = 0; i < data.length; i += 1) {
    const ch = data[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.slice(0, length);
}

export async function createDocumentFingerprint(file: File): Promise<string> {
  const base = `${file.name}|${file.size}|${file.lastModified}|${file.type}`;
  const hex = await sha256ShortHex(base, 24);
  return `doc_${hex}`;
}

export async function createVersionFingerprint(
  documentId: string,
  statePayload: unknown
): Promise<string> {
  const serialized = JSON.stringify(statePayload);
  const hex = await sha256ShortHex(`${documentId}|${serialized}`, 24);
  return `ver_${hex}`;
}
