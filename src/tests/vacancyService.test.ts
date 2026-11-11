import { describe, expect, it } from 'vitest';
import {
  collecterFraisVisite,
  creerLocataireDepuisCandidat,
  peutTransformerCandidat,
} from '@/services/vacancyService';
import type { Candidat } from '@/types';

const candidate: Candidat = {
  id: 1,
  nom: 'Dago',
  prenom: 'Mariam',
  telephone: '0700000000',
  logementViseId: 5,
  dateVisite: '2026-11-09',
  heureVisite: '10:00',
  canalContact: 'WHATSAPP',
  agentId: 3,
  statutVisite: 'PLANIFIEE',
  transformeEnLocataire: false,
  enregistreParId: 3,
  dateEnregistrement: '2026-10-28',
};

describe('Lot 6 — accord, frais de visite et transformation', () => {
  it('refuse l’encaissement avant accord et empêche un doublon', () => {
    const beforeAgreement = collecterFraisVisite({
      candidats: [candidate],
      encaissements: [],
      candidatId: 1,
      montant: 5000,
      mode: 'ESPECES',
      date: '2026-11-09',
      utilisateurId: 3,
    });
    expect(beforeAgreement).toEqual({
      ok: false,
      error: 'Les frais ne sont encaissables qu’après accord.',
    });

    const accepted = { ...candidate, statutVisite: 'ACCEPTEE' as const };
    const first = collecterFraisVisite({
      candidats: [accepted],
      encaissements: [],
      candidatId: 1,
      montant: 5000,
      mode: 'MOBILE_MONEY',
      date: '2026-11-09',
      utilisateurId: 3,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.encaissement.montant).toBe(5000);
    expect(first.encaissement.mode).toBe('MOBILE_MONEY');
    expect(peutTransformerCandidat(first.candidats[0])).toBe(true);

    const duplicate = collecterFraisVisite({
      candidats: first.candidats,
      encaissements: first.encaissements,
      candidatId: 1,
      montant: 5000,
      mode: 'ESPECES',
      date: '2026-11-09',
      utilisateurId: 3,
    });
    expect(duplicate).toEqual({
      ok: false,
      error: 'Les frais de cette visite sont déjà encaissés.',
    });
  });

  it('refuse les montants nuls ou fractionnaires et la conversion sans frais encaissés', () => {
    const accepted = { ...candidate, statutVisite: 'ACCEPTEE' as const };
    for (const montant of [0, -1, 1500.5]) {
      expect(collecterFraisVisite({
        candidats: [accepted],
        encaissements: [],
        candidatId: 1,
        montant,
        mode: 'ESPECES',
        date: '2026-11-09',
        utilisateurId: 3,
      }).ok).toBe(false);
    }
    expect(peutTransformerCandidat(accepted)).toBe(false);
    expect(peutTransformerCandidat(undefined)).toBe(false);
  });

  it('crée un locataire fidèle au candidat après accord et encaissement, avec le lien de conversion', () => {
    const accepted = { ...candidate, statutVisite: 'ACCEPTEE' as const };
    const collection = collecterFraisVisite({
      candidats: [accepted],
      encaissements: [],
      candidatId: candidate.id,
      montant: 5000,
      mode: 'ESPECES',
      date: '2026-11-09',
      utilisateurId: 3,
    });
    expect(collection.ok).toBe(true);
    if (!collection.ok) return;

    const result = creerLocataireDepuisCandidat(
      collection.candidats[0],
      42,
      'LOC-0042',
      '2026-11-11'
    );
    expect(result).toMatchObject({
      ok: true,
      locataire: {
        id: 42,
        code: 'LOC-0042',
        nom: candidate.nom,
        prenom: candidate.prenom,
        telephone: candidate.telephone,
        typeIdentite: 'CNI',
      },
      candidat: {
        transformeEnLocataire: true,
        locataireId: 42,
      },
    });
  });

  it('refuse de transformer en locataire un candidat sans accord ou sans règlement', () => {
    expect(creerLocataireDepuisCandidat(candidate, 42, 'LOC-0042', '2026-11-11')).toMatchObject({
      ok: false,
      error: 'Le candidat doit avoir accepté et réglé les frais de visite.',
    });
    expect(creerLocataireDepuisCandidat(
      { ...candidate, statutVisite: 'ACCEPTEE' },
      42,
      'LOC-0042',
      '2026-11-11'
    )).toMatchObject({ ok: false });
  });
});
