import { ConfigurationApp } from '@/types';

export const DEFAULT_CONFIG: ConfigurationApp = {
  nomAgence: 'RAMIA GROUP SARLU',
  localite: 'Bonoua',
  activitesAgence: 'Gestion Immobilière - Construction - Complexe Résidentiel / Transport - Commerce Général',
  adresseAgence: 'SAMO (Bonoua) 200m du Commissariat sur la voie non bitumée',
  ccAgence: '2303126 Z',
  rccmAgence: 'CI-GRDBSM-2023-B-6625',
  telephoneAgence: '+225 07 58 87 46 96',
  emailAgence: 'ramiagroup@gmail.com',
  tauxGestionDefaut: 10,
  limitePaiementMensuel: 10,
  toleranceRetardMois: 1, // Exemple paramétrable
  toleranceRetardJours: 30, // Exemple indicatif modifiable
  penaliteRetardActive: false, // Inactive par défaut
  penaliteTauxPourcent: 0,
  penalitePeriodicite: 'MENSUELLE',
  seuilAccordTravauxFCFA: 0, // 0 = accord systématiquement obligatoire
  prochainNumeroQuittance: 4522, // Suite à la dernière quittance de démonstration (0004521)
  dureeInactiviteMinutes: 15,
  maxEchecsConnexion: 5,
  theme: 'system',
  showWindowsTitleBar: true, // Désactivable d'un seul réglage pour compatibilité Electron
  dateReferenceSimulation: '2026-10-28', // Conforme aux maquettes (28/10/2026)
};

/** Normalise d’anciennes valeurs de thème persistées */
export function normalizeTheme(
  theme: string | undefined
): 'light' | 'dark' | 'system' {
  if (theme === 'dark') return 'dark';
  if (theme === 'system') return 'system';
  // 'default', 'agency', 'light', ou inconnu → clair
  if (theme === 'light' || theme === 'default' || theme === 'agency') return 'light';
  return 'system';
}
