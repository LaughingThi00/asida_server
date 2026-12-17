import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import mongoose from 'mongoose';

// Same behaviour as the reference server's `yarn seed:config`:
// every non-empty key in .env (except the env-only keys) is upserted into the `configs`
// collection, encrypted as `ENC:` + base64(iv | ciphertext | tag) with AES-256-GCM
// keyed by sha256(APP_ENCRYPT_SECRET). Without the secret, values are stored as plaintext.
const envPath = join(process.cwd(), '.env');
const ENC_PREFIX = 'ENC:';
const ENV_ONLY_KEYS = new Set(['MONGODB_URI', 'APP_ENCRYPT_SECRET', 'PORT']);

const configSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, required: true },
    value: { type: String, required: true },
    description: { type: String, default: '' },
  },
  { timestamps: true, collection: 'configs' },
);
const ConfigModel = mongoose.models.ConfigEntry ?? mongoose.model('ConfigEntry', configSchema);

function encryptText(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const key = createHash('sha256').update(secret, 'utf8').digest();
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString('base64');
}

async function main() {
  let fileEnv: Record<string, string>;
  try {
    fileEnv = parseEnv(readFileSync(envPath, 'utf8')) as Record<string, string>;
  } catch (err) {
    throw new Error(
      `Cannot read or parse .env at ${envPath}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  const mongoUri = fileEnv.MONGODB_URI || process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is required in .env (or process env for this script).');
  const secret = fileEnv.APP_ENCRYPT_SECRET || process.env.APP_ENCRYPT_SECRET;
  await mongoose.connect(mongoUri);
  let count = 0;
  for (const [key, raw] of Object.entries(fileEnv)) {
    if (!raw || ENV_ONLY_KEYS.has(key)) continue;
    const value = secret ? `${ENC_PREFIX}${encryptText(raw, secret)}` : raw;
    await ConfigModel.findOneAndUpdate(
      { key },
      { value, description: `Seeded from .env key ${key}` },
      { upsert: true, returnDocument: 'after' },
    ).exec();
    count += 1;
  }
  await mongoose.disconnect();
  console.log(`Seeded ${count} env entries into configs collection.`);
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
