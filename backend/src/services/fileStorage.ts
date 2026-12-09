import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, isAbsolute, relative, resolve } from 'node:path';
import type { FormidableFile } from 'formidable';
import { ApiError } from '../http/errors.js';

export const STORAGE_ROOT = resolve(process.cwd(), 'backend', 'storage');
export const MAX_PDF_WORD_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_MULTIPART_BYTES = 50 * 1024 * 1024;

export type StoredMimeType =
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

export type FileProfile = 'DOCUMENT' | 'IDENTITY' | 'PHOTO' | 'WORK_PROOF';

export interface DetectedFile {
  mimeType: StoredMimeType;
  extension: string;
  sizeBytes: number;
}

const PROFILES: Record<FileProfile, ReadonlySet<StoredMimeType>> = {
  DOCUMENT: new Set([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/jpeg',
    'image/png',
  ]),
  IDENTITY: new Set(['application/pdf', 'image/jpeg', 'image/png']),
  PHOTO: new Set(['image/jpeg', 'image/png', 'image/webp']),
  WORK_PROOF: new Set(['application/pdf', 'image/jpeg', 'image/png']),
};

const EXTENSIONS: Record<StoredMimeType, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const EXTENSION_BY_TYPE: Record<StoredMimeType, string> = {
  'application/pdf': '.pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function startsWith(buffer: Buffer, bytes: readonly number[]): boolean {
  return bytes.every((byte, index) => buffer[index] === byte);
}

function sniffMimeType(buffer: Buffer): StoredMimeType | null {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }
  if (
    buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
    return 'application/pdf';
  }
  if (
    startsWith(buffer, [0x50, 0x4b, 0x03, 0x04])
    && buffer.includes(Buffer.from('word/document.xml'))
    && !buffer.includes(Buffer.from('vbaProject.bin'))
  ) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return null;
}

function maxBytesFor(mimeType: StoredMimeType): number {
  return mimeType === 'image/jpeg' || mimeType === 'image/png' || mimeType === 'image/webp'
    ? MAX_IMAGE_BYTES
    : MAX_PDF_WORD_BYTES;
}

export function safeOriginalName(value: string | null | undefined): string {
  const fallback = 'fichier';
  const cleaned = basename(value ?? fallback)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 255);
  return cleaned || fallback;
}

export function validateFile(
  buffer: Buffer,
  originalName: string | null | undefined,
  profile: FileProfile,
): DetectedFile {
  if (buffer.length === 0) {
    throw new ApiError(422, 'EMPTY_FILE', 'Le fichier envoyé est vide.');
  }

  const displayName = safeOriginalName(originalName);
  const extension = extname(displayName).toLowerCase();
  if (extension === '.doc' || extension === '.docm') {
    throw new ApiError(
      422,
      'FILE_TYPE_NOT_ALLOWED',
      'Les fichiers Word .doc et .docm sont refusés. Utilisez un fichier .docx.',
    );
  }

  const detected = sniffMimeType(buffer);
  if (!detected) {
    throw new ApiError(
      422,
      'FILE_TYPE_NOT_ALLOWED',
      'Le contenu du fichier ne correspond pas à un format accepté.',
    );
  }
  if (!PROFILES[profile].has(detected)) {
    throw new ApiError(
      422,
      'FILE_TYPE_NOT_ALLOWED',
      detected === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ? 'Ce type de fichier Word n’est pas accepté ici.'
        : 'Ce format de fichier n’est pas accepté pour cette pièce.',
    );
  }

  if (extension && !EXTENSIONS[detected].includes(extension)) {
    throw new ApiError(
      422,
      'FILE_TYPE_MISMATCH',
      'L’extension du fichier ne correspond pas à son contenu réel.',
    );
  }

  if (buffer.length > maxBytesFor(detected)) {
    const limit = detected.startsWith('image/') ? '5 Mo' : '10 Mo';
    throw new ApiError(
      422,
      'FILE_TOO_LARGE',
      `Le fichier dépasse la taille maximale autorisée de ${limit}.`,
    );
  }

  return { mimeType: detected, extension: EXTENSION_BY_TYPE[detected], sizeBytes: buffer.length };
}

export async function saveStoredFile(
  buffer: Buffer,
  detected: DetectedFile,
): Promise<string> {
  const now = new Date();
  const folder = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const key = `${folder}/${randomUUID()}${detected.extension}`;
  const absolute = resolve(STORAGE_ROOT, key);
  await mkdir(resolve(STORAGE_ROOT, folder), { recursive: true });
  await writeFile(absolute, buffer, { flag: 'wx' });
  return key;
}

export async function readStoredFile(key: string): Promise<Buffer> {
  const absolute = resolve(STORAGE_ROOT, key);
  const relativePath = relative(STORAGE_ROOT, absolute);
  if (relativePath.startsWith('..') || isAbsolute(relativePath)) {
    throw new ApiError(404, 'FILE_NOT_FOUND', 'Fichier introuvable.');
  }
  try {
    return await readFile(absolute);
  } catch {
    throw new ApiError(404, 'FILE_NOT_FOUND', 'Fichier introuvable.');
  }
}

export async function removeStoredFile(key: string): Promise<void> {
  const absolute = resolve(STORAGE_ROOT, key);
  try {
    await unlink(absolute);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export async function bufferFromUpload(file: FormidableFile): Promise<Buffer> {
  const buffer = await readFile(file.filepath);
  await unlink(file.filepath).catch(() => undefined);
  return buffer;
}

export function firstField(
  fields: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const value = fields[name];
  return Array.isArray(value) ? value[0] : value;
}

export function uploadFiles(
  files: Record<string, FormidableFile | FormidableFile[] | undefined>,
  name: string,
): FormidableFile[] {
  const value = files[name];
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function contentDisposition(fileName: string): string {
  const fallback = safeOriginalName(fileName).replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(safeOriginalName(fileName))}`;
}
