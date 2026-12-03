import type { Propriete, StatutLogement } from '@/types';

export type OngletDrawer = 'info' | 'photos' | 'logements';

export interface PhotoDraft {
  id?: string;
  dataUrl: string;
  nomFichier: string;
  taille: number;
  estCouverture: boolean;
  ordre: number;
}

export interface LogementDraft {
  id?: number;
  reference: string;
  type: string;
  loyerMensuel: number;
  compteurElectricite: string;
  compteurEau: string;
  etat: string;
  tauxCommissionSpecifique: string;
  aConfigurer: boolean;
  statut: StatutLogement;
}

export const TYPES_LOGEMENT = [
  'Studio',
  '2 pièces',
  '3 pièces',
  '4 pièces',
  'Villa',
  'Chambre-salon',
  'Bureau',
  'Magasin',
  'Autre',
];

export const ETATS_LOGEMENT = ['Très bon état', 'Bon état', 'À rafraîchir', 'En travaux'];
export const ETATS_GENERAUX = ['Très bon état', 'Bon état', 'Travaux à prévoir', 'En rénovation'];

export const LOCALITES_SUGGEREES = [
  'Bonoua',
  'Samo',
  'Bassam',
  'Port-Bouët',
  'Marcory',
  'Abobo',
  'Cocody',
  'Koumassi',
  'Yopougon',
];

export function prochainCodePropriete(proprietes: Propriete[]): string {
  let maximum = 0;
  for (const propriete of proprietes) {
    const correspondance = /^BIEN-(\d+)$/.exec(propriete.code.trim().toUpperCase());
    if (correspondance) maximum = Math.max(maximum, Number(correspondance[1]));
  }
  return `BIEN-${String(maximum + 1).padStart(4, '0')}`;
}

export function construireReference(base: string, index: number): string {
  const code = (base || 'BIEN').trim().toUpperCase();
  return `${code}-${String(index).padStart(2, '0')}`;
}

export function creerLogementDraft(base: string, index: number): LogementDraft {
  const reference = construireReference(base, index);
  return {
    reference,
    type: 'Studio',
    loyerMensuel: 50000,
    compteurElectricite: '',
    compteurEau: '',
    etat: 'Bon état',
    tauxCommissionSpecifique: '',
    aConfigurer: false,
    statut: 'VACANT',
  };
}
