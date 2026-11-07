import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { UserModalForm } from '@/components/modals/UserModalForm';
import { PropertyAssignmentModal } from '@/components/modals/PropertyAssignmentModal';
import { cn } from '@/lib/utils';
import {
  UserPlus,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { Utilisateur } from '@/types';

type AdminTab = 'utilisateurs' | 'roles' | 'journal' | 'import_excel';

export const AdministrationPage: React.FC = () => {
  const { state, addUser, updateUser, updateUserPropertiesScope } = useAppStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('utilisateurs');
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUser, setEditingUser] = useState<Utilisateur | null>(null);
  const [assignmentUser, setAssignmentUser] = useState<Utilisateur | null>(null);
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [importReport] = useState({ total: 13, valides: 12, anomalies: 1 });

  const handleToggleActive = (user: Utilisateur) => {
    if (user.role.protege) {
      alert("Le compte de la directrice est protégé et ne peut pas être désactivé.");
      return;
    }
    updateUser(user.id, { actif: !user.actif });
  };

  const handleUnlockUser = (user: Utilisateur) => {
    updateUser(user.id, { bloque: false, echecsConnexion: 0 });
    alert(`Le compte de ${user.prenom} ${user.nom} a été débloqué.`);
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
          activeTab === 'utilisateurs' ? (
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
                            ? `Dernière connexion · ${new Date(u.derniereConnexion).toLocaleDateString('fr-FR')}`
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
                          {u.bloque && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-emerald-700"
                              onClick={() => handleUnlockUser(u)}
                            >
                              Débloquer
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-[#0071D7]"
                            onClick={() => setAssignmentUser(u)}
                          >
                            Périmètre
                          </Button>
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
                          {!u.role.protege && (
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
                    <td className="px-3 py-2.5 font-medium text-emerald-700">✓ {dir}</td>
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

      {activeTab === 'import_excel' && (
        <div className="rentila-card p-6">
          <div className="mb-5 flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
              <FileSpreadsheet size={20} />
            </span>
            <div>
              <h3 className="rentila-section-title">Import & reprise Excel</h3>
              <p className="mt-0.5 text-[13px] text-slate-500">
                1. Analyse · 2. Anomalies · 3. Confirmation
              </p>
            </div>
          </div>

          <div className="mb-6 flex flex-wrap gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            {[
              { step: 1, label: 'Chargement' },
              { step: 2, label: 'Anomalies' },
              { step: 3, label: 'Confirmation' },
            ].map(({ step, label }) => {
              const done = importStep >= step;
              const final = importStep === 3 && step === 3;
              return (
                <div
                  key={step}
                  className={cn(
                    'flex items-center gap-2 text-[13px] font-medium',
                    done ? (final ? 'text-emerald-700' : 'text-[#0071D7]') : 'text-slate-400'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-[12px] text-white',
                      final ? 'bg-emerald-600' : done ? 'bg-[#0071D7]' : 'bg-slate-300'
                    )}
                  >
                    {step}
                  </span>
                  {label}
                </div>
              );
            })}
          </div>

          {importStep === 1 && (
            <button
              type="button"
              onClick={() => setImportStep(2)}
              className="flex w-full flex-col items-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/80 px-6 py-10 text-center transition-colors hover:border-[#0071D7]/40 hover:bg-[#0071D7]/5 dark:border-slate-700 dark:bg-slate-950/40"
            >
              <FileSpreadsheet size={36} className="mb-3 text-[#0071D7]" />
              <div className="text-[15px] font-semibold text-slate-900 dark:text-white">
                RAMIA_2026.xlsx
              </div>
              <div className="mt-1 text-[13px] text-slate-500">
                Cliquez pour charger et lancer l&apos;analyse
              </div>
            </button>
          )}

          {importStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/30">
                <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-600" />
                <div>
                  <div className="text-[14px] font-semibold text-red-700 dark:text-red-300">
                    1 anomalie sur {importReport.total} enregistrements
                  </div>
                  <p className="mt-1 text-[12px] text-slate-600 dark:text-slate-400">
                    Ligne 8 : logement sans loyer (« Porte B4 ») — ignoré pour éviter toute
                    incohérence.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setImportStep(1)}>
                  Annuler
                </Button>
                <Button variant="primary" onClick={() => setImportStep(3)}>
                  Intégrer les {importReport.valides} biens conformes
                </Button>
              </div>
            </div>
          )}

          {importStep === 3 && (
            <div className="py-8 text-center">
              <CheckCircle2 size={44} className="mx-auto mb-3 text-emerald-600" />
              <h4 className="text-[16px] font-semibold text-slate-900 dark:text-white">
                Reprise finalisée
              </h4>
              <p className="mx-auto mt-2 max-w-md text-[13px] text-slate-500">
                Données fusionnées dans la base locale et consignées au journal d&apos;audit.
              </p>
              <Button variant="outline" className="mt-5" onClick={() => setImportStep(1)}>
                Autre import
              </Button>
            </div>
          )}
        </div>
      )}

      {showAddUser && (
        <UserModalForm
          isOpen={showAddUser}
          onClose={() => setShowAddUser(false)}
          onSubmit={(data) => {
            if (editingUser) {
              updateUser(editingUser.id, data);
            } else {
              addUser(data);
            }
          }}
          roles={state.roles}
          initialData={editingUser}
        />
      )}

      {assignmentUser && (
        <PropertyAssignmentModal
          isOpen={!!assignmentUser}
          onClose={() => setAssignmentUser(null)}
          onSubmit={(userId, propIds) => updateUserPropertiesScope(userId, propIds)}
          user={assignmentUser}
          proprietes={state.proprietes}
        />
      )}
    </div>
  );
};
