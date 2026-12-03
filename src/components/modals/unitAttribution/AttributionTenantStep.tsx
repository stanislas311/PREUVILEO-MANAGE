import React from 'react';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import {
  CONFIG_PIECES_IDENTITE,
  getConfigurationPieceIdentite,
} from '@/services/identityDocumentService';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { Search, UserPlus, Users } from 'lucide-react';
import type { Candidat, Locataire, Logement, Proprietaire, Propriete } from '@/types';
import type { NouveauLocataireForm, TenantMode } from './attributionModel';
import { formatNom } from './attributionModel';

interface AttributionTenantStepProps {
  vacantUnits: Logement[];
  logementId: number;
  setLogementId: (id: number) => void;
  selectedProprietaire?: Proprietaire;
  selectedPropriete?: Propriete;
  tenantMode: TenantMode;
  setTenantMode: (mode: TenantMode) => void;
  candidatsDisponibles: Candidat[];
  candidatId: number;
  setCandidatId: (id: number) => void;
  locatairesDisponibles: Locataire[];
  rechercheLocataire: string;
  setRechercheLocataire: (value: string) => void;
  locataireId: number;
  setLocataireId: (id: number) => void;
  nouveauLocataire: NouveauLocataireForm;
  setNouveauLocataire: (value: NouveauLocataireForm) => void;
  erreursPiece: Record<string, string>;
  setErreursPiece: React.Dispatch<React.SetStateAction<Record<string, string>>>;
}

