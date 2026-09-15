import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { RuntimeConfigSchema } from '../src/modules/config-manager/config.schema.js';
if (existsSync('.env')) process.loadEnvFile('.env');
const oldRaw = process.env.OLD_CONFIG_MASTER_KEY;
const nextRaw = process.env.CONFIG_MASTER_KEY;
const uri = process.env.MONGODB_URI;
if (!oldRaw || !nextRaw || !uri)
  throw new Error('OLD_CONFIG_MASTER_KEY, CONFIG_MASTER_KEY and MONGODB_URI are required');
if (oldRaw === nextRaw) throw new Error('Old and new master keys must differ');
const oldKey = createHash('sha256').update(oldRaw).digest();
const nextKey = createHash('sha256').update(nextRaw).digest();
await mongoose.connect(uri);
const Config = mongoose.model('RuntimeConfigRotation', RuntimeConfigSchema, 'runtime_config');
try {
  await mongoose.connection.transaction(async (session) => {
    const rows = await Config.find({ encrypted: true })
      .select('+value +iv +authTag')
      .session(session);
    for (const row of rows) {
      const decipher = createDecipheriv('aes-256-gcm', oldKey, Buffer.from(row.iv!, 'base64'));
      decipher.setAuthTag(Buffer.from(row.authTag!, 'base64'));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(row.value, 'base64')),
        decipher.final(),
      ]);
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', nextKey, iv);
      const value = Buffer.concat([cipher.update(plaintext), cipher.final()]).toString('base64');
      row.value = value;
      row.iv = iv.toString('base64');
      row.authTag = cipher.getAuthTag().toString('base64');
      row.keyVersion = (row.keyVersion ?? 1) + 1;
      row.version = (row.version ?? 1) + 1;
      await row.save({ session });
    }
  });
  console.log('Encrypted configuration key rotation completed transactionally.');
} finally {
  await mongoose.disconnect();
}
