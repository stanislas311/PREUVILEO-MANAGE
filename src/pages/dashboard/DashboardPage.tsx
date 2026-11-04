import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { formatFCFA } from '@/utils/currency';
import { formatMoisAnnee } from '@/utils/dateUtils';
import { estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { Badge } from '@/components/ui/Badge';
import {
  Building2,
  Users,
  Wallet,
  AlertTriangle,
  Home,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { state, setActiveScreen } = useAppStore();
  const dateRef = state.config.dateReferenceSimulation;
  const dateParts = dateRef.split('-');
  const moisRef = parseInt(dateParts[1], 10);
  const anneeRef = parseInt(dateParts[0], 10);
  const moisCourantStr = formatMoisAnnee(moisRef, anneeRef);

  // --- Calculs pour KPIs ---
  const totalProprietaires = state.proprietaires.filter((p) => !p.archive).length;
  const totalLogements = state.logements.length;
  const logementsOccupes = state.logements.filter((l) => l.statut === 'OCCUPE').length;
  const logementsVacants = state.logements.filter((l) => l.statut === 'VACANT').length;
  const totalLocataires = state.locataires.length;
  const tauxOccupation = totalLogements > 0 ? Math.round((logementsOccupes / totalLogements) * 100) : 0;

  // Échéances du mois en cours
  const echeancesMois = state.echeances.filter((e) => e.mois === moisRef && e.annee === anneeRef);
  const totalAttendu = echeancesMois.reduce((s, e) => s + e.montant, 0);
  const totalEncaisse = echeancesMois.reduce((s, e) => s + e.montantPaye, 0);
  const totalReste = echeancesMois.reduce((s, e) => s + e.resteDu, 0);

  // Impayés (toutes les échéances non soldées en retard)
  const echeancesEnRetard = state.echeances.filter(
    (e) => e.statut !== 'SOLDEE' && estEnRetard(e, dateRef)
  );

  const kpiCardStyle: React.CSSProperties = {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '20px 24px',
    border: '1px solid #DDE3F0',
    flex: 1,
    minWidth: '200px',
  };

  const sectionTitleStyle: React.CSSProperties = {
    fontFamily: 'var(--font-serif)',
    fontSize: '18px',
    fontWeight: 600,
    color: '#0D204C',
    marginBottom: '16px',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Titre de bienvenue */}
      <div>
        <div style={{ fontSize: '12px', fontWeight: 700, color: '#1565C0', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '4px' }}>
          {moisCourantStr}
        </div>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
          Bonjour, {state.currentUser?.prenom || 'Directrice'}
        </h2>
        <p style={{ fontSize: '14px', color: '#5A6A85', marginTop: '4px' }}>
          Voici l'état de votre patrimoine locatif à Bonoua.
        </p>
      </div>

      {/* Ligne KPI */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
        <div style={kpiCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#EAF0FB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Building2 size={18} color="#1565C0" />
            </div>
            <span style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600 }}>Propriétés</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0D204C' }}>{state.proprietes.length}</div>
          <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>{totalProprietaires} propriétaires</div>
        </div>

        <div style={kpiCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#EAF3ED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Home size={18} color="#1A6B3E" />
            </div>
            <span style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600 }}>Logements</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0D204C' }}>{totalLogements}</div>
          <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>
            {logementsOccupes} occupés · {logementsVacants} vacants · {tauxOccupation}%
          </div>
        </div>

        <div style={kpiCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: '#EAF0FB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Users size={18} color="#1565C0" />
            </div>
            <span style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600 }}>Locataires</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#0D204C' }}>{totalLocataires}</div>
          <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>{state.baux.filter(b => b.statut === 'ACTIF').length} baux actifs</div>
        </div>

        <div style={kpiCardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '8px', backgroundColor: echeancesEnRetard.length > 0 ? '#FAECE8' : '#EAF3ED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <AlertTriangle size={18} color={echeancesEnRetard.length > 0 ? '#B83A2E' : '#1A6B3E'} />
            </div>
            <span style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600 }}>Impayés</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, color: echeancesEnRetard.length > 0 ? '#B83A2E' : '#0D204C' }}>
            {echeancesEnRetard.length}
          </div>
          <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>échéances en retard</div>
        </div>
      </div>

      {/* Résumé du mois en cours */}
      <div
        style={{
          backgroundColor: '#EAF0FB',
          borderRadius: '12px',
          padding: '24px',
          border: '1px solid #C5D4F0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <Wallet size={20} color="#1565C0" />
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: '17px', fontWeight: 600, color: '#0D204C' }}>
            Encaissements du mois — {moisCourantStr}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '32px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600, marginBottom: '4px' }}>Attendu</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#0D204C' }}>{formatFCFA(totalAttendu)}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600, marginBottom: '4px' }}>Encaissé</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#1A6B3E' }}>{formatFCFA(totalEncaisse)}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600, marginBottom: '4px' }}>Reste à percevoir</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: totalReste > 0 ? '#B83A2E' : '#1A6B3E' }}>{formatFCFA(totalReste)}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: '#5A6A85', fontWeight: 600, marginBottom: '4px' }}>Taux d'encaissement</div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#0D204C' }}>
              {totalAttendu > 0 ? Math.round((totalEncaisse / totalAttendu) * 100) : 0}%
            </div>
          </div>
        </div>
      </div>

      {/* Grille bas : Dernières opérations + Alertes */}
      <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
        {/* Dernières opérations */}
        <div style={{ flex: 2, minWidth: '400px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={sectionTitleStyle}>Dernières opérations</h3>
            <button
              onClick={() => setActiveScreen('administration')}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#1565C0', fontWeight: 600 }}
            >
              Voir le journal <ArrowRight size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            {state.journal.slice(0, 8).map((entry) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 0',
                  borderBottom: '1px solid #F1F5F9',
                  fontSize: '13px',
                }}
              >
                <div>
                  <span style={{ fontWeight: 600, color: '#0D204C' }}>{entry.action}</span>
                  <span style={{ color: '#5A6A85', marginLeft: '8px' }}>— {entry.details}</span>
                </div>
                <span style={{ color: '#8FA4CC', fontSize: '11px', flexShrink: 0, marginLeft: '12px' }}>
                  {new Date(entry.dateHeure).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
            {state.journal.length === 0 && (
              <div style={{ padding: '24px', textAlign: 'center', color: '#8FA4CC', fontSize: '13px' }}>
                Aucune opération enregistrée.
              </div>
            )}
          </div>
        </div>

        {/* Raccourcis et alertes */}
        <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Impayés alertes */}
          {echeancesEnRetard.length > 0 && (
            <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '20px' }}>
              <h3 style={{ ...sectionTitleStyle, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} color="#B83A2E" />
                Échéances en retard
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {echeancesEnRetard.slice(0, 5).map((e) => {
                  const locataire = state.locataires.find((l) => {
                    const bail = state.baux.find((b) => b.id === e.bailId);
                    return bail && bail.locataireId === l.id;
                  });
                  const jours = joursDeRetard(e, dateRef);
                  return (
                    <div key={e.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '13px' }}>
                      <span style={{ fontWeight: 600, color: '#0D204C' }}>
                        {locataire ? `${locataire.prenom} ${locataire.nom}` : 'Locataire'}
                      </span>
                      <Badge variant="retard">
                        {jours}j de retard
                      </Badge>
                    </div>
                  );
                })}
              </div>
              <button
                onClick={() => setActiveScreen('arrears')}
                style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#B83A2E', fontWeight: 600, marginTop: '12px' }}
              >
                Voir tous les impayés <ArrowRight size={14} />
              </button>
            </div>
          )}

          {/* Accès rapides */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '20px' }}>
            <h3 style={sectionTitleStyle}>Accès rapides</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {[
                { label: 'Enregistrer un paiement', screen: 'rents', icon: <TrendingUp size={15} /> },
                { label: 'Voir les propriétaires', screen: 'owners', icon: <Building2 size={15} /> },
                { label: 'Logements vacants', screen: 'vacancies', icon: <Home size={15} /> },
              ].map((item) => (
                <button
                  key={item.screen}
                  onClick={() => setActiveScreen(item.screen)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#F4F6FB',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#0D204C',
                    width: '100%',
                    textAlign: 'left',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#EAF0FB'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#F4F6FB'; }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  <ArrowRight size={14} color="#8FA4CC" style={{ marginLeft: 'auto' }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
