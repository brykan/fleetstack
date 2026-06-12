/**
 * Object storage adapter (local implementation). Writes to public/uploads in
 * dev; swap STORAGE_ADAPTER to "s3" and implement the same interface for prod.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf']);

export async function saveUpload(file: File, orgId: string): Promise<string> {
  const ext = (file.name.split('.').pop() ?? '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type .${ext} (allowed: jpg, jpeg, png, webp, pdf)`);
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('File too large (max 8MB)');
  }
  const dir = path.join(process.cwd(), 'public', 'uploads', orgId);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(dir, name), bytes);
  return `/uploads/${orgId}/${name}`;
}
