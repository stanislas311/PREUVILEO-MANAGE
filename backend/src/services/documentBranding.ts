import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { DatabasePool } from '../db/pool.js';
import { readSettingsConfig } from './settings.js';

export interface DocumentBranding {
  nomAgence: string;
  adresseAgence: string;
  ville: string;
  telephone: string;
  email: string;
  cc: string;
  rccm: string;
  logo: Buffer | null;
}

export async function loadDocumentBranding(pool: DatabasePool): Promise<DocumentBranding> {
  const settings = await readSettingsConfig(pool);
  const identity = settings.identity;
  let logo: Buffer | null = null;
  if (identity.logoFileName && identity.logoMimeType === 'image/png') {
    try {
      logo = await readFile(resolve(process.cwd(), 'backend', 'storage', basename(identity.logoFileName)));
    } catch {
      logo = null;
    }
  }
  return {
    nomAgence: identity.nomAgence,
    adresseAgence: identity.adresseAgence,
    ville: identity.localite,
    telephone: identity.telephoneAgence,
    email: identity.emailAgence,
    cc: identity.ccAgence,
    rccm: identity.rccmAgence,
    logo,
  };
}
