export interface JournalOperation {
  id: number;
  utilisateurId: number;
  utilisateurNom: string;
  dateHeure: string; // ISO string
  action: string;    // "Paiement enregistré", "Paiement annulé", "Mois clôturé", etc.
  entite: string;    // "Paiement", "Locataire", "Bail", "Proprietaire", etc.
  entiteId: number;
  details: string;
}
