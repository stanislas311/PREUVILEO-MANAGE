import type { Candidat, EncaissementVisite, Locataire } from '@/types';

export type EncaissementVisiteResult =
  | {
      ok: true;
      candidats: Candidat[];
      encaissements: EncaissementVisite[];
      encaissement: EncaissementVisite;
    }
  | { ok: false; error: string };

export function collecterFraisVisite(input: {
  candidats: Candidat[];
  encaissements: EncaissementVisite[];
  candidatId: number;
  montant: number;
  mode: EncaissementVisite['mode'];
  date: string;
  utilisateurId: number;
}): EncaissementVisiteResult {
  const candidat = input.candidats.find((item) => item.id === input.candidatId);
  if (!candidat || candidat.statutVisite !== 'ACCEPTEE') {
    return { ok: false, error: 'Les frais ne sont encaissables qu’après accord.' };
  }
  if (candidat.encaissementVisiteId) {
    return { ok: false, error: 'Les frais de cette visite sont déjà encaissés.' };
  }
  if (!Number.isSafeInteger(input.montant) || input.montant <= 0) {
    return { ok: false, error: 'Le montant doit être un entier positif en FCFA.' };
  }

  const encaissement: EncaissementVisite = {
    id: input.encaissements.reduce((max, item) => Math.max(max, item.id), 0) + 1,
    candidatId: input.candidatId,
    montant: input.montant,
    dateEncaissement: input.date,
    mode: input.mode,
    utilisateurId: input.utilisateurId,
  };
  return {
    ok: true,
    encaissement,
    encaissements: [...input.encaissements, encaissement],
    candidats: input.candidats.map((item) =>
      item.id === input.candidatId
        ? { ...item, encaissementVisiteId: encaissement.id }
        : item
    ),
  };
}

export function peutTransformerCandidat(candidat: Candidat | undefined): boolean {
  return Boolean(
    candidat &&
      candidat.statutVisite === 'ACCEPTEE' &&
      candidat.encaissementVisiteId
  );
}

export function creerLocataireDepuisCandidat(
  candidat: Candidat,
  locataireId: number,
  code: string,
  dateCreation: string
): { ok: true; locataire: Locataire; candidat: Candidat } | { ok: false; error: string } {
  if (!peutTransformerCandidat(candidat)) {
    return { ok: false, error: 'Le candidat doit avoir accepté et réglé les frais de visite.' };
  }
  const locataire: Locataire = {
    id: locataireId,
    code,
    nom: candidat.nom,
    prenom: candidat.prenom,
    telephone: candidat.telephone,
    typeIdentite: 'CNI',
    numeroIdentite: '',
    dateCreation,
  };
  return {
    ok: true,
    locataire,
    candidat: { ...candidat, transformeEnLocataire: true, locataireId },
  };
}
