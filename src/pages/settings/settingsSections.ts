import type { ConfigurationApp } from '@/types';
import { formatNumeroQuittance } from '@/services/quittanceNumberService';

export type SettingsSectionId =
  | 'identite'
  | 'numerotation'
  | 'regles'
  | 'apparence'
  | 'securite'
  | 'sauvegarde';

export interface SettingsSectionDefinition {
  id: SettingsSectionId;
  title: string;
  description: string;
  summary: string;
}

export function formatThemeSummary(
  theme: ConfigurationApp['theme'],
  systemDark: boolean
): string {
  if (theme === 'dark') return 'Thème : Sombre';
  if (theme === 'light') return 'Thème : Clair';
  return `Thème : Système (${systemDark ? 'sombre' : 'clair'})`;
}

/**
 * Retourne les 6 sections de la page Paramètres avec un résumé dynamique
 * basé sur les valeurs actuelles de la configuration.
 */
export function getSettingsSections(
  config: ConfigurationApp,
  systemDark = false
): SettingsSectionDefinition[] {
  const penaliteSummary = config.penaliteRetardActive
    ? `${config.penaliteTauxPourcent} %`
    : 'inactives';
  const seuilTravaux = config.seuilAccordTravauxFCFA ?? 0;
  const seuilSummary =
    seuilTravaux > 0
      ? `${seuilTravaux.toLocaleString('fr-FR')} FCFA`
      : '0 FCFA (accord toujours requis)';

  return [
    {
      id: 'identite',
      title: "Identité de l'agence",
      description:
        'Ces informations sont imprimées sur les quittances et modifiables par la directrice.',
      summary: [config.nomAgence, config.localite, config.telephoneAgence]
        .filter((v) => v && v.trim())
        .join(' · ') || 'Informations de l’agence non renseignées',
    },
    {
      id: 'numerotation',
      title: 'Numérotation des quittances',
      description:
        'Séquence officielle à 7 chiffres attribuée automatiquement lors de chaque encaissement.',
      summary: `Prochain numéro : ${formatNumeroQuittance(
        config.prochainNumeroQuittance
      )} · Format 7 chiffres séquentiels`,
    },
    {
      id: 'regles',
      title: 'Règles de gestion locative',
      description:
        'Taux de commission, date limite de paiement, tolérance d’impayé, pénalités et seuil travaux.',
      summary: `Commission ${config.tauxGestionDefaut} % · Limite le ${config.limitePaiementMensuel} · Tolérance ${config.toleranceRetardJours} j · Pénalités ${penaliteSummary} · Seuil travaux ${seuilSummary}`,
    },
    {
      id: 'apparence',
      title: 'Apparence',
      description: "Choix du thème d'affichage clair, sombre ou aligné sur le système.",
      summary: formatThemeSummary(config.theme, systemDark),
    },
    {
      id: 'securite',
      title: 'Poste hôte et sécurité',
      description:
        "Verrouillage automatique après inactivité, tentatives de connexion et fonctionnement hors-ligne.",
      summary: `Inactivité ${config.dureeInactiviteMinutes} min · Max ${config.maxEchecsConnexion} tentatives · Mode 100 % hors-ligne`,
    },
    {
      id: 'sauvegarde',
      title: 'Sauvegarde et restauration',
      description:
        'Export local en JSON, informations de restauration et réinitialisation des données de démonstration.',
      summary: 'Données locales sur le poste · Export JSON et réinitialisation démo',
    },
  ];
}
