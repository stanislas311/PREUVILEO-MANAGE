import * as XLSX from 'xlsx';
import * as fs from 'fs';
import * as path from 'path';

const data = [
  {
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-01',
    Locataire: 'Locataire 01',
    Telephone_Locataire: '+225 07 11 00 00 01',
    Loyer_Mensuel: 60000,
    Caution: 120000,
    Loyer_Paye: 60000,
    Statut: 'SOLDE',
  },
  {
    // Anomalie 1 : Case à zéro ambiguë (loyer 0 sur locataire actif)
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-02',
    Locataire: 'Locataire 02',
    Telephone_Locataire: '+225 07 11 00 00 02',
    Loyer_Mensuel: 60000,
    Caution: 120000,
    Loyer_Paye: 0,
    Statut: 'OCCUPE',
  },
  {
    // Anomalie 2 : Paiement double ou en avance à répartir (100 000 pour loyer 50 000)
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-03',
    Locataire: 'Locataire 03',
    Telephone_Locataire: '+225 07 11 00 00 03',
    Loyer_Mensuel: 50000,
    Caution: 100000,
    Loyer_Paye: 100000,
    Statut: 'AVANCE',
  },
  {
    // Anomalie 3 : Caution en texte libre ("2 mois remis en main propre")
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-04',
    Locataire: 'Locataire 04',
    Telephone_Locataire: '+225 07 11 00 00 04',
    Loyer_Mensuel: 70000,
    Caution: '2 mois remis en main propre',
    Loyer_Paye: 70000,
    Statut: 'SOLDE',
  },
  {
    // Anomalie 4 : Même téléphone sous deux locataires de démonstration
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-05',
    Locataire: 'Locataire 05',
    Telephone_Locataire: '+225 07 99 88 77 66',
    Loyer_Mensuel: 55000,
    Caution: 110000,
    Loyer_Paye: 55000,
    Statut: 'SOLDE',
  },
  {
    // Anomalie 4 suite : Même téléphone sous Locataire 06
    Proprietaire: 'Propriétaire démo',
    Telephone_Proprietaire: '+225 07 48 00 00 00',
    Propriete: 'Résidence Les Palmiers',
    Logement: 'Porte PAL-06',
    Locataire: 'Locataire 06',
    Telephone_Locataire: '+225 07 99 88 77 66',
    Loyer_Mensuel: 55000,
    Caution: 110000,
    Loyer_Paye: 55000,
    Statut: 'SOLDE',
  },
  {
    // Anomalie 5 : Totaux incohérents (total déclaré 600 000 alors que la somme est 350 000)
    Proprietaire: 'LIGNE_TOTAL_RECAP',
    Telephone_Proprietaire: '',
    Propriete: 'TOTAL_DECLARED',
    Logement: '',
    Locataire: 'TOTAL',
    Telephone_Locataire: '',
    Loyer_Mensuel: 600000,
    Caution: 1000000,
    Loyer_Paye: 600000,
    Statut: 'TOTAL',
  },
];

const wb = XLSX.utils.book_new();
const ws = XLSX.utils.json_to_sheet(data);
XLSX.utils.book_append_sheet(wb, ws, 'Gestion_Locative');

const outPath = path.resolve(process.cwd(), 'public', 'sample-import-ramia.xlsx');
XLSX.writeFile(wb, outPath);
console.log('Sample file written to:', outPath);
