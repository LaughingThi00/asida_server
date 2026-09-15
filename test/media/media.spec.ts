import { describe, expect, it } from 'vitest';
import { MediaService } from '../../src/modules/media/media.service.js';
type Validator = { validateMagic(bytes: Buffer, mime: string): void };
const media = new MediaService({} as never, {} as never, {} as never, {} as never);
const validate = (media as unknown as Validator).validateMagic.bind(media);
describe('media signatures', () => {
  it('accepts a PNG signature', () =>
    expect(() =>
      validate(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png'),
    ).not.toThrow());
  it('rejects SVG active content', () =>
    expect(() => validate(Buffer.from('<svg>'), 'image/svg+xml')).toThrow());
  it('rejects MIME spoofing', () =>
    expect(() => validate(Buffer.from('%PDF-'), 'image/png')).toThrow());
});
describe('media authorization and ranges', () => {
  it('does not reveal media not owned by the user', async () => {
    const users = { findOne: () => ({ lean: async () => ({ _id: 'owner' }) }) };
    const assets = { findOne: () => ({ select: () => ({ lean: async () => null }) }) };
    const service = new MediaService(assets as never, users as never, {} as never, {} as never);
    await expect(service.stream('usr_1', 'med_other', undefined, {} as never)).rejects.toThrow();
  });
  it('rejects malformed or multi-range requests before reading GCS', async () => {
    const users = { findOne: () => ({ lean: async () => ({ _id: 'owner' }) }) };
    const assets = {
      findOne: () => ({
        select: () => ({
          lean: async () => ({
            publicId: 'med_1',
            objectKey: 'key',
            contentType: 'video/mp4',
            size: 100,
          }),
        }),
      }),
    };
    const service = new MediaService(assets as never, users as never, {} as never, {} as never);
    await expect(service.stream('usr_1', 'med_1', 'bytes=0-1,4-5', {} as never)).rejects.toThrow(
      'Only one byte range',
    );
  });
});
