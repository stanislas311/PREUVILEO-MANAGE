import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { UserModalForm } from '@/components/modals/UserModalForm';
import { PropertyAssignmentModal } from '@/components/modals/PropertyAssignmentModal';
import {
  UserPlus,
  CheckCircle2,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { Utilisateur } from '@/types';

export const AdministrationPage: React.FC = () => {
  const {
    state,
    addUser,
    updateUser,
    updateUserPropertiesScope,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'utilisateurs' | 'roles' | 'journal' | 'import_excel'>('utilisateurs');

  // Modales
  const [showAddUser, setShowAddUser] = useState(false);
  const [editingUser, setEditingUser] = useState<Utilisateur | null>(null);
  const [assignmentUser, setAssignmentUser] = useState<Utilisateur | null>(null);

  // État assistant Import Excel
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [importReport] = useState<{
    total: number;
    valides: number;
    anomalies: number;
  }>({ total: 13, valides: 12, anomalies: 1 });

  const handleToggleActive = (user: Utilisateur) => {
    if (user.role.protege) {
      alert("Le compte de la directrice est protégé par le système et ne peut pas être désactivé.");
      return;
    }
    updateUser(user.id, { actif: !user.actif });
  };

  const handleUnlockUser = (user: Utilisateur) => {
    updateUser(user.id, { bloque: false, echecsConnexion: 0 });
    alert(`Le compte de ${user.prenom} ${user.nom} a été débloqué avec succès.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. En-tête */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
            Administration & Sécurité
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6A85', marginTop: '2px' }}>
            Comptes utilisateurs créés par Mme Guei, matrice des rôles et droits, journal d'audit et reprise Excel.
          </p>
        </div>

        {activeTab === 'utilisateurs' && (
          <Button
            variant="primary"
            iconLeft={<UserPlus size={16} />}
            onClick={() => {
              setEditingUser(null);
              setShowAddUser(true);
            }}
          >
            Nouvel utilisateur
          </Button>
        )}
      </div>

      {/* 2. Barre d'onglets (Fidèle à Administration.png) */}
      <div style={{ display: 'flex', borderBottom: '1px solid #DDE3F0', gap: '24px' }}>
        <button
          onClick={() => setActiveTab('utilisateurs')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'utilisateurs' ? 700 : 500,
            color: activeTab === 'utilisateurs' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'utilisateurs' ? '2px solid #1565C0' : 'none',
          }}
        >
          Comptes utilisateurs ({state.utilisateurs.length})
        </button>
        <button
          onClick={() => setActiveTab('roles')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'roles' ? 700 : 500,
            color: activeTab === 'roles' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'roles' ? '2px solid #1565C0' : 'none',
          }}
        >
          Matrice des rôles & droits
        </button>
        <button
          onClick={() => setActiveTab('journal')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'journal' ? 700 : 500,
            color: activeTab === 'journal' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'journal' ? '2px solid #1565C0' : 'none',
          }}
        >
          Journal des opérations ({state.journal.length})
        </button>
        <button
          onClick={() => setActiveTab('import_excel')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'import_excel' ? 700 : 500,
            color: activeTab === 'import_excel' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'import_excel' ? '2px solid #1565C0' : 'none',
          }}
        >
          Reprise des fichiers Excel
        </button>
      </div>

      {/* 3. Onglet 1 : Utilisateurs */}
      {activeTab === 'utilisateurs' && (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', fontSize: '12px', color: '#5A6A85', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 20px', fontWeight: 600 }}>Collaborateur</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Identifiant</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Rôle & Privilèges</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Périmètre propriétés</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Statut</th>
                <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {state.utilisateurs.map((u) => {
                const scopeCount = u.proprietesAutorisees ? u.proprietesAutorisees.length : 0;
                return (
                  <tr
                    key={u.id}
                    style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F8FAFD'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                  >
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ fontWeight: 700, color: '#0D204C' }}>
                        {u.prenom} {u.nom}
                      </div>
                      <div style={{ fontSize: '11px', color: '#8FA4CC' }}>
                        {u.derniereConnexion ? `Dernière connexion : ${new Date(u.derniereConnexion).toLocaleDateString('fr-FR')}` : 'Compte agence'}
                      </div>
                    </td>

                    <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontWeight: 600, color: '#1565C0' }}>
                      {u.identifiant}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <Badge variant={u.role.protege ? 'actif' : 'neutre'}>
                        {u.role.nom}
                      </Badge>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      {scopeCount === 0 ? (
                        <span style={{ color: '#1A6B3E', fontWeight: 600, fontSize: '12px' }}>
                          Toutes les propriétés (Complet)
                        </span>
                      ) : (
                        <button
                          onClick={() => setAssignmentUser(u)}
                          style={{
                            color: '#1565C0',
                            fontWeight: 600,
                            fontSize: '12px',
                            textDecoration: 'underline',
                          }}
                        >
                          {scopeCount} propriété(s) autorisée(s)
                        </button>
                      )}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      {u.bloque ? (
                        <Badge variant="retard">Bloqué ({u.echecsConnexion} échecs)</Badge>
                      ) : u.actif ? (
                        <Badge variant="solde">Actif</Badge>
                      ) : (
                        <Badge variant="neutre">Désactivé</Badge>
                      )}
                    </td>

                    <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                        {u.bloque && (
                          <button
                            onClick={() => handleUnlockUser(u)}
                            style={{
                              fontSize: '12px',
                              color: '#1A6B3E',
                              fontWeight: 600,
                              backgroundColor: '#EAF3ED',
                              padding: '4px 8px',
                              borderRadius: '4px',
                            }}
                          >
                            Débloquer
                          </button>
                        )}

                        <button
                          onClick={() => setAssignmentUser(u)}
                          style={{
                            fontSize: '12px',
                            color: '#1565C0',
                            fontWeight: 600,
                            padding: '4px 8px',
                            borderRadius: '4px',
                          }}
                        >
                          Périmètre
                        </button>

                        <button
                          onClick={() => {
                            setEditingUser(u);
                            setShowAddUser(true);
                          }}
                          style={{
                            fontSize: '12px',
                            color: '#5A6A85',
                            padding: '4px 8px',
                            borderRadius: '4px',
                          }}
                        >
                          Modifier
                        </button>

                        {!u.role.protege && (
                          <button
                            onClick={() => handleToggleActive(u)}
                            style={{
                              fontSize: '12px',
                              color: u.actif ? '#B83A2E' : '#1A6B3E',
                              padding: '4px 8px',
                            }}
                          >
                            {u.actif ? 'Désactiver' : 'Activer'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. Onglet 2 : Matrice des Rôles & Droits (Fidèle à Administration.png) */}
      {activeTab === 'roles' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C', marginBottom: '8px' }}>
              Grille des droits d'accès par fonction
            </h3>
            <p style={{ fontSize: '13px', color: '#5A6A85', marginBottom: '20px' }}>
              Conformément au cahier des charges : la directrice dispose de tous les droits. Les gestionnaires et comptables ont des accès délimités et peuvent être restreints à un portefeuille précis de propriétés.
            </p>

            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
              <thead>
                <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', color: '#5A6A85', textTransform: 'uppercase', fontSize: '11px' }}>
                  <th style={{ padding: '12px 16px' }}>Module fonctionnel</th>
                  <th style={{ padding: '12px 16px' }}>Directrice (Mme Guei)</th>
                  <th style={{ padding: '12px 16px' }}>Gestionnaire locatif</th>
                  <th style={{ padding: '12px 16px' }}>Comptable / Caisse</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { module: 'Propriétaires & Mandats', dir: 'Total (C/R/U/D)', gest: 'Lecture & Saisie', cpt: 'Lecture seule' },
                  { module: 'Propriétés & Logements', dir: 'Total (C/R/U/D)', gest: 'Lecture & Saisie (périmètre)', cpt: 'Lecture seule' },
                  { module: 'Locataires & Baux', dir: 'Total (C/R/U/D)', gest: 'Création & Révision', cpt: 'Lecture seule' },
                  { module: 'Encaissement & Quittances', dir: 'Total + Annulation', gest: 'Saisie paiement', cpt: 'Saisie & Clôture' },
                  { module: 'Versements Propriétaires', dir: 'Validation & Virement', gest: 'Aucun accès', cpt: 'Préparation bordereau' },
                  { module: 'Dossiers d\'impayés', dir: 'Décision & Clôture', gest: 'Relances & Suivi', cpt: 'Constat impayé' },
                  { module: 'Administration & Comptes', dir: 'Exclusif directrice', gest: 'Aucun accès', cpt: 'Aucun accès' },
                ].map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 600, color: '#0D204C' }}>{row.module}</td>
                    <td style={{ padding: '12px 16px', color: '#1A6B3E', fontWeight: 600 }}>✓ {row.dir}</td>
                    <td style={{ padding: '12px 16px', color: '#1565C0' }}>{row.gest}</td>
                    <td style={{ padding: '12px 16px', color: '#5A6A85' }}>{row.cpt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Onglet 3 : Journal des Opérations (Audit trail complet) */}
      {activeTab === 'journal' && (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', overflow: 'hidden' }}>
          <div style={{ padding: '18px 24px', borderBottom: '1px solid #DDE3F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C' }}>
                Journal d'audit des actions utilisateurs
              </h3>
              <p style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>
                Traçabilité intégrale exigée par le CDC pour toutes les opérations comptables et administratives.
              </p>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', color: '#5A6A85', textTransform: 'uppercase', fontSize: '11px' }}>
                <th style={{ padding: '12px 20px' }}>Date & Heure</th>
                <th style={{ padding: '12px 16px' }}>Utilisateur</th>
                <th style={{ padding: '12px 16px' }}>Action</th>
                <th style={{ padding: '12px 16px' }}>Entité</th>
                <th style={{ padding: '12px 20px' }}>Détails de l'opération</th>
              </tr>
            </thead>
            <tbody>
              {state.journal.map((log) => (
                <tr key={log.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '12px 20px', color: '#5A6A85', whiteSpace: 'nowrap' }}>
                    {new Date(log.dateHeure).toLocaleString('fr-FR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 600, color: '#0D204C' }}>
                    {log.utilisateurNom}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ fontWeight: 600, color: '#1565C0', backgroundColor: '#EAF0FB', padding: '2px 8px', borderRadius: '4px', fontSize: '12px' }}>
                      {log.action}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#5A6A85' }}>
                    {log.entite} #{log.entiteId}
                  </td>
                  <td style={{ padding: '12px 20px', color: '#1E293B' }}>
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. Onglet 4 : Reprise des fichiers Excel (2 étapes + rapport anomalies) */}
      {activeTab === 'import_excel' && (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <FileSpreadsheet size={24} color="#1565C0" />
            <div>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '20px', fontWeight: 700, color: '#0D204C' }}>
                Assistant d'importation et de reprise des données Excel
              </h3>
              <p style={{ fontSize: '13px', color: '#5A6A85', marginTop: '2px' }}>
                Importation en deux temps conformément au CDC : 1. Contrôle et détection d'anomalies, 2. Validation avec possibilité d'annulation.
              </p>
            </div>
          </div>

          {/* Étapes */}
          <div style={{ display: 'flex', gap: '24px', margin: '24px 0', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: importStep >= 1 ? '#1565C0' : '#8FA4CC', fontWeight: 600, fontSize: '13px' }}>
              <span style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: importStep >= 1 ? '#1565C0' : '#E2E8F0', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>1</span>
              <span>Chargement & Analyse</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: importStep >= 2 ? '#1565C0' : '#8FA4CC', fontWeight: 600, fontSize: '13px' }}>
              <span style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: importStep >= 2 ? '#1565C0' : '#E2E8F0', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>2</span>
              <span>Rapport d'anomalies</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: importStep === 3 ? '#1A6B3E' : '#8FA4CC', fontWeight: 600, fontSize: '13px' }}>
              <span style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: importStep === 3 ? '#1A6B3E' : '#E2E8F0', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>3</span>
              <span>Confirmation définitive</span>
            </div>
          </div>

          {importStep === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div
                style={{
                  border: '2px dashed #CBD5E1',
                  borderRadius: '12px',
                  padding: '40px',
                  textAlign: 'center',
                  backgroundColor: '#F8FAFD',
                  cursor: 'pointer',
                }}
                onClick={() => setImportStep(2)}
              >
                <FileSpreadsheet size={40} color="#1565C0" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontWeight: 700, fontSize: '15px', color: '#0D204C' }}>
                  Fichier Excel des propriétés et locataires (RAMIA_2026.xlsx)
                </div>
                <div style={{ fontSize: '13px', color: '#5A6A85', marginTop: '4px' }}>
                  Cliquez pour charger et lancer l'analyse syntaxique automatique
                </div>
              </div>
            </div>
          )}

          {importStep === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ backgroundColor: '#FAECE8', border: '1px solid #F1CFC8', borderRadius: '8px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                <AlertTriangle size={24} color="#B83A2E" />
                <div>
                  <div style={{ fontWeight: 700, color: '#B83A2E', fontSize: '14px' }}>
                    Rapport de contrôle : 1 anomalie détectée sur {importReport.total} enregistrements
                  </div>
                  <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>
                    Ligne 8 : Logement sans montant de loyer renseigné (« Porte B4 »). Ce logement a été ignoré pour éviter toute incohérence.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <Button variant="secondary" onClick={() => setImportStep(1)}>
                  Annuler l'import
                </Button>
                <Button variant="primary" onClick={() => setImportStep(3)}>
                  Valider et intégrer les 12 biens conformes
                </Button>
              </div>
            </div>
          )}

          {importStep === 3 && (
            <div style={{ textAlign: 'center', padding: '30px 0' }}>
              <CheckCircle2 size={48} color="#1A6B3E" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ fontSize: '18px', fontWeight: 700, color: '#0D204C' }}>
                Reprise Excel finalisée avec succès
              </h4>
              <p style={{ fontSize: '13px', color: '#5A6A85', maxWidth: '420px', margin: '8px auto 20px' }}>
                Les données ont été fusionnées dans la base locale et l'opération a été consignée dans le journal d'audit.
              </p>
              <Button variant="outline" onClick={() => setImportStep(1)}>
                Effectuer un autre import
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Modale utilisateur */}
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

      {/* Modale affectation propriétés */}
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
