import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { UserModalForm, type UserFormData } from '@/components/modals/UserModalForm';
import { PropertyAssignmentModal } from '@/components/modals/PropertyAssignmentModal';
import { TemporaryPasswordModal } from '@/components/modals/TemporaryPasswordModal';
import { ExcelImportPanel } from '@/components/admin/ExcelImportPanel';
import { useConfirmation } from '@/components/ui/confirmContext';
import { verifierDroit } from '@/utils/permissions';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  UserPlus,
} from 'lucide-react';
import { Utilisateur } from '@/types';

type AdminTab = 'utilisateurs' | 'roles' | 'journal' | 'import_excel';

type TemporaryAction =
  | { mode: 'create'; data: UserFormData }
  | { mode: 'reset'; user: Utilisateur };

export const AdministrationPage: React.FC = () => {
  const {
    state,
    chargerAdministration,
    addUser,
    updateUser,
    updateUserPropertiesScope,
    debloquerUtilisateur,
    reinitialiserMotDePasse,
    supprimerUtilisateur,
  } = useAppStore();
  const requestConfirmation = useConfirmation();

  const [activeTab, setActiveTab] = useState<AdminTab>('utilisateurs');
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUser, setEditingUser] = useState<Utilisateur | null>(null);
  const [assignmentUser, setAssignmentUser] = useState<Utilisateur | null>(null);
  const [temporaryAction, setTemporaryAction] = useState<TemporaryAction | null>(null);

  const canModifyAdmin = verifierDroit(state.currentUser, 'ADMINISTRATION', 'MODIFICATION');
  const peutAdministrer = canModifyAdmin;

  useEffect(() => {
    void chargerAdministration().catch((error: unknown) => {
      toast.error(error instanceof Error ? error.message : 'Le chargement de l’administration a échoué.');
    });
  }, [chargerAdministration]);

  const handleToggleActive = async (user: Utilisateur) => {
    if (user.role.protege) {
      toast.error('Le compte de la directrice est protégé et ne peut pas être désactivé.');
      return;
    }
    const result = await updateUser(user.id, { actif: !user.actif });
    if (result.success) {
      toast.success(user.actif ? 'Le compte a été désactivé.' : 'Le compte a été activé.');
    } else {
      toast.error(result.message ?? 'La mise à jour du compte a échoué.');
    }
  };

  const handleDeleteUser = async (user: Utilisateur) => {
    if (user.role.protege) {
      toast.error('Le compte de la directrice est protégé et ne peut pas être supprimé.');
      return;
    }
    const confirmed = await requestConfirmation({
      title: 'Supprimer ce compte ?',
      message: `Le compte de ${user.prenom} ${user.nom} ne pourra plus se connecter. L'historique de ses actions sera conservé.`,
      confirmLabel: 'Supprimer',
      cancelLabel: 'Annuler',
    });
    if (!confirmed) return;
    const result = await supprimerUtilisateur(user.id);
    if (result.success) {
      toast.success('Le compte a été supprimé.');
    } else {
      toast.error(result.message ?? 'La suppression du compte a échoué.');
    }
  };

  const handleUnlockUser = async (user: Utilisateur) => {
    const result = await debloquerUtilisateur(user.id);
    if (result.success) {
      toast.success(`Le compte de ${user.prenom} ${user.nom} a été débloqué.`);
    } else {
      toast.error(result.message ?? 'Le déblocage du compte a échoué.');
    }
  };
  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'utilisateurs', label: `Comptes (${state.utilisateurs.length})` },
    { id: 'roles', label: 'Rôles & droits' },
    { id: 'journal', label: `Journal (${state.journal.length})` },
    { id: 'import_excel', label: 'Import Excel' },
  ];

  return (
    <div className="rentila-page">
      <PageHeader
        title="Administration"
        subtitle="Comptes, matrice des droits, journal d'audit et reprise Excel"
        actions={
          activeTab === 'utilisateurs' && peutAdministrer ? (
            <Button
              variant="primary"
              size="sm"
              iconLeft={<UserPlus size={15} />}
              onClick={() => {
                setEditingUser(null);
                setShowAddUser(true);
              }}
            >
              Nouvel utilisateur
            </Button>
          ) : undefined
        }
      />

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'shrink-0 border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors',
              activeTab === tab.id
                ? 'border-[#0071D7] text-[#0071D7]'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'utilisateurs' && (
        <div className="rentila-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[13px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40">
                  <th className="px-5 py-3">Collaborateur</th>
                  <th className="px-5 py-3">Identifiant</th>
                  <th className="px-5 py-3">Rôle</th>
                  <th className="px-5 py-3">Périmètre</th>
                  <th className="px-5 py-3">Statut</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.utilisateurs.map((u) => {
                  const scopeCount = u.proprietesAutorisees?.length ?? 0;
                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="text-[13px] font-medium text-slate-900 dark:text-white">
                          {u.prenom} {u.nom}
                        </div>
                        <div className="text-[12px] text-slate-400">
                          {u.derniereConnexion
                            ? `Dernière connexion, ${new Date(u.derniereConnexion).toLocaleDateString('fr-FR')}`
                            : 'Compte agence'}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-[13px] font-medium text-[#0071D7]">
                        {u.identifiant}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={u.role.protege ? 'actif' : 'neutre'}>{u.role.nom}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-[13px]">
                        {scopeCount === 0 ? (
                          <span className="font-medium text-emerald-700">Toutes les propriétés</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAssignmentUser(u)}
                            className="font-medium text-[#0071D7] hover:underline"
                          >
                            {scopeCount} propriété(s)
                          </button>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        {u.bloque ? (
                          <Badge variant="retard">Bloqué ({u.echecsConnexion})</Badge>
                        ) : u.actif ? (
                          <Badge variant="solde">Actif</Badge>
                        ) : (
                          <Badge variant="neutre">Désactivé</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          {u.bloque && peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-emerald-700"
                              onClick={() => handleUnlockUser(u)}
                            >
                              Débloquer
                            </Button>
                          )}
                          {!u.role.protege && peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-[#0071D7]"
                              onClick={() => setAssignmentUser(u)}
                            >
                              Périmètre
                            </Button>
                          )}
                          {peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-amber-700 dark:text-amber-400"
                              onClick={() => setTemporaryAction({ mode: 'reset', user: u })}
                            >
                              Réinitialiser le mot de passe
                            </Button>
                          )}
                          {peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => {
                                setEditingUser(u);
                                setShowAddUser(true);
                              }}
                            >
                              Modifier
                            </Button>
                          )}
                          {!u.role.protege && peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className={cn(
                                'h-8 text-xs',
                                u.actif ? 'text-red-600' : 'text-emerald-700'
                              )}
                              onClick={() => handleToggleActive(u)}
                            >
                              {u.actif ? 'Désactiver' : 'Activer'}
                            </Button>
                          )}
                          {!u.role.protege && peutAdministrer && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-red-600"
                              onClick={() => handleDeleteUser(u)}
                            >
                              Supprimer
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="rentila-card overflow-hidden p-5">
          <h3 className="rentila-section-title">Grille des droits par fonction</h3>
          <p className="mt-1 mb-4 text-[13px] text-slate-500">
            La directrice dispose de tous les droits. Gestionnaires et comptables ont des accès
            délimités, éventuellement par portefeuille de biens.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 text-[12px] font-medium text-slate-500 dark:border-slate-800">
                  <th className="px-3 py-2.5">Module</th>
                  <th className="px-3 py-2.5">Directrice</th>
                  <th className="px-3 py-2.5">Gestionnaire</th>
                  <th className="px-3 py-2.5">Comptable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  ['Propriétaires & Mandats', 'Total', 'Lecture & saisie', 'Lecture'],
                  ['Propriétés & Logements', 'Total', 'Saisie (périmètre)', 'Lecture'],
                  ['Locataires & Baux', 'Total', 'Création & révision', 'Lecture'],
                  ['Encaissement & Quittances', 'Total + annulation', 'Saisie paiement', 'Saisie & clôture'],
                  ['Versements propriétaires', 'Validation', 'Aucun', 'Bordereau'],
                  ["Dossiers d'impayés", 'Décision', 'Relances', 'Constat'],
                  ['Administration', 'Exclusif', 'Aucun', 'Aucun'],
                ].map(([mod, dir, gest, cpt]) => (
                  <tr key={mod}>
                    <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                      {mod}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-emerald-700">Oui, {dir}</td>
                    <td className="px-3 py-2.5 text-[#0071D7]">{gest}</td>
                    <td className="px-3 py-2.5 text-slate-500">{cpt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'journal' && (
        <div className="rentila-card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h3 className="rentila-section-title">Journal d&apos;audit</h3>
            <p className="mt-0.5 text-[12px] text-slate-500">
              Traçabilité des opérations comptables et administratives
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[12px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Utilisateur</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Entité</th>
                  <th className="px-5 py-3">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.journal.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                      {new Date(log.dateHeure).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                      {log.utilisateurNom}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-[#0071D7]/10 px-2 py-0.5 text-[12px] font-medium text-[#0071D7]">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {log.entite} #{log.entiteId}
                    </td>
                    <td className="px-5 py-3 text-slate-700 dark:text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'import_excel' && <ExcelImportPanel />}

      {showAddUser && (
        <UserModalForm
          isOpen={showAddUser}
          onClose={() => setShowAddUser(false)}
          onSubmit={async (data) => {
            if (editingUser) {
              const result = await updateUser(editingUser.id, data);
              if (result.success) {
                toast.success('Le compte a été mis à jour.');
              } else {
                toast.error(result.message ?? 'La mise à jour du compte a échoué.');
              }
              return;
            }
            setTemporaryAction({ mode: 'create', data });
          }}
          roles={state.roles}
          proprietes={state.proprietes}
          initialData={editingUser}
        />
      )}

      {temporaryAction && (
        <TemporaryPasswordModal
          isOpen={!!temporaryAction}
          onClose={() => setTemporaryAction(null)}
          title={
            temporaryAction.mode === 'create'
              ? 'Mot de passe temporaire du nouveau compte'
              : `Réinitialiser le mot de passe de ${temporaryAction.user.prenom}`
          }
          description={
            temporaryAction.mode === 'create'
              ? `Le compte ${temporaryAction.data.identifiant} sera créé avec un mot de passe temporaire.`
              : `Un nouveau mot de passe temporaire sera généré pour ${temporaryAction.user.identifiant}.`
          }
          actionLabel={
            temporaryAction.mode === 'create' ? 'Créer le compte' : 'Générer le mot de passe'
          }
          onConfirm={(motDePasseDirectrice) =>
            temporaryAction.mode === 'create'
              ? addUser(temporaryAction.data, motDePasseDirectrice)
              : reinitialiserMotDePasse(
                  temporaryAction.user.id,
                  motDePasseDirectrice
                )
          }
        />
      )}

      {assignmentUser && (
        <PropertyAssignmentModal
          isOpen={!!assignmentUser}
          onClose={() => setAssignmentUser(null)}
          onSubmit={async (userId, propIds) => {
            const result = await updateUserPropertiesScope(userId, propIds);
            if (result.success) {
              toast.success('Le périmètre du compte a été mis à jour.');
            } else {
              toast.error(result.message ?? 'La mise à jour du périmètre a échoué.');
            }
          }}
          user={assignmentUser}
          proprietes={state.proprietes}
        />
      )}
    </div>
  );
};
