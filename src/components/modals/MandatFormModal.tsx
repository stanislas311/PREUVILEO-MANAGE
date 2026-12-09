import React, { useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { DocumentPanel } from '@/components/documents/DocumentPanel';
import { ajouterDocumentApi } from '@/api/files';
import { isApiConfigured } from '@/api/client';
import { FileText, Upload } from 'lucide-react';
import { Mandat, Proprietaire, Propriete } from '@/types';
import { toast } from 'sonner';

interface MandatFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (mandat: Omit<Mandat, 'id' | 'actif'>) => Promise<Mandat | void>;
  proprietaires: Proprietaire[];
  proprietes: Propriete[];
  defaultProprieteId?: number;
  mandat?: Mandat | null;
  canModify?: boolean;
}

export const MandatFormModal: React.FC<MandatFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  proprietaires,
  proprietes,
  defaultProprieteId,
  mandat,
  canModify = true,
}) => {
  const [proprieteId, setProprieteId] = useState<number>(
    defaultProprieteId || (proprietes[0]?.id ?? 1)
  );

  const selectedPropriete = proprietes.find((p) => p.id === Number(proprieteId));
  const defaultPropId = selectedPropriete ? selectedPropriete.proprietaireId : (proprietaires[0]?.id ?? 1);

  const [proprietaireId, setProprietaireId] = useState<number>(defaultPropId);
  const [dateDebut, setDateDebut] = useState('2026-01-01');
  const [dureeMois, setDureeMois] = useState(24);
  const [dateFin, setDateFin] = useState('2027-12-31');
  const [tauxCommission, setTauxCommission] = useState(10); // 10% standard agence
  const [contrat, setContrat] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const contratRef = useRef<HTMLInputElement>(null);
  const apiConfigured = isApiConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mandat) {
      onClose();
      return;
    }
    if (!dateDebut || !dateFin) return;

    setEnvoi(true);
    try {
      const cree = await onSubmit({
        proprietaireId: Number(proprietaireId),
        proprieteId: Number(proprieteId),
        dateDebut,
        dureeMois: Number(dureeMois) || 12,
        dateFin,
        tauxCommission: Number(tauxCommission),
      });
      if (cree && contrat && apiConfigured) {
        await ajouterDocumentApi(
          { mandatId: cree.id },
          { categorie: 'MANDAT', fichier: contrat },
        );
        toast.success('Mandat et contrat enregistrés.');
      }
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible d’enregistrer le mandat.');
    } finally {
      setEnvoi(false);
      if (contratRef.current) contratRef.current.value = '';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mandat ? `Contrat du mandat #${mandat.id}` : 'Établir un mandat de gestion locative'}
      subtitle={
        mandat
          ? 'Ajoutez, téléchargez ou remplacez la copie du contrat signé.'
          : "Contrat confiant la gestion d'un bien immobilier à l'agence."
      }
      maxWidth="580px"
      footer={
        mandat ? (
          <Button variant="secondary" onClick={onClose} type="button">
            Fermer
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} type="button">
              Annuler
            </Button>
            <Button variant="primary" onClick={handleSubmit} type="button" loading={envoi}>
              Enregistrer le mandat
            </Button>
          </>
        )
      }
    >
      {mandat ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-[12px] text-slate-600 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300">
            Mandat du {mandat.dateDebut} au {mandat.dateFin}, commission {mandat.tauxCommission} %.
            {' '}La copie du contrat peut être ajoutée en PDF ou Word (.docx), téléchargée et
            remplacée en conservant l’historique des versions.
          </div>
          <DocumentPanel
            cible={{ mandatId: mandat.id }}
            title="Copie du contrat de mandat"
            description="PDF ou Word .docx jusqu’à 10 Mo, images JPEG ou PNG jusqu’à 5 Mo."
            categories={[{ value: 'MANDAT', label: 'Contrat de mandat' }]}
            enabled={apiConfigured}
            canModify={canModify}
          />
        </div>
      ) : (
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Propriété concernée"
            value={proprieteId}
            onChange={(e) => {
              const pid = Number(e.target.value);
              setProprieteId(pid);
              const prop = proprietes.find((p) => p.id === pid);
              if (prop) setProprietaireId(prop.proprietaireId);
            }}
            options={proprietes.map((prop) => ({
              value: prop.id,
              label: `${prop.nom} (${prop.localite})`,
            }))}
          />
          <Select
            label="Propriétaire mandatant"
            value={proprietaireId}
            onChange={(e) => setProprietaireId(Number(e.target.value))}
            options={proprietaires
              .filter((p) => !p.archive && !p.estRamiaGroup)
              .map((p) => ({
                value: p.id,
                label: `${p.nom} ${p.prenom || ''}`,
              }))}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
          <Input
            label="Date de début"
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            required
          />
          <Input
            label="Durée (mois)"
            type="number"
            min={1}
            value={dureeMois}
            onChange={(e) => setDureeMois(Number(e.target.value))}
            required
          />
          <Input
            label="Date d'échéance"
            type="date"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            required
          />
        </div>

        <Input
          label="Taux de commission agence (%)"
          type="number"
          min={1}
          max={50}
          step={0.5}
          value={tauxCommission}
          onChange={(e) => setTauxCommission(Number(e.target.value))}
          helper="10 % par défaut selon le barème agence"
          required
        />

        {apiConfigured && (
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-slate-700 dark:text-slate-200">
              <FileText size={14} /> Copie du contrat de mandat (optionnel)
            </div>
            <input
              ref={contratRef}
              type="file"
              accept=".pdf,.docx,image/jpeg,image/png"
              className="hidden"
              onChange={(event) => setContrat(event.target.files?.[0] ?? null)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconLeft={<Upload size={14} />}
                onClick={() => contratRef.current?.click()}
              >
                Choisir un fichier
              </Button>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {contrat
                  ? contrat.name
                  : 'PDF ou Word .docx (10 Mo), image JPEG ou PNG (5 Mo).'}
              </span>
            </div>
          </div>
        )}
      </form>
      )}
    </Modal>
  );
};
