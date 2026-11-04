import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { TenantModalForm } from '@/components/modals/TenantModalForm';
import { formatFCFA } from '@/utils/currency';
import { estEnRetard, joursDeRetard, formatMoisAnnee } from '@/utils/dateUtils';
import { Search, Plus, Phone, ExternalLink, ShieldCheck } from 'lucide-react';
import { Locataire } from '@/types';

export const TenantListPage: React.FC = () => {
  const { state, setActiveScreen, addLocataire, updateLocataire } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;
  const dateParts = dateRef.split('-');
  const moisRef = parseInt(dateParts[1], 10);
  const anneeRef = parseInt(dateParts[0], 10);
  const moisCourantStr = formatMoisAnnee(moisRef, anneeRef);

  const [search, setSearch] = useState('');
  const [filterSituation, setFilterSituation] = useState('TOUS');
  const [showAddTenant, setShowAddTenant] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Locataire | null>(null);

  // Filtrage
  const filteredTenants = state.locataires.filter((loc) => {
    const fullName = `${loc.nom} ${loc.prenom}`.toLowerCase();
    const matchesSearch =
      fullName.includes(search.toLowerCase()) ||
      loc.code.toLowerCase().includes(search.toLowerCase()) ||
      loc.telephone.includes(search) ||
      (loc.profession && loc.profession.toLowerCase().includes(search.toLowerCase()));

    // Bail actif
    const bail = state.baux.find((b) => b.locataireId === loc.id && b.statut === 'ACTIF');
    const echeanceMois = bail
      ? state.echeances.find(
          (e) => e.bailId === bail.id && e.mois === moisRef && e.annee === anneeRef
        )
      : null;

    let situation = 'SANS_BAIL';
    if (bail) {
      if (!echeanceMois || echeanceMois.statut === 'SOLDEE') {
        situation = 'A_JOUR';
      } else if (estEnRetard(echeanceMois, dateRef)) {
        situation = 'EN_RETARD';
      } else if (echeanceMois.statut === 'PARTIELLE') {
        situation = 'PARTIEL';
      } else {
        situation = 'A_ECHOIR';
      }
    }

    const matchesSituation =
      filterSituation === 'TOUS' || filterSituation === situation;

    return matchesSearch && matchesSituation;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. En-tête */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
            Locataires
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6A85', marginTop: '2px' }}>
            {state.locataires.length} locataires enregistrés · {state.baux.filter(b => b.statut === 'ACTIF').length} baux actifs en cours
          </p>
        </div>

        <Button
          variant="primary"
          iconLeft={<Plus size={16} />}
          onClick={() => {
            setEditingTenant(null);
            setShowAddTenant(true);
          }}
        >
          Nouveau locataire
        </Button>
      </div>

      {/* 2. Barre de recherche et filtre */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          backgroundColor: '#FFFFFF',
          padding: '12px 18px',
          borderRadius: '10px',
          border: '1px solid #DDE3F0',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: '#F4F6FB',
            border: '1px solid #DDE3F0',
            borderRadius: '8px',
            padding: '7px 12px',
            flex: 1,
            minWidth: '240px',
          }}
        >
          <Search size={15} color="#8FA4CC" />
          <input
            type="text"
            placeholder="Rechercher par nom, téléphone, profession, code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '13px',
              color: '#1E293B',
              width: '100%',
            }}
          />
        </div>

        <select
          value={filterSituation}
          onChange={(e) => setFilterSituation(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid #DDE3F0',
            backgroundColor: '#FFFFFF',
            fontSize: '13px',
            color: '#0D204C',
          }}
        >
          <option value="TOUS">Toutes les situations financières</option>
          <option value="A_JOUR">À jour (Soldé)</option>
          <option value="PARTIEL">Paiement partiel</option>
          <option value="EN_RETARD">En retard de paiement</option>
          <option value="A_ECHOIR">À échoir</option>
          <option value="SANS_BAIL">Sans bail actif</option>
        </select>
      </div>

      {/* 3. Table des locataires */}
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: '12px',
          border: '1px solid #DDE3F0',
          overflow: 'hidden',
          boxShadow: '0 2px 4px rgba(13, 32, 76, 0.04)',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', fontSize: '12px', color: '#5A6A85', textTransform: 'uppercase' }}>
              <th style={{ padding: '14px 20px', fontWeight: 600 }}>Locataire</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Téléphone</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Logement & Propriété</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Loyer mensuel</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Situation ({moisCourantStr})</th>
              <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTenants.map((loc) => {
              const bail = state.baux.find((b) => b.locataireId === loc.id && b.statut === 'ACTIF');
              const logement = bail ? state.logements.find((l) => l.id === bail.logementId) : null;
              const propriete = logement ? state.proprietes.find((p) => p.id === logement.proprieteId) : null;

              const echeanceMois = bail
                ? state.echeances.find(
                    (e) => e.bailId === bail.id && e.mois === moisRef && e.annee === anneeRef
                  )
                : null;

              const estRetard = echeanceMois && echeanceMois.statut !== 'SOLDEE' && estEnRetard(echeanceMois, dateRef);
              const retardJours = estRetard ? joursDeRetard(echeanceMois, dateRef) : 0;

              return (
                <tr
                  key={loc.id}
                  style={{ borderBottom: '1px solid #F1F5F9', fontSize: '13px' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F8FAFD'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                >
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ fontWeight: 700, color: '#0D204C', fontSize: '14px' }}>
                      {loc.nom} {loc.prenom}
                    </div>
                    <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>
                      {loc.profession || 'Profession non renseignée'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#8FA4CC' }}>{loc.code} · {loc.typeIdentite} {loc.numeroIdentite}</div>
                  </td>

                  <td style={{ padding: '14px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1E293B' }}>
                      <Phone size={13} color="#8FA4CC" />
                      <span>{loc.telephone}</span>
                    </div>
                    {loc.telephoneSecondaire && (
                      <div style={{ fontSize: '11px', color: '#8FA4CC', marginTop: '2px' }}>{loc.telephoneSecondaire}</div>
                    )}
                  </td>

                  <td style={{ padding: '14px 16px' }}>
                    {logement && propriete ? (
                      <div>
                        <div style={{ fontWeight: 600, color: '#0D204C' }}>
                          {logement.designation} · {propriete.nom}
                        </div>
                        <div style={{ fontSize: '11px', color: '#5A6A85' }}>
                          {propriete.localite} ({logement.type})
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: '#8FA4CC', fontStyle: 'italic' }}>Aucun logement assigné</span>
                    )}
                  </td>

                  <td style={{ padding: '14px 16px' }}>
                    {bail ? (
                      <div>
                        <div style={{ fontWeight: 700, color: '#0D204C' }}>{formatFCFA(bail.loyerConvenu)}</div>
                        <div style={{ fontSize: '11px', color: '#5A6A85' }}>Limite le 10 du mois</div>
                      </div>
                    ) : (
                      <span style={{ color: '#8FA4CC' }}>—</span>
                    )}
                  </td>

                  <td style={{ padding: '14px 16px' }}>
                    {!bail ? (
                      <Badge variant="neutre">Sans bail</Badge>
                    ) : estRetard ? (
                      <Badge variant="retard">{retardJours}j retard</Badge>
                    ) : echeanceMois?.statut === 'SOLDEE' ? (
                      <Badge variant="solde">Soldé (À jour)</Badge>
                    ) : echeanceMois?.statut === 'PARTIELLE' ? (
                      <Badge variant="partiel">Partiel (Reste {formatFCFA(echeanceMois.resteDu)})</Badge>
                    ) : (
                      <Badge variant="a_echoir">À échoir</Badge>
                    )}
                  </td>

                  <td style={{ padding: '14px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        onClick={() => {
                          setEditingTenant(loc);
                          setShowAddTenant(true);
                        }}
                        style={{
                          fontSize: '12px',
                          color: '#5A6A85',
                          padding: '4px 8px',
                          borderRadius: '6px',
                        }}
                      >
                        Modifier
                      </button>

                      <button
                        onClick={() => {
                          setActiveScreen('tenant_detail', { tenantId: loc.id });
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '12px',
                          fontWeight: 600,
                          backgroundColor: '#EAF0FB',
                          color: '#1565C0',
                          padding: '6px 12px',
                          borderRadius: '6px',
                        }}
                      >
                        <span>Dossier</span>
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredTenants.length === 0 && (
          <div style={{ padding: '36px', textAlign: 'center', color: '#8FA4CC' }}>
            Aucun locataire ne correspond à vos critères de recherche.
          </div>
        )}
      </div>

      {/* 4. Bandeau Loi 2013-450 */}
      <div
        style={{
          backgroundColor: '#F8FAFD',
          border: '1px solid #DDE3F0',
          borderRadius: '10px',
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '12px',
          color: '#5A6A85',
        }}
      >
        <ShieldCheck size={16} color="#1565C0" />
        <span>
          Données protégées conformément à la législation ivoirienne (Loi n° 2013-450). Les pièces d'identité et coordonnées sont conservées dans le respect du secret professionnel de l'agence.
        </span>
      </div>

      {/* Modale locataire */}
      {showAddTenant && (
        <TenantModalForm
          isOpen={showAddTenant}
          onClose={() => setShowAddTenant(false)}
          onSubmit={(data) => {
            if (editingTenant) {
              updateLocataire(editingTenant.id, data);
            } else {
              addLocataire(data);
            }
          }}
          initialData={editingTenant}
        />
      )}
    </div>
  );
};
