import type { UtmParams } from './utm';

type DraftInputs = {
  kind: string;
  targetUrl?: string;
  utm?: UtmParams;
  expiresAt?: string;
  payload?: Record<string, unknown>;
};

// The same projection applies to reads and writes. Older drafts contain
// *all* modes, including Wi-Fi credentials, even when another mode is active.
export function draftContent({ kind, targetUrl, utm, expiresAt, payload }: DraftInputs) {
  switch (kind) {
    case 'url':
      return { kind, targetUrl, utm, expiresAt };
    case 'text':
    case 'vcard':
    case 'event':
    case 'email':
    case 'sms':
    case 'geo':
      return { kind, payload: { [kind]: payload?.[kind] } };
    case 'wifi':
      return { kind };
    default:
      return { kind: 'url' };
  }
}
