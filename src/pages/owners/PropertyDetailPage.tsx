import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { UnitModalForm } from '@/components/modals/UnitModalForm';
import { LeaseCreateModal } from '@/components/modals/LeaseCreateModal';
import { formatFCFA } from '@/utils/currency';
import {
  ArrowLeft,
  Plus,
  Key,
  FileCheck,
  Building,
  Zap,
  Droplet,
  ExternalLink,
} from 'lucide-react';

export const PropertyDetailPage: React.FC = () => {
  const { state, setActiveScreen, addLogement, addBail } = useAppStore();

  const propertyId = state.selectedPropertyId || (state.proprietes[0]?.id ?? 1);
  const property = state.proprietes.find((p) => p.id === propertyId);
  const owner = property ? state.proprietaires.find((p) => p.id === property.proprietaireId) : null;
  const mandat = property ? state.mandats.find((m) => m.proprieteId === property.id && m.actif) : null;

  const logements = state.logements.filter((l) => l.proprieteId === propertyId);
  const [activeTab, setActiveTab] = useState<'logements' | 'documents' | 'historique'>('logements');

  // Modales
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showCreateLease, setShowCreateLease] = useState(false);
  const [selectedUnitForLease, setSelectedUnitForLease] = useState<number | undefined>();

  if (!property) {
    return (
      <div style={{ padding: '30px' }}>
        <p>Propriété introuvable.</p>
        <Button variant="outline" onClick={() => setActiveScreen('owners')}>
          Retour aux propriétaires
        </Button>
      </div>
    );
  }

  const occupesCount = logements.filter((l) => l.statut === 'OCCUPE').length;
  const vacantsCount = logements.filter((l) => l.statut === 'VACANT').length;
  const loyerTotalPotentiel = logements.reduce((s, l) => s + l.loyerMensuel, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. Fil d'Ariane & Retour */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
        <button
          onClick={() => setActiveScreen('owners')}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#1565C0', fontWeight: 600 }}
        >
          <ArrowLeft size={16} />
          <span>Propriétaires</span>
        </button>
        <span style={{ color: '#8FA4CC' }}>/</span>
        <span style={{ color: '#5A6A85' }}>{owner ? `${owner.nom} ${owner.prenom || ''}` : 'Propriétaire'}</span>
        <span style={{ color: '#8FA4CC' }}>/</span>
        <span style={{ color: '#0D204C', fontWeight: 600 }}>{property.nom}</span>
      </div>

      {/* 2. Carte En-tête Propriété */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '16px',
          border: '1px solid #DDE3F0',
          padding: '24px 28px',
          boxShadow: '0 2px 8px rgba(13, 32, 76, 0.05)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '12px',
                backgroundColor: '#EAF0FB',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Building size={32} color="#1565C0" />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
                  {property.nom}
                </h2>
                {owner?.estRamiaGroup ? (
                  <Badge variant="actif">Patrimoine propre</Badge>
                ) : (
                  <Badge variant="neutre">Propriété de tiers</Badge>
                )}
              </div>

              <div style={{ fontSize: '13px', color: '#5A6A85', marginTop: '4px' }}>
                {property.localite} {property.adresse ? `· ${property.adresse}` : ''} · <strong>{property.nombreLogements} logements déclarés</strong> ({logements.length} configurés)
              </div>

              <div style={{ fontSize: '12px', color: '#8FA4CC', marginTop: '2px' }}>
                Propriétaire bailleur : <strong style={{ color: '#0D204C' }}>{owner?.nom} {owner?.prenom || ''}</strong> ({owner?.telephone})
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <Button
              variant="primary"
              iconLeft={<Plus size={16} />}
              onClick={() => setShowAddUnit(true)}
            >
              Ajouter un logement
            </Button>
          </div>
        </div>

        {/* Bloc Mandat & Chiffres clés */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
            marginTop: '20px',
            paddingTop: '20px',
            borderTop: '1px solid #F1F5F9',
          }}
        >
          <div style={{ backgroundColor: '#F8FAFD', padding: '12px 16px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Mandat de gestion</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0D204C', marginTop: '2px' }}>
              {mandat ? `Mandat #${mandat.id} (${mandat.tauxCommission}%)` : 'Gestion directe agence'}
            </div>
            <div style={{ fontSize: '11px', color: '#8FA4CC' }}>
              {mandat ? `Valable jusqu'au ${mandat.dateFin}` : 'Sans intermédiaire'}
            </div>
          </div>

          <div style={{ backgroundColor: '#F8FAFD', padding: '12px 16px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Taux d'occupation</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#1A6B3E', marginTop: '2px' }}>
              {occupesCount} / {logements.length} occupés ({logements.length > 0 ? Math.round((occupesCount / logements.length) * 100) : 0}%)
            </div>
            <div style={{ fontSize: '11px', color: '#8FA4CC' }}>{vacantsCount} logement(s) vacant(s)</div>
          </div>

          <div style={{ backgroundColor: '#F8FAFD', padding: '12px 16px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#5A6A85', textTransform: 'uppercase' }}>Potentiel locatif total</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0D204C', marginTop: '2px' }}>
              {formatFCFA(loyerTotalPotentiel)} / mois
            </div>
            <div style={{ fontSize: '11px', color: '#8FA4CC' }}>Hors charges additionnelles</div>
          </div>
        </div>
      </div>

      {/* 3. Onglets : Logements / Documents / Historique */}
      <div style={{ display: 'flex', borderBottom: '1px solid #DDE3F0', gap: '24px' }}>
        <button
          onClick={() => setActiveTab('logements')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'logements' ? 700 : 500,
            color: activeTab === 'logements' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'logements' ? '2px solid #1565C0' : 'none',
          }}
        >
          Logements ({logements.length})
        </button>
        <button
          onClick={() => setActiveTab('documents')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'documents' ? 700 : 500,
            color: activeTab === 'documents' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'documents' ? '2px solid #1565C0' : 'none',
          }}
        >
          Documents & Contrats
        </button>
        <button
          onClick={() => setActiveTab('historique')}
          style={{
            padding: '10px 4px',
            fontSize: '14px',
            fontWeight: activeTab === 'historique' ? 700 : 500,
            color: activeTab === 'historique' ? '#1565C0' : '#5A6A85',
            borderBottom: activeTab === 'historique' ? '2px solid #1565C0' : 'none',
          }}
        >
          Historique des travaux & incidents
        </button>
      </div>

      {/* 4. Table des logements */}
      {activeTab === 'logements' && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #DDE3F0',
            overflow: 'hidden',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', fontSize: '12px', color: '#5A6A85', textTransform: 'uppercase' }}>
                <th style={{ padding: '14px 20px', fontWeight: 600 }}>Porte / Désignation</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Type</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Loyer mensuel</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Occupation & Locataire</th>
                <th style={{ padding: '14px 16px', fontWeight: 600 }}>Compteurs (CIE / Eau)</th>
                <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {logements.map((log) => {
                const bailActif = state.baux.find((b) => b.logementId === log.id && b.statut === 'ACTIF');
                const locataire = bailActif ? state.locataires.find((loc) => loc.id === bailActif.locataireId) : null;

                return (
                  <tr
                    key={log.id}
                    style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F8FAFD'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                  >
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ fontWeight: 700, color: '#0D204C' }}>{log.designation}</div>
                      <div style={{ fontSize: '11px', color: '#8FA4CC' }}>{log.code}</div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 600, color: '#0D204C' }}>{log.type}</div>
                      {log.description && <div style={{ fontSize: '11px', color: '#5A6A85' }}>{log.description}</div>}
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ fontWeight: 700, color: '#0D204C' }}>{formatFCFA(log.loyerMensuel)}</div>
                    </td>

                    <td style={{ padding: '14px 16px' }}>
                      {log.statut === 'OCCUPE' && locataire ? (
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Badge variant="actif">Occupé</Badge>
                            <span style={{ fontWeight: 600, color: '#0D204C' }}>{locataire.prenom} {locataire.nom}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: '#8FA4CC', marginTop: '2px' }}>
                            Bail actif depuis {bailActif?.dateEntree}
                          </div>
                        </div>
                      ) : (
                        <Badge variant="neutre">Vacant</Badge>
                      )}
                    </td>

                    <td style={{ padding: '14px 16px', fontSize: '12px', color: '#5A6A85' }}>
                      {log.compteurElectricite && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <Zap size={12} color="#E8631A" />
                          <span>CIE : {log.compteurElectricite}</span>
                        </div>
                      )}
                      {log.compteurEau && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <Droplet size={12} color="#1565C0" />
                          <span>SOD : {log.compteurEau}</span>
                        </div>
                      )}
                      {!log.compteurElectricite && !log.compteurEau && (
                        <span style={{ color: '#8FA4CC' }}>Non renseignés</span>
                      )}
                    </td>

                    <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                      {log.statut === 'OCCUPE' && locataire ? (
                        <button
                          onClick={() => {
                            setActiveScreen('tenant_detail', { tenantId: locataire.id });
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#1565C0',
                            backgroundColor: '#EAF0FB',
                            padding: '6px 12px',
                            borderRadius: '6px',
                          }}
                        >
                          <span>Dossier locataire</span>
                          <ExternalLink size={12} />
                        </button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          iconLeft={<Key size={14} />}
                          onClick={() => {
                            setSelectedUnitForLease(log.id);
                            setShowCreateLease(true);
                          }}
                        >
                          Attribuer le bail
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {logements.length === 0 && (
            <div style={{ padding: '36px', textAlign: 'center', color: '#8FA4CC' }}>
              Aucun logement enregistré dans cette propriété pour le moment.
            </div>
          )}
        </div>
      )}

      {activeTab === 'documents' && (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', color: '#0D204C', marginBottom: '16px' }}>
            Documents numérisés rattachés
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileCheck size={20} color="#1565C0" />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>Contrat de mandat de gestion signé</div>
                  <div style={{ fontSize: '11px', color: '#8FA4CC' }}>Mandat #{mandat?.id || 'Direct'}</div>
                </div>
              </div>
              <span style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600 }}>Archivé localement</span>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'historique' && (
        <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', color: '#0D204C', marginBottom: '16px' }}>
            Historique des interventions et travaux
          </h3>
          <p style={{ fontSize: '13px', color: '#5A6A85' }}>
            Aucun gros travaux n'a été consigné sur cette propriété récemment. Les factures d'artisans seront gérées dans le module Travaux (Lot 3).
          </p>
        </div>
      )}

      {/* Modale ajout logement */}
      {showAddUnit && (
        <UnitModalForm
          isOpen={showAddUnit}
          onClose={() => setShowAddUnit(false)}
          onSubmit={(data) => addLogement(data)}
          proprieteId={property.id}
          existingCount={logements.length}
        />
      )}

      {/* Modale attribution bail */}
      {showCreateLease && (
        <LeaseCreateModal
          isOpen={showCreateLease}
          onClose={() => setShowCreateLease(false)}
          onSubmit={(data) => addBail(data)}
          locataires={state.locataires}
          logements={state.logements}
          proprietes={state.proprietes}
          defaultLogementId={selectedUnitForLease}
        />
      )}
    </div>
  );
};
