import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  MAX_MATCHING_FEE_VND,
  PROVINCES,
  PROVINCE_CODES,
} from '../../src/modules/dating/dating.constants.js';
import { UpdateSettingsDto } from '../../src/modules/dating/dating.dto.js';
import { matchMail } from '../../src/modules/dating/dating.mail.js';

describe('Dateu dating contracts', () => {
  it('exposes the requested 63 unique Vietnamese province choices', () => {
    expect(PROVINCES).toHaveLength(63);
    expect(PROVINCE_CODES.size).toBe(63);
    expect(PROVINCES.every((province) => province.vi && province.en && province.zh)).toBe(true);
  });

  it('rejects a matching fee above the server-owned ceiling', async () => {
    const dto = plainToInstance(UpdateSettingsDto, {
      matchingFeeVnd: MAX_MATCHING_FEE_VND + 1,
      reason: 'test change',
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'matchingFeeVnd')).toBe(true);
  });

  it('renders match messages in each supported language without exposing storage URLs', () => {
    for (const locale of ['vi', 'en', 'zh']) {
      const mail = matchMail(locale, {
        nickname: 'An',
        gender: 'female',
        birthYear: 1995,
        province: 'ha-noi',
        bio: 'Hello',
        email: 'an@example.com',
      });
      expect(mail.subject).toContain('Dateu');
      expect(mail.text).toContain('an@example.com');
      expect(mail.text).not.toContain('storage.googleapis.com');
    }
  });
});
