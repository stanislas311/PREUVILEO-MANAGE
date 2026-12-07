import { ConfigurationApp } from '@/types';

export const DEFAULT_CONFIG: ConfigurationApp = {
  nomAgence: '',
  localite: '',
  activitesAgence: '',
  adresseAgence: '',
  ccAgence: '',
  rccmAgence: '',
  telephoneAgence: '',
  emailAgence: '',
  tauxGestionDefaut: 10,
  limitePaiementMensuel: 10,
  toleranceRetardMois: null,
  toleranceRetardJours: null,
  penaliteRetardActive: false,
  penaliteTauxPourcent: 0,
  penalitePeriodicite: 'MENSUELLE',
  seuilAccordTravauxFCFA: 0,
  prochainNumeroQuittance: 1,
  dureeInactiviteMinutes: null,
  maxEchecsConnexion: 5,
  theme: 'system',
  showWindowsTitleBar: true,
  dateReferenceSimulation: new Date().toISOString().slice(0, 10),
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
