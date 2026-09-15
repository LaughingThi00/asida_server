import { randomBytes } from 'node:crypto';
export const publicId = (prefix: string): string =>
  `${prefix}_${randomBytes(16).toString('base64url')}`;
