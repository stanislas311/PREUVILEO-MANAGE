import { ConfigurationApp } from '@/types';

export const DEFAULT_CONFIG: ConfigurationApp = {
  nomAgence: 'RAMIA GROUP SARLU',
  localite: 'Bonoua',
  tauxGestionDefaut: 10,
  limitePaiementMensuel: 10,
  toleranceRetardMois: 1, // Exemple paramétrable
  toleranceRetardJours: 30, // Exemple indicatif modifiable
  penaliteRetardActive: false, // Inactive par défaut
  penaliteTauxPourcent: 0,
  penalitePeriodicite: 'MENSUELLE',
  prochainNumeroQuittance: 4522, // Faisant suite aux maquettes (0004521)
  dureeInactiviteMinutes: 15,
  maxEchecsConnexion: 5,
  theme: 'default',
  showWindowsTitleBar: true, // Désactivable d'un seul réglage pour compatibilité Electron
  dateReferenceSimulation: '2026-10-28', // Conforme aux maquettes (28/10/2026)
};
