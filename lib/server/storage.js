// File storage: a private Vercel Blob store when the site runs on Vercel (BLOB_STORE_ID
// or BLOB_READ_WRITE_TOKEN is set), otherwise Cloudflare R2 or any S3-compatible service.
// The app keeps its three "buckets" (media, zema, library); they become folders in one
// store. Uploads and downloads go straight between the phone and the store through
// short-lived signed links, after the rules below (ported from the Supabase storage
// policies) allow them.
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { issueSignedToken, presignUrl, del } from '@vercel/blob';
import { prisma } from './prisma';
import { ApiError, notAllowed } from './errors';

const MB = 1024 * 1024;
const BUCKETS = {
  media: { max: 50 * MB, mime: ['audio/*', 'video/*', 'image/*', 'application/pdf'] },
  zema: { max: 50 * MB, mime: ['audio/*', 'image/jpeg', 'image/png', 'image/webp', 'application/pdf'] },
  library: {
    max: 50 * MB,
    mime: [
      'application/pdf', 'application/epub+zip', 'audio/*', 'video/mp4', 'image/jpeg', 'image/png', 'image/webp',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain', 'application/zip',
    ],
  },
};

let client;
function s3() {
  if (client) return client;
  const endpoint =
    process.env.S3_ENDPOINT ||
    (process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : null);
  if (!endpoint || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_BUCKET)
    throw new ApiError('File storage is not set up (R2_ACCOUNT_ID, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET)', 500);
  client = new S3Client({
    region: process.env.S3_REGION || 'auto',
    endpoint,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
  });
  return client;
}

function cleanPath(bucket, path) {
  if (!BUCKETS[bucket]) throw new ApiError(`Bucket not found: ${bucket}`, 404);
  const p = String(path || '').replace(/^\/+/, '');
  if (!p || p.includes('..') || p.length > 500) throw new ApiError('Invalid file path', 400);
  return p;
}
const key = (bucket, path) => `${bucket}/${path}`;
const useBlob = () => !!(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);

// Vercel Blob (private store): a signed link for one operation on one file
async function blobLink(operation, pathname, seconds, extra = {}) {
  const validUntil = Date.now() + seconds * 1000;
  const token = await issueSignedToken({ pathname, operations: [operation], validUntil, ...extra });
  const { presignedUrl } = await presignUrl(token, { operation, pathname, access: 'private', validUntil, ...extra });
  return presignedUrl;
}
const seg = (path) => path.split('/');

async function canRead(ctx, bucket, path) {
  if (!ctx.uid) {
    // the member app: zema, library and the pictures of posts, announcements and gatherings
    if (bucket !== 'media') return true;
    return ['posts', 'covers', 'answers', 'questions', 'announcements', 'gatherings'].includes(path.split('/')[0]);
  }
  if (bucket !== 'media') return ctx.staff || ctx.approved;
  const [top, owner] = seg(path);
  if (ctx.staff) return true;
  if (owner === ctx.uid) return true; // own avatar / chat files, even while pending
  if (top === 'announcements' || top === 'gatherings') return ctx.isMember;
  if (!ctx.approved) return false;
  if (top === 'avatars' || top === 'chat') return true;
  const post = await prisma.posts.findFirst({ where: { OR: [{ file_path: path }, { cover_path: path }] }, select: { id: true } });
  if (post) return true;
  const q = await prisma.questions.findFirst({
    where: { OR: [{ file_path: path }, { answer_file_path: path }] },
    select: { id: true },
  });
  return !!q;
}

function canWrite(ctx, bucket, path) {
  if (!ctx.uid) return false;
  if (bucket !== 'media') return ctx.staff;
  const [top, owner] = seg(path);
  if (['posts', 'covers', 'answers', 'announcements', 'gatherings'].includes(top)) return ctx.staff;
  if (top === 'questions') return ctx.approved;
  if (top === 'avatars' || top === 'chat') return owner === ctx.uid;
  return false;
}

function canDelete(ctx, bucket, path) {
  if (bucket !== 'media') return ctx.staff;
  const [top] = seg(path);
  if (ctx.admin) return true;
  return ctx.staff && ['posts', 'answers', 'announcements', 'gatherings'].includes(top);
}

function mimeAllowed(bucket, type) {
  return BUCKETS[bucket].mime.some((m) => (m.endsWith('/*') ? type.startsWith(m.slice(0, -1)) : type === m));
}

export async function signUpload(ctx, { bucket, path, contentType, size }) {
  const p = cleanPath(bucket, path);
  if (!canWrite(ctx, bucket, p)) throw notAllowed('new row violates row-level security policy');
  const type = String(contentType || 'application/octet-stream').toLowerCase();
  if (!mimeAllowed(bucket, type)) throw new ApiError(`mime type ${type} is not supported`, 415);
  const bytes = Number(size);
  if (!bytes || bytes < 0) throw new ApiError('File size is required', 400);
  if (bytes > BUCKETS[bucket].max) throw new ApiError('The object exceeded the maximum allowed size', 413);
  if (useBlob()) {
    const url = await blobLink('put', key(bucket, p), 600, {
      allowedContentTypes: BUCKETS[bucket].mime,
      maximumSizeInBytes: BUCKETS[bucket].max,
    });
    return { signedUrl: url, path: p, headers: { 'Content-Type': type } };
  }
  const url = await getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key(bucket, p), ContentType: type, ContentLength: bytes }),
    { expiresIn: 600 }
  );
  return { signedUrl: url, path: p, headers: { 'Content-Type': type } };
}

export async function signDownload(ctx, { bucket, path, expiresIn, download }) {
  const p = cleanPath(bucket, path);
  if (!(await canRead(ctx, bucket, p))) throw new ApiError('Object not found', 404);
  const seconds = Math.min(Math.max(Number(expiresIn) || 3600, 60), 7 * 86400);
  if (useBlob()) return { signedUrl: await blobLink('get', key(bucket, p), seconds) };
  const signedUrl = await getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key(bucket, p),
      ...(download ? { ResponseContentDisposition: 'attachment' } : {}),
    }),
    { expiresIn: seconds }
  );
  return { signedUrl };
}

export async function removeFiles(ctx, { bucket, paths }) {
  const list = (paths || []).map((p) => cleanPath(bucket, p));
  const ok = list.filter((p) => canDelete(ctx, bucket, p));
  if (ok.length && useBlob()) await del(ok.map((p) => key(bucket, p)));
  else if (ok.length)
    await s3().send(
      new DeleteObjectsCommand({
        Bucket: process.env.S3_BUCKET,
        Delete: { Objects: ok.map((p) => ({ Key: key(bucket, p) })) },
      })
    );
  return ok.map((name) => ({ name, bucket_id: bucket }));
}
