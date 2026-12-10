export type SettingsSectionId =
  | 'identite'
  | 'numerotation'
  | 'regles'
  | 'modeles'
  | 'apparence'
  | 'securite'
  | 'sauvegarde';

export interface SettingsSectionDefinition {
  id: SettingsSectionId;
  title: string;
  description: string;
}

export function getSettingsSections(): SettingsSectionDefinition[] {
  return [
    {
      id: 'identite',
      title: "Identité de l'agence",
      description:
        'Ces informations sont imprimées sur les quittances et modifiables par la directrice.',
    },
    {
      id: 'numerotation',
      title: 'Numérotation des quittances',
      description:
        'Séquence officielle à 7 chiffres attribuée automatiquement lors de chaque encaissement.',
    },
    {
      id: 'regles',
      title: 'Règles de gestion locative',
      description:
        'Taux de commission, date limite de paiement, tolérance d’impayé, pénalités et seuil travaux.',
    },
    {
      id: 'modeles',
      title: 'Modèles de documents',
      description:
        'Baux, mandats, attestations et courriers. Seule la directrice peut modifier les modèles.',
    },
    {
      id: 'apparence',
      title: 'Apparence',
      description: "Choix du thème d'affichage clair, sombre ou aligné sur le système.",
    },
    {
      id: 'securite',
      title: 'Sécurité et accès',
      description:
        'Verrouillage automatique et gestion des tentatives de connexion.',
    },
    {
      id: 'sauvegarde',
      title: 'Sauvegarde et restauration',
      description:
        'Informations de sauvegarde et de restauration des données de l’agence.',
    },
  ];
}
