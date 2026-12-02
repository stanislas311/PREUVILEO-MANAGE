import type { TypePieceIdentite } from '@/types';

export interface ConfigurationPieceIdentite {
  label: string;
  numeroLabel: string;
  numeroPlaceholder: string;
  numeroHelper: string;
  dateLabel?: string;
  dateField?: 'dateExpirationPiece' | 'dateDelivrancePiece';
  dateHelper?: string;
}

export const CONFIG_PIECES_IDENTITE: Record<TypePieceIdentite, ConfigurationPieceIdentite> = {
  CNI: {
    label: "Carte nationale d'identité",
    numeroLabel: 'Numéro de la CNI',
    numeroPlaceholder: 'ex. C0123456789',
    numeroHelper:
      'Numéro inscrit sur la carte. Le format est vérifié de façon souple (lettres, chiffres, espaces, /, -).',
  },
  Passeport: {
    label: 'Passeport',
    numeroLabel: 'Numéro du passeport',
    numeroPlaceholder: 'ex. 09AA12837',
    numeroHelper:
      'Numéro figurant sur la page d’identité du passeport. Aucun format strict n’est imposé.',
    dateLabel: "Date d'expiration du passeport",
    dateField: 'dateExpirationPiece',
    dateHelper: 'Date de fin de validité indiquée sur le passeport (AAAA-MM-JJ).',
  },
  Attestation: {
    label: "Attestation d'identité",
    numeroLabel: "Numéro de l'attestation",
    numeroPlaceholder: 'ex. ATT-2026-001',
    numeroHelper:
      "Numéro porté sur l'attestation d'identité. Le format reste libre pour ne pas bloquer les cas locaux.",
    dateLabel: "Date de délivrance de l'attestation",
    dateField: 'dateDelivrancePiece',
    dateHelper: "Date à laquelle l'attestation a été établie (AAAA-MM-JJ).",
  },
};

export interface PieceIdentiteSaisie {
  typeIdentite: string;
  numeroIdentite?: string;
  dateExpirationPiece?: string;
  dateDelivrancePiece?: string;
}

export interface PieceIdentiteValidee {
  typeIdentite: TypePieceIdentite;
  numeroIdentite: string;
  dateExpirationPiece?: string;
  dateDelivrancePiece?: string;
}

export type ResultatValidationPieceIdentite =
  | { ok: true; data: PieceIdentiteValidee }
  | { ok: false; erreurs: Record<string, string> };

export function estTypePieceIdentite(value: string): value is TypePieceIdentite {
  return value === 'CNI' || value === 'Passeport' || value === 'Attestation';
}

export function getConfigurationPieceIdentite(type: string): ConfigurationPieceIdentite {
  return estTypePieceIdentite(type)
    ? CONFIG_PIECES_IDENTITE[type]
    : CONFIG_PIECES_IDENTITE.CNI;
}

function estDateValide(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [annee, mois, jour] = value.split('-').map(Number);
  const date = new Date(Date.UTC(annee, mois - 1, jour));
  return (
    date.getUTCFullYear() === annee &&
    date.getUTCMonth() === mois - 1 &&
    date.getUTCDate() === jour
  );
}

export function validerPieceIdentite(
  saisie: PieceIdentiteSaisie
): ResultatValidationPieceIdentite {
  if (!estTypePieceIdentite(saisie.typeIdentite)) {
    return {
      ok: false,
      erreurs: { typeIdentite: 'Sélectionnez un type de pièce d’identité valide.' },
    };
  }

  const type = saisie.typeIdentite;
  const config = CONFIG_PIECES_IDENTITE[type];
  const numero = (saisie.numeroIdentite ?? '').trim();
  const erreurs: Record<string, string> = {};

  if (!numero) {
    erreurs.numeroIdentite = `Le numéro de ${config.label.toLowerCase()} est obligatoire.`;
  } else if (numero.length < 3) {
    erreurs.numeroIdentite = 'Le numéro semble trop court (au moins 3 caractères).';
  } else if (numero.length > 40) {
    erreurs.numeroIdentite = 'Le numéro ne doit pas dépasser 40 caractères.';
  } else if (!/^[A-Za-z0-9][A-Za-z0-9\s./-]*$/.test(numero)) {
    erreurs.numeroIdentite = 'Utilisez uniquement des lettres, chiffres, espaces, /, - ou point.';
  }

  const dateExpirationPiece = (saisie.dateExpirationPiece ?? '').trim();
  const dateDelivrancePiece = (saisie.dateDelivrancePiece ?? '').trim();

  if (type === 'Passeport') {
    if (!dateExpirationPiece) {
      erreurs.dateExpirationPiece = "La date d'expiration du passeport est obligatoire.";
    } else if (!estDateValide(dateExpirationPiece)) {
      erreurs.dateExpirationPiece = 'Date d’expiration invalide (format AAAA-MM-JJ).';
    }
  }

  if (type === 'Attestation') {
    if (!dateDelivrancePiece) {
      erreurs.dateDelivrancePiece = "La date de délivrance de l'attestation est obligatoire.";
    } else if (!estDateValide(dateDelivrancePiece)) {
      erreurs.dateDelivrancePiece = 'Date de délivrance invalide (format AAAA-MM-JJ).';
    }
  }

  if (Object.keys(erreurs).length > 0) {
    return { ok: false, erreurs };
  }

  const data: PieceIdentiteValidee = {
    typeIdentite: type,
    numeroIdentite: numero,
  };

  if (type === 'Passeport') {
    data.dateExpirationPiece = dateExpirationPiece;
  } else if (type === 'Attestation') {
    data.dateDelivrancePiece = dateDelivrancePiece;
  }

  return { ok: true, data };
}