export const AttributionTenantStep: React.FC<AttributionTenantStepProps> = ({
  vacantUnits,
  logementId,
  setLogementId,
  selectedProprietaire,
  selectedPropriete,
  tenantMode,
  setTenantMode,
  candidatsDisponibles,
  candidatId,
  setCandidatId,
  locatairesDisponibles,
  rechercheLocataire,
  setRechercheLocataire,
  locataireId,
  setLocataireId,
  nouveauLocataire,
  setNouveauLocataire,
  erreursPiece,
  setErreursPiece,
}) => {
  const configPiece = getConfigurationPieceIdentite(nouveauLocataire.typeIdentite);

  return (
    <div className="space-y-5">
      <Select
        label="Logement vacant"
        value={logementId}
        onChange={(event) => setLogementId(Number(event.target.value))}
        options={vacantUnits.map((unit) => ({
          value: unit.id,
          label: `${unit.designation} · ${formatFCFA(unit.loyerMensuel)}`,
        }))}
        helper={
          selectedProprietaire
            ? `${selectedProprietaire.estRamiaGroup ? 'Propriété de RAMIA GROUP' : selectedProprietaire.nom} · ${selectedPropriete?.localite ?? ''}`
            : undefined
        }
      />

      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'CANDIDAT' as const, label: 'Candidat accepté', icon: <Users size={14} /> },
          { id: 'EXISTANT' as const, label: 'Locataire existant', icon: <Search size={14} /> },
          { id: 'NOUVEAU' as const, label: 'Nouveau locataire', icon: <UserPlus size={14} /> },
        ].map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => setTenantMode(mode.id)}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[12px] font-medium ${
              tenantMode === mode.id
                ? 'border-[#0071D7] bg-[#0071D7] text-white'
                : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {mode.icon}
            {mode.label}
          </button>
        ))}
      </div>

      {tenantMode === 'CANDIDAT' && (
        <div className="space-y-2">
          {candidatsDisponibles.length ? (
            candidatsDisponibles.map((candidat) => (
              <label
                key={candidat.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[13px] ${
                  candidatId === candidat.id
                    ? 'border-[#0071D7] bg-[#0071D7]/5'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="candidatAttribution"
                  checked={candidatId === candidat.id}
                  onChange={() => setCandidatId(candidat.id)}
                  className="mt-0.5"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {formatNom(candidat.prenom, candidat.nom)}
                    <Badge variant="actif">Accord</Badge>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-slate-500">
                    {candidat.telephone} · visite {formatDateFR(candidat.dateVisite)} à{' '}
                    {candidat.heureVisite}
                  </span>
                </span>
              </label>
            ))
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 p-4 text-[13px] text-slate-500 dark:border-slate-700">
              Aucun candidat accepté pour ce logement. Choisissez un locataire existant ou créez-en
              un.
            </p>
          )}
        </div>
      )}

      {tenantMode === 'EXISTANT' && (
        <div className="space-y-3">
          <Input
            label="Rechercher un locataire"
            value={rechercheLocataire}
            onChange={(event) => setRechercheLocataire(event.target.value)}
            placeholder="Nom, code ou téléphone"
            prefixIcon={<Search size={14} />}
          />
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {locatairesDisponibles.length ? (
              locatairesDisponibles.map((locataire) => (
                <label
                  key={locataire.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[13px] ${
                    locataireId === locataire.id
                      ? 'border-[#0071D7] bg-[#0071D7]/5'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="locataireAttribution"
                    checked={locataireId === locataire.id}
                    onChange={() => setLocataireId(locataire.id)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-semibold">
                      {formatNom(locataire.prenom, locataire.nom)}
                    </span>
                    <span className="text-[12px] text-slate-500">
                      {locataire.code} · {locataire.telephone}
                    </span>
                  </span>
                </label>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 p-4 text-[13px] text-slate-500 dark:border-slate-700">
                Aucun locataire sans bail actif ne correspond à la recherche.
              </p>
            )}
          </div>
        </div>
      )}

      {tenantMode === 'NOUVEAU' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Nom"
            value={nouveauLocataire.nom}
            onChange={(event) =>
              setNouveauLocataire({ ...nouveauLocataire, nom: event.target.value })
            }
            required
          />
          <Input
            label="Prénom"
            value={nouveauLocataire.prenom}
            onChange={(event) =>
              setNouveauLocataire({ ...nouveauLocataire, prenom: event.target.value })
            }
            required
          />
          <Input
            label="Téléphone"
            type="tel"
            value={nouveauLocataire.telephone}
            onChange={(event) =>
              setNouveauLocataire({ ...nouveauLocataire, telephone: event.target.value })
            }
            required
          />
          <Input
            label="Téléphone secondaire"
            value={nouveauLocataire.telephoneSecondaire}
            onChange={(event) =>
              setNouveauLocataire({
                ...nouveauLocataire,
                telephoneSecondaire: event.target.value,
              })
            }
          />
          <Select
            label="Type de pièce d'identité"
            value={nouveauLocataire.typeIdentite}
            onChange={(event) => {
              setNouveauLocataire({
                ...nouveauLocataire,
                typeIdentite: event.target.value,
              });
              setErreursPiece({});
            }}
            options={[
              { value: 'CNI', label: CONFIG_PIECES_IDENTITE.CNI.label },
              { value: 'Passeport', label: CONFIG_PIECES_IDENTITE.Passeport.label },
              {
                value: 'Attestation',
                label: CONFIG_PIECES_IDENTITE.Attestation.label,
              },
            ]}
            error={erreursPiece.typeIdentite}
          />
          <Input
            label={configPiece.numeroLabel}
            value={nouveauLocataire.numeroIdentite}
            onChange={(event) => {
              setNouveauLocataire({
                ...nouveauLocataire,
                numeroIdentite: event.target.value,
              });
              setErreursPiece((precedent) => ({ ...precedent, numeroIdentite: '' }));
            }}
            placeholder={configPiece.numeroPlaceholder}
            helper={configPiece.numeroHelper}
            error={erreursPiece.numeroIdentite}
          />
          {configPiece.dateField === 'dateExpirationPiece' && (
            <Input
              label={configPiece.dateLabel}
              type="date"
              value={nouveauLocataire.dateExpirationPiece}
              onChange={(event) => {
                setNouveauLocataire({
                  ...nouveauLocataire,
                  dateExpirationPiece: event.target.value,
                });
                setErreursPiece((precedent) => ({
                  ...precedent,
                  dateExpirationPiece: '',
                }));
              }}
              helper={configPiece.dateHelper}
              error={erreursPiece.dateExpirationPiece}
            />
          )}
          {configPiece.dateField === 'dateDelivrancePiece' && (
            <Input
              label={configPiece.dateLabel}
              type="date"
              value={nouveauLocataire.dateDelivrancePiece}
              onChange={(event) => {
                setNouveauLocataire({
                  ...nouveauLocataire,
                  dateDelivrancePiece: event.target.value,
                });
                setErreursPiece((precedent) => ({
                  ...precedent,
                  dateDelivrancePiece: '',
                }));
              }}
              helper={configPiece.dateHelper}
              error={erreursPiece.dateDelivrancePiece}
            />
          )}
          <Input
            label="Profession"
            value={nouveauLocataire.profession}
            onChange={(event) =>
              setNouveauLocataire({ ...nouveauLocataire, profession: event.target.value })
            }
          />
        </div>
      )}
    </div>
  );
};
