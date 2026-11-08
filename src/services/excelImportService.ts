import * as XLSX from 'xlsx';

export type TypeAnomalie =
  | 'ZERO_AMBIGU'
  | 'PAIEMENT_AVANCE'
  | 'CAUTION_TEXTE'
  | 'TELEPHONE_DOUBLON'
  | 'TOTAL_INCOHERENT';

export interface AnomalieImport {
  id: string;
  ligneIndex: number;
  type: TypeAnomalie;
  titre: string;
  description: string;
  valeurDetectee: string;
  optionsResolution: { id: string; label: string }[];
  resolutionChoisie: string;
}

export interface LigneExcelBrute {
  Proprietaire?: string;
  Telephone_Proprietaire?: string;
  Propriete?: string;
  Logement?: string;
  Locataire?: string;
  Telephone_Locataire?: string;
  Loyer_Mensuel?: number | string;
  Caution?: number | string;
  Loyer_Paye?: number | string;
  Statut?: string;
  [key: string]: unknown;
}

export interface AnalyseImportResult {
  fichierNom: string;
  totalLignes: number;
  lignesValides: number;
  anomalies: AnomalieImport[];
  lignes: LigneExcelBrute[];
}

/**
 * Analyse le classeur Excel en mémoire sans AUCUNE écriture en base (Étape 1).
 * Détecte les 5 anomalies exigées par le cahier des charges :
 * 1. Case à zéro ambiguë (loyer 0 vs impayé)
 * 2. Paiement double ou en avance à répartir
 * 3. Caution en texte libre
 * 4. Même téléphone sous deux noms
 * 5. Totaux incohérents
 */
