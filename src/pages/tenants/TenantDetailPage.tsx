import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { RentRevisionModal } from '@/components/modals/RentRevisionModal';
import { InspectionModal } from '@/components/modals/InspectionModal';
import { TenantModalForm } from '@/components/modals/TenantModalForm';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR, formatMoisAnnee, estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import {
  ArrowLeft,
  Phone,
  Home,
  Shield,
  FileText,
  TrendingUp,
  Clock,
  Camera,
  Edit,
} from 'lucide-react';
import { EtatDesLieux } from '@/types';

export const TenantDetailPage: React.FC = () => {
  const { state, setActiveScreen, updateLocataire } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;
  const dateParts = dateRef.split('-');
  const moisRef = parseInt(dateParts[1], 10);
  const anneeRef = parseInt(dateParts[0], 10);
  const moisCourantStr = formatMoisAnnee(moisRef, anneeRef);

  const tenantId = state.selectedTenantId || (state.locataires[0]?.id ?? 1);
  const tenant = state.locataires.find((l) => l.id === tenantId);

  // Bail actif du locataire
  const bail = tenant ? state.baux.find((b) => b.locataireId === tenant.id && b.statut === 'ACTIF') : null;
  const logement = bail ? state.logements.find((l) => l.id === bail.logementId) : null;
  const propriete = logement ? state.proprietes.find((p) => p.id === logement.proprieteId) : null;

  // Échéances du locataire
  const echeances = bail
    ? state.echeances.filter((e) => e.bailId === bail.id).sort((a, b) => b.id - a.id)
    : [];

  const echeanceMoisCourant = echeances.find((e) => e.mois === moisRef && e.annee === anneeRef);

  // États des lieux simulés
  const [inspections, setInspections] = useState<EtatDesLieux[]>([
    {
      id: 1,
      bailId: bail?.id || 1,
      type: 'ENTREE',
      date: bail?.dateEntree || '2026-01-01',
      observations: 'Logement propre, serrures révisées. Index CIE : 1420 kWh, SODECI : 315 m³.',
      photos: ['/photos/edl-1.jpg', '/photos/edl-2.jpg'],
      responsableId: 1,
    },
  ]);

  const [activeTab, setActiveTab] = useState<'echeances' | 'etats_lieux' | 'documents'>('echeances');

  // Modales
  const [showEditTenant, setShowEditTenant] = useState(false);
  const [showRentRevision, setShowRentRevision] = useState(false);
  const [showInspection, setShowInspection] = useState(false);

  if (!tenant) {
    return (
      <div style={{ padding: '30px' }}>
        <p>Locataire introuvable.</p>
        <Button variant="outline" onClick={() => setActiveScreen('tenants')}>
          Retour à la liste des locataires
        </Button>
      </div>
    );
  }

  const handleApplyRentRevision = (nouveauLoyer: number, dateEffet: string, motif: string) => {
    if (!bail) return;
    bail.loyerConvenu = nouveauLoyer;
    alert(`Le loyer a été révisé à ${formatFCFA(nouveauLoyer)} à compter du ${dateEffet} (Motif : ${motif}). Les échéances antérieures restent inchangées.`);
  };

  const handleAddInspection = (newEdl: Omit<EtatDesLieux, 'id' | 'photos'>) => {
    const fullEdl: EtatDesLieux = {
      ...newEdl,
      id: Date.now(),
      photos: ['/photos/edl-sample1.jpg', '/photos/edl-sample2.jpg'],
    };
    setInspections([fullEdl, ...inspections]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. Fil d'Ariane & Retour */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
        <button
          onClick={() => setActiveScreen('tenants')}
          style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#1565C0', fontWeight: 600 }}
        >
          <ArrowLeft size={16} />
          <span>Locataires</span>
        </button>
        <span style={{ color: '#8FA4CC' }}>/</span>
        <span style={{ color: '#0D204C', fontWeight: 600 }}>{tenant.nom} {tenant.prenom}</span>
      </div>

      {/* 2. En-tête Dossier Locataire */}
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
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
                {tenant.nom} {tenant.prenom}
              </h2>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#1565C0', backgroundColor: '#EAF0FB', padding: '2px 8px', borderRadius: '4px' }}>
                {tenant.code}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginTop: '6px', fontSize: '13px', color: '#5A6A85', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Phone size={14} color="#8FA4CC" />
                <span>{tenant.telephone} {tenant.telephoneSecondaire ? `· ${tenant.telephoneSecondaire}` : ''}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Shield size={14} color="#8FA4CC" />
                <span>{tenant.typeIdentite} : {tenant.numeroIdentite}</span>
              </div>
              {tenant.profession && (
                <div>Profession : <strong>{tenant.profession}</strong></div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <Button
              variant="outline"
              iconLeft={<Edit size={16} />}
              onClick={() => setShowEditTenant(true)}
            >
              Modifier la fiche
            </Button>
            <Button
              variant="primary"
              iconLeft={<TrendingUp size={16} />}
              onClick={() => setActiveScreen('rents')}
            >
              Enregistrer un paiement
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Layout 2 Colonnes */}
      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Colonne Gauche : Bail, Caution & Avances, Frais d'entrée */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Carte Contrat de Bail */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0D204C', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Home size={16} color="#1565C0" />
                <span>Contrat de bail</span>
              </div>
              {bail ? <Badge variant="actif">Actif</Badge> : <Badge variant="neutre">Aucun</Badge>}
            </div>

            {bail && logement && propriete ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                <div>
                  <div style={{ color: '#5A6A85', fontSize: '11px' }}>Logement occupé</div>
                  <div style={{ fontWeight: 600, color: '#0D204C' }}>{logement.designation} ({logement.type})</div>
                  <div style={{ color: '#5A6A85', fontSize: '12px' }}>{propriete.nom} · {propriete.localite}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                  <div>
                    <div style={{ color: '#5A6A85', fontSize: '11px' }}>Loyer mensuel</div>
                    <div style={{ fontWeight: 700, color: '#0D204C' }}>{formatFCFA(bail.loyerConvenu)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#5A6A85', fontSize: '11px' }}>Échéance</div>
                    <div style={{ fontWeight: 600, color: '#0D204C' }}>Le 10 du mois</div>
                  </div>
                </div>

                <div style={{ paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                  <div style={{ color: '#5A6A85', fontSize: '11px' }}>Période de validité</div>
                  <div style={{ color: '#0D204C' }}>
                    Entrée : {formatDateFR(bail.dateEntree)} {bail.dateSortie ? `· Fin : ${formatDateFR(bail.dateSortie)}` : ''}
                  </div>
                </div>

                <button
                  onClick={() => setShowRentRevision(true)}
                  style={{
                    marginTop: '8px',
                    fontSize: '12px',
                    color: '#1565C0',
                    fontWeight: 600,
                    textDecoration: 'underline',
                    textAlign: 'left',
                  }}
                >
                  Modifier le loyer (sans toucher au passé) →
                </button>
              </div>
            ) : (
              <div style={{ color: '#8FA4CC', fontSize: '13px' }}>Aucun contrat actif associé.</div>
            )}
          </div>

          {/* Carte Caution & Avances */}
          {bail && (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '20px' }}>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#0D204C', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Shield size={16} color="#1565C0" />
                <span>Caution & Avances</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid #F1F5F9' }}>
                  <span style={{ color: '#5A6A85' }}>Caution ({bail.moisCaution} mois) :</span>
                  <strong style={{ color: '#0D204C' }}>{formatFCFA(bail.montantCaution)}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid #F1F5F9' }}>
                  <span style={{ color: '#5A6A85' }}>Avances ({bail.moisAvance} mois) :</span>
                  <strong style={{ color: '#0D204C' }}>{formatFCFA(bail.montantAvance)}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid #F1F5F9' }}>
                  <span style={{ color: '#5A6A85' }}>Frais d'agence entrée :</span>
                  <strong style={{ color: '#0D204C' }}>{formatFCFA(bail.fraisEntree)}</strong>
                </div>

                <div style={{ fontSize: '11px', color: '#8FA4CC', lineHeight: 1.4, marginTop: '4px' }}>
                  💡 Lors de la sortie du locataire, la restitution de caution est calculée selon la formule : <em>Restitution = Caution versée − Coût des réparations locatives</em>.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Colonne Droite : Synthèse mois en cours, Échéances & Paiements, EDL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Synthèse du mois en cours */}
          <div
            style={{
              backgroundColor: '#EAF0FB',
              borderRadius: '12px',
              border: '1px solid #C5D4F0',
              padding: '20px 24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '15px', color: '#0D204C' }}>
                <Clock size={16} color="#1565C0" />
                <span>Situation financière du mois — {moisCourantStr}</span>
              </div>
              {echeanceMoisCourant && (
                estEnRetard(echeanceMoisCourant, dateRef) && echeanceMoisCourant.statut !== 'SOLDEE' ? (
                  <Badge variant="retard">{joursDeRetard(echeanceMoisCourant, dateRef)}j de retard</Badge>
                ) : echeanceMoisCourant.statut === 'SOLDEE' ? (
                  <Badge variant="solde">Soldé</Badge>
                ) : echeanceMoisCourant.statut === 'PARTIELLE' ? (
                  <Badge variant="partiel">Partiel</Badge>
                ) : (
                  <Badge variant="a_echoir">À échoir</Badge>
                )
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '11px', color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase' }}>Attendu</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#0D204C', marginTop: '2px' }}>
                  {formatFCFA(echeanceMoisCourant ? echeanceMoisCourant.montant : 0)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase' }}>Encaissé</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: '#1A6B3E', marginTop: '2px' }}>
                  {formatFCFA(echeanceMoisCourant ? echeanceMoisCourant.montantPaye : 0)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#5A6A85', fontWeight: 600, textTransform: 'uppercase' }}>Reste à payer</div>
                <div
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: echeanceMoisCourant && echeanceMoisCourant.resteDu > 0 ? '#B83A2E' : '#1A6B3E',
                    marginTop: '2px',
                  }}
                >
                  {formatFCFA(echeanceMoisCourant ? echeanceMoisCourant.resteDu : 0)}
                </div>
              </div>
            </div>
          </div>

          {/* Onglets : Échéances / États des lieux / Documents */}
          <div style={{ display: 'flex', borderBottom: '1px solid #DDE3F0', gap: '24px' }}>
            <button
              onClick={() => setActiveTab('echeances')}
              style={{
                padding: '10px 4px',
                fontSize: '14px',
                fontWeight: activeTab === 'echeances' ? 700 : 500,
                color: activeTab === 'echeances' ? '#1565C0' : '#5A6A85',
                borderBottom: activeTab === 'echeances' ? '2px solid #1565C0' : 'none',
              }}
            >
              Échéances & Paiements ({echeances.length})
            </button>
            <button
              onClick={() => setActiveTab('etats_lieux')}
              style={{
                padding: '10px 4px',
                fontSize: '14px',
                fontWeight: activeTab === 'etats_lieux' ? 700 : 500,
                color: activeTab === 'etats_lieux' ? '#1565C0' : '#5A6A85',
                borderBottom: activeTab === 'etats_lieux' ? '2px solid #1565C0' : 'none',
              }}
            >
              États des lieux ({inspections.length})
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
          </div>

          {/* Onglet Échéances */}
          {activeTab === 'echeances' && (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', fontSize: '12px', color: '#5A6A85', textTransform: 'uppercase' }}>
                    <th style={{ padding: '12px 18px', fontWeight: 600 }}>Période</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Date limite</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Attendu</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Encaissé</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Reste</th>
                    <th style={{ padding: '12px 14px', fontWeight: 600 }}>Situation</th>
                    <th style={{ padding: '12px 18px', fontWeight: 600, textAlign: 'right' }}>Quittance</th>
                  </tr>
                </thead>
                <tbody>
                  {echeances.map((e) => {
                    const estRetard = e.statut !== 'SOLDEE' && estEnRetard(e, dateRef);
                    const jours = estRetard ? joursDeRetard(e, dateRef) : 0;
                    const paiementsBail = state.paiements.filter((p) => p.bailId === e.bailId);
                    const derniereQuittance = state.quittances.find((q) =>
                      paiementsBail.some((p) => p.id === q.paiementId)
                    );

                    return (
                      <tr
                        key={e.id}
                        style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}
                        onMouseEnter={(elm) => { elm.currentTarget.style.backgroundColor = '#F8FAFD'; }}
                        onMouseLeave={(elm) => { elm.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                      >
                        <td style={{ padding: '14px 18px', fontWeight: 600, color: '#0D204C' }}>
                          {formatMoisAnnee(e.mois, e.annee)}
                        </td>
                        <td style={{ padding: '14px 14px', color: '#5A6A85' }}>
                          {formatDateFR(e.dateLimite)}
                        </td>
                        <td style={{ padding: '14px 14px', fontWeight: 600, color: '#0D204C' }}>
                          {formatFCFA(e.montant)}
                        </td>
                        <td style={{ padding: '14px 14px', fontWeight: 600, color: '#1A6B3E' }}>
                          {formatFCFA(e.montantPaye)}
                        </td>
                        <td style={{ padding: '14px 14px', fontWeight: 600, color: e.resteDu > 0 ? '#B83A2E' : '#1A6B3E' }}>
                          {formatFCFA(e.resteDu)}
                        </td>
                        <td style={{ padding: '14px 14px' }}>
                          {estRetard ? (
                            <Badge variant="retard">{jours}j retard</Badge>
                          ) : e.statut === 'SOLDEE' ? (
                            <Badge variant="solde">Soldé</Badge>
                          ) : e.statut === 'PARTIELLE' ? (
                            <Badge variant="partiel">Partiel</Badge>
                          ) : (
                            <Badge variant="a_echoir">À échoir</Badge>
                          )}
                        </td>
                        <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                          {derniereQuittance ? (
                            <span
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: '#1565C0',
                                backgroundColor: '#EAF0FB',
                                padding: '4px 8px',
                                borderRadius: '4px',
                                cursor: 'pointer',
                              }}
                              title="Voir la quittance numérotée"
                            >
                              N° {derniereQuittance.numero.toString().padStart(7, '0')}
                            </span>
                          ) : (
                            <span style={{ color: '#8FA4CC', fontSize: '12px' }}>Aucune</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {echeances.length === 0 && (
                <div style={{ padding: '36px', textAlign: 'center', color: '#8FA4CC' }}>
                  Aucune échéance enregistrée pour ce contrat.
                </div>
              )}
            </div>
          )}

          {/* Onglet États des lieux */}
          {activeTab === 'etats_lieux' && (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', color: '#0D204C' }}>
                  États des lieux contradictoires
                </h3>
                {bail && logement && (
                  <Button
                    variant="outline"
                    iconLeft={<Camera size={16} />}
                    onClick={() => setShowInspection(true)}
                  >
                    Nouvel état des lieux
                  </Button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {inspections.map((edl) => (
                  <div
                    key={edl.id}
                    style={{
                      border: '1px solid #DDE3F0',
                      borderRadius: '10px',
                      padding: '18px',
                      backgroundColor: '#F8FAFD',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ fontWeight: 700, fontSize: '15px', color: '#0D204C' }}>
                          {edl.type === 'ENTREE' ? "État des lieux d'entrée" : "État des lieux de sortie"}
                        </span>
                        <Badge variant="actif">Réalisé le {formatDateFR(edl.date)}</Badge>
                      </div>
                      <span style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600 }}>Contradictoire signé</span>
                    </div>

                    <div style={{ fontSize: '13px', color: '#1E293B' }}>
                      {edl.observations}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Onglet Documents */}
          {activeTab === 'documents' && (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', color: '#0D204C', marginBottom: '16px' }}>
                Pièces justificatives & Contrats signés
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <FileText size={20} color="#1565C0" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>Contrat de bail locatif d'habitation</div>
                      <div style={{ fontSize: '11px', color: '#8FA4CC' }}>Signé le {bail?.dateEntree}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600 }}>Archivé localement</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', border: '1px solid #E2E8F0', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Shield size={20} color="#1565C0" />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>Pièce d'identité ({tenant.typeIdentite})</div>
                      <div style={{ fontSize: '11px', color: '#8FA4CC' }}>N° {tenant.numeroIdentite}</div>
                    </div>
                  </div>
                  <span style={{ fontSize: '12px', color: '#1565C0', fontWeight: 600 }}>Archivé localement</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modales */}
      {showEditTenant && (
        <TenantModalForm
          isOpen={showEditTenant}
          onClose={() => setShowEditTenant(false)}
          onSubmit={(data) => updateLocataire(tenant.id, data)}
          initialData={tenant}
        />
      )}

      {showRentRevision && bail && (
        <RentRevisionModal
          isOpen={showRentRevision}
          onClose={() => setShowRentRevision(false)}
          onSubmit={handleApplyRentRevision}
          bail={bail}
          locataire={tenant}
          logement={logement || undefined}
        />
      )}

      {showInspection && bail && logement && (
        <InspectionModal
          isOpen={showInspection}
          onClose={() => setShowInspection(false)}
          onSubmit={handleAddInspection}
          bailId={bail.id}
          logementDesignation={logement.designation}
          locataireNom={`${tenant.nom} ${tenant.prenom}`}
        />
      )}
    </div>
  );
};
