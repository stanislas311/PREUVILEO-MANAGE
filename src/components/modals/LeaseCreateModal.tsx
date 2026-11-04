import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { formatFCFA } from '@/utils/currency';
import { validerRepartitionFraisEntree } from '@/utils/financialCalculations';
import { Bail, Locataire, Logement, Propriete } from '@/types';

interface LeaseCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (lease: Omit<Bail, 'id' | 'statut' | 'dateCreation'>) => void;
  locataires: Locataire[];
  logements: Logement[];
  proprietes: Propriete[];
  defaultLocataireId?: number;
  defaultLogementId?: number;
}

export const LeaseCreateModal: React.FC<LeaseCreateModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  locataires,
  logements,
  proprietes,
  defaultLocataireId,
  defaultLogementId,
}) => {
  const [locataireId, setLocataireId] = useState<number>(
    defaultLocataireId || (locataires[0]?.id ?? 1)
  );

  const logementsDisponibles = logements.filter(
    (l) => l.statut === 'VACANT' || l.id === defaultLogementId
  );

  const [logementId, setLogementId] = useState<number>(
    defaultLogementId || (logementsDisponibles[0]?.id ?? (logements[0]?.id ?? 1))
  );

  const selectedLogement = logements.find((l) => l.id === Number(logementId));

  const [dateEntree, setDateEntree] = useState('2026-11-01');
  const [dateSortie, setDateSortie] = useState('');
  const [loyerConvenu, setLoyerConvenu] = useState<number>(
    selectedLogement ? selectedLogement.loyerMensuel : 60000
  );
  const [moisCaution, setMoisCaution] = useState(2);
  const [moisAvance, setMoisAvance] = useState(2);

  useEffect(() => {
    if (selectedLogement) {
      setLoyerConvenu(selectedLogement.loyerMensuel);
    }
  }, [logementId]);

  const montantFraisEntreeTotal = loyerConvenu;

  // Répartition libre : part démarcheur, part propriétaire, part entreprise
  const [nombreParties, setNombreParties] = useState<2 | 3>(2);
  const [partDemarcheur, setPartDemarcheur] = useState<number>(Math.round(loyerConvenu / 2));
  const [partProprietaire, setPartProprietaire] = useState<number>(loyerConvenu - Math.round(loyerConvenu / 2));
  const [partEntreprise, setPartEntreprise] = useState<number>(0);

  useEffect(() => {
    if (nombreParties === 2) {
      const moitie = Math.floor(loyerConvenu / 2);
      setPartDemarcheur(moitie);
      setPartProprietaire(loyerConvenu - moitie);
      setPartEntreprise(0);
    } else {
      const tiers = Math.floor(loyerConvenu / 3);
      setPartDemarcheur(tiers);
      setPartProprietaire(tiers);
      setPartEntreprise(loyerConvenu - tiers * 2);
    }
  }, [loyerConvenu, nombreParties]);

  const montantCaution = loyerConvenu * moisCaution;
  const montantAvance = loyerConvenu * moisAvance;

  const validationFrais = validerRepartitionFraisEntree(
    loyerConvenu,
    partDemarcheur,
    partProprietaire,
    nombreParties === 3 ? partEntreprise : undefined
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationFrais.valide) {
      alert(validationFrais.message);
      return;
    }

    // Strictement conforme au modèle Bail du diagramme de classes
    onSubmit({
      locataireId: Number(locataireId),
      logementId: Number(logementId),
      dateEntree,
      dateSortie: dateSortie ? dateSortie : undefined,
      loyerConvenu: Number(loyerConvenu),
      moisCaution: Number(moisCaution),
      montantCaution: Number(montantCaution),
      moisAvance: Number(moisAvance),
      montantAvance: Number(montantAvance),
      fraisEntree: Number(montantFraisEntreeTotal),
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Établir un nouveau contrat de bail"
      subtitle="Affectation d'un logement, conditions financières, caution, avances et frais d'entrée."
      maxWidth="680px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            type="button"
            disabled={!validationFrais.valide}
          >
            Valider et activer le bail
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Locataire titulaire"
            value={locataireId}
            onChange={(e) => setLocataireId(Number(e.target.value))}
            options={locataires.map((loc) => ({
              value: loc.id,
              label: `${loc.nom} ${loc.prenom} (${loc.code})`,
            }))}
          />
          <Select
            label="Logement à attribuer"
            value={logementId}
            onChange={(e) => setLogementId(Number(e.target.value))}
            options={logementsDisponibles.map((log) => {
              const prop = proprietes.find((p) => p.id === log.proprieteId);
              return {
                value: log.id,
                label: `${log.designation} · ${prop ? prop.nom : ''} (${formatFCFA(log.loyerMensuel)})`,
              };
            })}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Input
            label="Date de prise d'effet (Entrée)"
            type="date"
            value={dateEntree}
            onChange={(e) => setDateEntree(e.target.value)}
            required
          />
          <Input
            label="Date de fin prévue (facultatif)"
            type="date"
            value={dateSortie}
            onChange={(e) => setDateSortie(e.target.value)}
          />
        </div>

        <Input
          label="Loyer mensuel convenu (FCFA)"
          type="number"
          step="1000"
          min="5000"
          value={loyerConvenu}
          onChange={(e) => setLoyerConvenu(Number(e.target.value))}
          required
        />

        {/* Caution et Avances */}
        <div
          style={{
            backgroundColor: '#F4F6FB',
            padding: '16px',
            borderRadius: '10px',
            border: '1px solid #DDE3F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '13px', color: '#0D204C' }}>
            Dépôt de garantie (Caution) & Avances de loyer
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <Input
                label="Nombre de mois de caution"
                type="number"
                min={0}
                max={12}
                value={moisCaution}
                onChange={(e) => setMoisCaution(Number(e.target.value))}
              />
              <div style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600, marginTop: '4px' }}>
                Montant caution : {formatFCFA(montantCaution)}
              </div>
            </div>
            <div>
              <Input
                label="Nombre de mois d'avance"
                type="number"
                min={0}
                max={12}
                value={moisAvance}
                onChange={(e) => setMoisAvance(Number(e.target.value))}
              />
              <div style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600, marginTop: '4px' }}>
                Montant avance : {formatFCFA(montantAvance)}
              </div>
            </div>
          </div>
        </div>

        {/* Frais d'entrée & Répartition libre entre 2 ou 3 parties */}
        <div
          style={{
            backgroundColor: '#F8FAFD',
            padding: '16px',
            borderRadius: '10px',
            border: '1px solid #DDE3F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 700, fontSize: '13px', color: '#0D204C' }}>
              Frais d'agence à l'entrée (Total 1 mois = {formatFCFA(montantFraisEntreeTotal)})
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setNombreParties(2)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  backgroundColor: nombreParties === 2 ? '#1565C0' : '#FFFFFF',
                  color: nombreParties === 2 ? '#FFFFFF' : '#5A6A85',
                  border: '1px solid #DDE3F0',
                }}
              >
                2 parties
              </button>
              <button
                type="button"
                onClick={() => setNombreParties(3)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  backgroundColor: nombreParties === 3 ? '#1565C0' : '#FFFFFF',
                  color: nombreParties === 3 ? '#FFFFFF' : '#5A6A85',
                  border: '1px solid #DDE3F0',
                }}
              >
                3 parties
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: nombreParties === 3 ? '1fr 1fr 1fr' : '1fr 1fr', gap: '12px' }}>
            <Input
              label="Part Démarcheur (FCFA)"
              type="number"
              value={partDemarcheur}
              onChange={(e) => setPartDemarcheur(Number(e.target.value))}
            />
            <Input
              label="Part Propriétaire (FCFA)"
              type="number"
              value={partProprietaire}
              onChange={(e) => setPartProprietaire(Number(e.target.value))}
            />
            {nombreParties === 3 && (
              <Input
                label="Part Entreprise / Agence (FCFA)"
                type="number"
                value={partEntreprise}
                onChange={(e) => setPartEntreprise(Number(e.target.value))}
              />
            )}
          </div>

          {!validationFrais.valide ? (
            <div style={{ fontSize: '12px', color: '#B83A2E', fontWeight: 600 }}>
              ⚠️ {validationFrais.message}
            </div>
          ) : (
            <div style={{ fontSize: '12px', color: '#1A6B3E', fontWeight: 600 }}>
              ✓ Répartition exacte et conforme ({formatFCFA(montantFraisEntreeTotal)}).
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