export function analyserFichierExcel(
  buffer: ArrayBuffer,
  fichierNom: string = 'import.xlsx'
): AnalyseImportResult {
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const data: LigneExcelBrute[] = XLSX.utils.sheet_to_json(ws);

  const anomalies: AnomalieImport[] = [];
  const phonesSeen = new Map<string, { nom: string; ligne: number }>();

  let sommeCalculéeLoyers = 0;
  let totalDeclareSurFeuille: number | null = null;
  let ligneTotalIndex = -1;

  data.forEach((row, idx) => {
    const ligneNum = idx + 2; // En-tête = ligne 1

    // Vérifier si c'est une ligne de total récapitulatif
    const isTotalRow =
      String(row.Proprietaire || '').toUpperCase().includes('TOTAL') ||
      String(row.Locataire || '').toUpperCase().includes('TOTAL') ||
      String(row.Statut || '').toUpperCase().includes('TOTAL');

    if (isTotalRow) {
      ligneTotalIndex = ligneNum;
      totalDeclareSurFeuille = Number(row.Loyer_Mensuel || row.Loyer_Paye || 0);
      return; // Ne pas compter comme un logement standard
    }

    const loyerMensuel = Number(row.Loyer_Mensuel) || 0;
    const loyerPaye = Number(row.Loyer_Paye) || 0;
    sommeCalculéeLoyers += loyerMensuel;

    // Anomalie 1 : Case à zéro ambiguë
    if (
      (row.Loyer_Paye === 0 || row.Loyer_Paye === '0' || row.Loyer_Paye === undefined || row.Loyer_Paye === '') &&
      loyerMensuel > 0 &&
      row.Locataire
    ) {
      anomalies.push({
        id: `anom-zero-${ligneNum}`,
        ligneIndex: ligneNum,
        type: 'ZERO_AMBIGU',
        titre: 'Case à zéro ambiguë',
        description: `Pour ${row.Locataire} (${row.Logement || 'logement'}), le loyer payé est 0 FCFA alors que le logement est occupé.`,
        valeurDetectee: 'Loyer_Paye = 0 FCFA',
        optionsResolution: [
          { id: 'IMPAYE', label: 'Enregistrer comme impayé avéré (dette à recouvrer)' },
          { id: 'GRATUITE', label: 'Gratuité exceptionnelle accordée (0 FCFA dû)' },
          { id: 'IGNORER', label: 'Ignorer la ligne' },
        ],
        resolutionChoisie: 'IMPAYE',
      });
    }

    // Anomalie 2 : Paiement double ou en avance à répartir
    if (loyerPaye > loyerMensuel && loyerMensuel > 0) {
      anomalies.push({
        id: `anom-avance-${ligneNum}`,
        ligneIndex: ligneNum,
        type: 'PAIEMENT_AVANCE',
        titre: 'Paiement double ou en avance à répartir',
        description: `Montant encaissé de ${loyerPaye} FCFA supérieur au loyer de base (${loyerMensuel} FCFA).`,
        valeurDetectee: `Payé: ${loyerPaye} FCFA / Loyer: ${loyerMensuel} FCFA`,
        optionsResolution: [
          { id: 'VENTILER_AVANCE', label: `Ventiler en 1 terme courant + ${loyerPaye - loyerMensuel} FCFA en avance` },
          { id: 'PAIEMENT_UNIQUE', label: 'Enregistrer comme paiement global sans ventilation' },
        ],
        resolutionChoisie: 'VENTILER_AVANCE',
      });
    }

    // Anomalie 3 : Caution en texte libre
    if (typeof row.Caution === 'string' && isNaN(Number(row.Caution))) {
      anomalies.push({
        id: `anom-caution-${ligneNum}`,
        ligneIndex: ligneNum,
        type: 'CAUTION_TEXTE',
        titre: 'Caution formulée en texte libre',
        description: `La caution de ${row.Locataire} est rédigée en texte non numérique : « ${row.Caution} ».`,
        valeurDetectee: String(row.Caution),
        optionsResolution: [
          { id: 'CONVERTIR_2_MOIS', label: `Convertir en 2 mois de loyer standard (${loyerMensuel * 2} FCFA)` },
          { id: 'ZERO_NOTE', label: 'Fixer la caution à 0 FCFA et conserver la note textuelle' },
        ],
        resolutionChoisie: 'CONVERTIR_2_MOIS',
      });
    }

    // Anomalie 4 : Même téléphone sous deux noms
    const tel = String(row.Telephone_Locataire || '').trim();
    if (tel && tel.length >= 8) {
      if (phonesSeen.has(tel)) {
        const premier = phonesSeen.get(tel)!;
        if (premier.nom.toLowerCase() !== String(row.Locataire || '').toLowerCase()) {
          anomalies.push({
            id: `anom-phone-${ligneNum}`,
            ligneIndex: ligneNum,
            type: 'TELEPHONE_DOUBLON',
            titre: 'Même téléphone sous deux noms différents',
            description: `Le numéro ${tel} est déjà attribué à « ${premier.nom} » (ligne ${premier.ligne}) et réapparaît sous « ${row.Locataire} » (ligne ${ligneNum}).`,
            valeurDetectee: `${tel} (${premier.nom} vs ${row.Locataire})`,
            optionsResolution: [
              { id: 'FUSION_LOCATAIRE', label: `Associer les deux baux au locataire existant « ${premier.nom} »` },
              { id: 'CREER_DEUXIEME', label: `Créer une fiche distincte pour « ${row.Locataire} » en partageant le numéro` },
            ],
            resolutionChoisie: 'CREER_DEUXIEME',
          });
        }
      } else {
        phonesSeen.set(tel, { nom: String(row.Locataire || ''), ligne: ligneNum });
      }
    }
  });

  // Anomalie 5 : Totaux incohérents
  if (totalDeclareSurFeuille !== null && totalDeclareSurFeuille !== sommeCalculéeLoyers) {
    anomalies.push({
      id: `anom-total-${ligneTotalIndex}`,
      ligneIndex: ligneTotalIndex,
      type: 'TOTAL_INCOHERENT',
      titre: 'Total récapitulatif incohérent',
      description: `Le total inscrit dans le fichier (${totalDeclareSurFeuille} FCFA) ne correspond pas à la somme réelle calculée des loyers (${sommeCalculéeLoyers} FCFA). Écart : ${Math.abs(totalDeclareSurFeuille - sommeCalculéeLoyers)} FCFA.`,
      valeurDetectee: `Déclaré: ${totalDeclareSurFeuille} FCFA / Réel calculé: ${sommeCalculéeLoyers} FCFA`,
      optionsResolution: [
        { id: 'RECALCULER_REEL', label: `Adopter le total réel calculé ligne par ligne (${sommeCalculéeLoyers} FCFA)` },
        { id: 'FORCER_DECLARED', label: `Conserver le total déclaré (${totalDeclareSurFeuille} FCFA) avec mention au journal` },
      ],
      resolutionChoisie: 'RECALCULER_REEL',
    });
  }

  const standardRows = data.filter(
    (r) =>
      !String(r.Proprietaire || '').toUpperCase().includes('TOTAL') &&
      !String(r.Locataire || '').toUpperCase().includes('TOTAL') &&
      !String(r.Statut || '').toUpperCase().includes('TOTAL')
  );

  return {
    fichierNom,
    totalLignes: standardRows.length,
    lignesValides: standardRows.length - anomalies.length,
    anomalies,
    lignes: standardRows,
  };
}
