import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Role, Utilisateur, DroitFonction, NiveauDroit, Propriete } from '@/types';
import { MODULES_ACCES, droitsDepuisRole } from '@/config/accessModules';
import { Shield } from 'lucide-react';

export interface UserFormData {
  identifiant: string;
  nom: string;
  prenom: string;
  role: Role;
  proprietesAutorisees?: number[];
  droitsPersonnalises?: DroitFonction[];
  questionSecrete?: string;
  reponseSecrete?: string;
}

interface UserModalFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (user: UserFormData) => void;
  roles: Role[];
  proprietes?: Propriete[];
  initialData?: Utilisateur | null;
}

function normaliserDroits(
  droits: DroitFonction[],
  role: Role,
  compteProtege: boolean
): DroitFonction[] {
  const base = droits.length > 0 ? droits : droitsDepuisRole(role);
  return MODULES_ACCES.map((module) => {
    const niveau = base.find((droit) => droit.fonction === module.fonction)?.niveau ?? 'AUCUN';
    return {
      fonction: module.fonction,
      niveau: module.fonction === 'ADMINISTRATION' && !compteProtege ? 'AUCUN' : niveau,
    };
  });
}

export const UserModalForm: React.FC<UserModalFormProps> = ({
  isOpen,
  onClose,
  onSubmit,
  roles,
  proprietes = [],
  initialData,
}) => {
  const roleInitial = (initialData?.role ??
    roles.find((role) => !role.protege) ??
    roles[0]) as Role;
  const estProtege = Boolean(initialData?.role.protege);
  const activeProperties = proprietes.filter((property) => !property.archive);
  const [identifiant, setIdentifiant] = useState(initialData?.identifiant || '');
  const [nom, setNom] = useState(initialData?.nom || '');
  const [prenom, setPrenom] = useState(initialData?.prenom || '');
  const [roleId, setRoleId] = useState<number>(roleInitial?.id ?? 2);
  const [droits, setDroits] = useState<DroitFonction[]>(() =>
    normaliserDroits(initialData?.droitsPersonnalises ?? [], roleInitial, estProtege)
  );
  const [proprietesRestreintes, setProprietesRestreintes] = useState<number[]>(
    initialData?.proprietesAutorisees ?? []
  );

  const rolesDisponibles = roles.filter(
    (role) => !role.protege || role.id === initialData?.role.id
  );

  const handleRoleChange = (nextRoleId: number) => {
    setRoleId(nextRoleId);
    const nextRole = roles.find((role) => role.id === nextRoleId);
    if (nextRole) setDroits(normaliserDroits([], nextRole, estProtege));
  };

  const handleNiveauChange = (fonction: string, niveau: NiveauDroit) => {
    setDroits((current) =>
      current.map((droit) => (droit.fonction === fonction ? { ...droit, niveau } : droit))
    );
  };

  const handleAccesChange = (fonction: string, actif: boolean) => {
    setDroits((current) =>
      current.map((droit) => {
        if (droit.fonction !== fonction) return droit;
        if (!actif) return { ...droit, niveau: 'AUCUN' };
        return { ...droit, niveau: droit.niveau === 'AUCUN' ? 'LECTURE' : droit.niveau };
      })
    );
  };

  const togglePropertyScope = (propertyId: number) => {
    if (estProtege) return;
    if (proprietesRestreintes.length === 0) {
      // Passe de "toutes" à toutes sauf celle décochée
      setProprietesRestreintes(
        activeProperties.filter((p) => p.id !== propertyId).map((p) => p.id)
      );
      return;
    }
    if (proprietesRestreintes.includes(propertyId)) {
      setProprietesRestreintes(proprietesRestreintes.filter((id) => id !== propertyId));
      return;
    }
    const next = [...proprietesRestreintes, propertyId];
    setProprietesRestreintes(
      next.length >= activeProperties.length ? [] : next
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifiant.trim() || !nom.trim() || !prenom.trim()) return;

    const selectedRole = roles.find((r) => r.id === Number(roleId)) || roleInitial;
    const droitsSoumis = estProtege
      ? undefined
      : droits.map((droit) => (
          droit.fonction === 'ADMINISTRATION'
            ? { ...droit, niveau: 'AUCUN' as NiveauDroit }
            : droit
        ));

    onSubmit({
      identifiant: identifiant.trim().toLowerCase(),
      nom: nom.trim(),
      prenom: prenom.trim(),
      role: selectedRole,
      proprietesAutorisees: estProtege
        ? initialData?.proprietesAutorisees || []
        : proprietesRestreintes,
      droitsPersonnalises: droitsSoumis,
      questionSecrete: initialData?.questionSecrete,
      reponseSecrete: initialData?.reponseSecrete,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Modifier l'utilisateur" : 'Créer un utilisateur agence'}
      subtitle="Les comptes sont créés par la directrice pour chaque collaborateur."
      maxWidth="760px"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Annuler
          </Button>
          <Button variant="primary" onClick={handleSubmit} type="button">
            {initialData ? 'Enregistrer' : 'Créer le compte'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Identifiant de connexion"
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            placeholder="ex: p.koffi"
            required
            disabled={estProtege}
          />
          <Select
            label="Rôle attribué"
            value={roleId}
            onChange={(e) => handleRoleChange(Number(e.target.value))}
            options={rolesDisponibles.map((r) => ({
              value: r.id,
              label: `${r.nom}`,
            }))}
            disabled={estProtege}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Nom"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="ex: KOFFI"
            required
          />
          <Input
            label="Prénom"
            value={prenom}
            onChange={(e) => setPrenom(e.target.value)}
            placeholder="ex: Patrick"
            required
          />
        </div>

        {estProtege && (
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-[12px] text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-300">
            <Shield size={15} className="mt-0.5 shrink-0" />
            <span>
              Le compte de la directrice est protégé : ses droits, son rôle et son identifiant ne
              peuvent pas être restreints.
            </span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
              Accès par module
            </div>
            <p className="text-[12px] text-slate-500">
              Cochez « Accès », puis choisissez Lecture seule ou Modification. Le module
              Administration reste réservé à la directrice.
            </p>
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-900">
                <tr>
                  <th className="px-3.5 py-2 font-medium">Module</th>
                  <th className="px-3 py-2 font-medium">Accès</th>
                  <th className="px-3 py-2 font-medium">Niveau d&apos;accès</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MODULES_ACCES.map((module) => {
                  const niveau =
                    droits.find((droit) => droit.fonction === module.fonction)?.niveau ?? 'AUCUN';
                  const reserve = module.fonction === 'ADMINISTRATION' && !estProtege;
                  const actif = niveau !== 'AUCUN';
                  return (
                    <tr
                      key={module.fonction}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-3.5 py-2">
                        <div className="font-medium text-slate-700 dark:text-slate-300">
                          {module.label}
                        </div>
                        {reserve && (
                          <div className="text-[11px] text-slate-400">
                            Réservé à la directrice
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <label className="inline-flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={actif}
                            onChange={(event) =>
                              handleAccesChange(module.fonction, event.target.checked)
                            }
                            disabled={estProtege || reserve}
                            aria-label={`${module.label} : accès`}
                            className="h-4 w-4 rounded accent-[#0071D7] disabled:cursor-not-allowed disabled:opacity-60"
                          />
                          <span className="text-[12px] text-slate-600 dark:text-slate-400">
                            {actif ? 'Autorisé' : 'Aucun accès'}
                          </span>
                        </label>
                      </td>
                      <td className="px-3 py-2">
                        {actif && !reserve ? (
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="radio"
                                name={`niveau-${module.fonction}`}
                                value="LECTURE"
                                checked={niveau === 'LECTURE'}
                                onChange={() => handleNiveauChange(module.fonction, 'LECTURE')}
                                disabled={estProtege}
                                className="h-4 w-4 accent-[#0071D7] disabled:cursor-not-allowed disabled:opacity-60"
                              />
                              <span className="text-[12px] text-slate-600 dark:text-slate-400">
                                Lecture seule
                              </span>
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5">
                              <input
                                type="radio"
                                name={`niveau-${module.fonction}`}
                                value="MODIFICATION"
                                checked={niveau === 'MODIFICATION'}
                                onChange={() => handleNiveauChange(module.fonction, 'MODIFICATION')}
                                disabled={estProtege}
                                className="h-4 w-4 accent-[#0071D7] disabled:cursor-not-allowed disabled:opacity-60"
                              />
                              <span className="text-[12px] text-slate-600 dark:text-slate-400">
                                Modification
                              </span>
                            </label>
                          </div>
                        ) : (
                          <span className="text-[12px] text-slate-400">
                            {reserve ? 'Direction uniquement' : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {activeProperties.length > 0 && (
          <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                  Restriction par propriété
                </div>
                <p className="text-[12px] text-slate-500">
                  {proprietesRestreintes.length === 0
                    ? 'Accès à toutes les propriétés (aucune restriction).'
                    : `${proprietesRestreintes.length} propriété(s) autorisée(s).`}
                </p>
              </div>
              {!estProtege && proprietesRestreintes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setProprietesRestreintes([])}
                  className="text-[12px] font-medium text-[#0071D7] hover:underline"
                >
                  Tout autoriser
                </button>
              )}
            </div>
            <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {activeProperties.map((property) => {
                const isAllowed =
                  proprietesRestreintes.length === 0 ||
                  proprietesRestreintes.includes(property.id);
                return (
                  <label
                    key={property.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-[12px] hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  >
                    <input
                      type="checkbox"
                      checked={isAllowed}
                      disabled={estProtege}
                      onChange={() => togglePropertyScope(property.id)}
                      className="h-3.5 w-3.5 rounded accent-[#0071D7] disabled:cursor-not-allowed"
                    />
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      {property.nom}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <p className="text-[12px] text-slate-500">
          {initialData
            ? 'Le mot de passe actuel reste inchangé. Utilisez « Réinitialiser le mot de passe » pour générer un mot de passe temporaire.'
            : 'Un mot de passe temporaire sera généré et affiché une seule fois après validation par la directrice.'}
        </p>
      </form>
    </Modal>
  );
};
