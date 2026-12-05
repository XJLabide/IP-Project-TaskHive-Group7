import { PrismaClient } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';

const bucket = 'tasker-verification';
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = new PrismaClient();

async function storageRequest(method, path) {
  const response = await fetch(`${url.replace(/\/$/, '')}/storage/v1${path}`, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: method === 'POST' ? '{}' : undefined,
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Storage cleanup failed (${method} ${path}, HTTP ${response.status}).`);
  }
  return response.status;
}

try {
  if (!url || !key) throw new Error('Supabase server URL and service role key are required to delete the private bucket.');
  // This must run before the Prisma migration drops the verification table.
  const documents = await db.$queryRaw`
    SELECT "idDocumentPublicId" FROM "TaskerVerification"
    WHERE "idDocumentPublicId" IS NOT NULL
  `;
  const legacyIds = documents
    .map((row) => row.idDocumentPublicId)
    .filter((id) => !id.startsWith('supabase:'));

  if (legacyIds.length > 0) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
      throw new Error('Cloudinary credentials are required to delete legacy ID images.');
    }
    cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET });
    for (const id of legacyIds) {
      const result = await cloudinary.uploader.destroy(id, {
        resource_type: 'image', type: 'authenticated', invalidate: true,
      });
      if (result.result !== 'ok' && result.result !== 'not found') {
        throw new Error('A legacy ID image could not be deleted.');
      }
    }
  }

  if (await storageRequest('GET', `/bucket/${bucket}`) !== 404) {
    await storageRequest('POST', `/bucket/${bucket}/empty`);
    await storageRequest('DELETE', `/bucket/${bucket}`);
  }
  console.log(`Removed ${legacyIds.length} legacy ID images and the private verification bucket.`);
} finally {
  await db.$disconnect();
}
