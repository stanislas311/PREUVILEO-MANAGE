export interface ConfigurationApp {
  nomAgence: string; // "RAMIA GROUP SARLU"
  localite: string;  // "Bonoua"
  tauxGestionDefaut: number; // 10 %
  limitePaiementMensuel: number; // 10
  toleranceRetardMois: number; // Exemple paramétrable (ex: 1 mois)
  toleranceRetardJours: number; // Exemple paramétrable (ex: 30 jours)
  penaliteRetardActive: boolean; // false par défaut
  penaliteTauxPourcent: number; // ex: 5 %
  penalitePeriodicite: 'MENSUELLE' | 'UNIQUE';
  prochainNumeroQuittance: number; // départ réglable (ex: 4522)
  dureeInactiviteMinutes: number; // 15 min par défaut
  maxEchecsConnexion: number; // 5 tentatives par défaut
  theme: 'default' | 'dark' | 'agency';
  showWindowsTitleBar: boolean; // toggle simulation desktop
  dateReferenceSimulation: string; // AAAA-MM-JJ pour tester les retards
}
