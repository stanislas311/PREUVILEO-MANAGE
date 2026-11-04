import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { OwnerModalForm } from '@/components/modals/OwnerModalForm';
import { PropertyModalForm } from '@/components/modals/PropertyModalForm';
import { MandatFormModal } from '@/components/modals/MandatFormModal';
import { Search, Plus, Building2, Phone, FileText, ChevronRight } from 'lucide-react';
import { Proprietaire } from '@/types';

export const OwnerListPage: React.FC = () => {
  const {
    state,
    setActiveScreen,
    addProprietaire,
    updateProprietaire,
    addPropriete,
    addMandat,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [filterLocalite, setFilterLocalite] = useState('TOUS');
  const [filterPatrimoine, setFilterPatrimoine] = useState('TOUS');

  // Modales
  const [showAddOwner, setShowAddOwner] = useState(false);
  const [editingOwner, setEditingOwner] = useState<Proprietaire | null>(null);
  const [showAddProperty, setShowAddProperty] = useState(false);
  const [showAddMandat, setShowAddMandat] = useState(false);
  const [selectedOwnerForProp, setSelectedOwnerForProp] = useState<number | undefined>();

  // Extraire les localités uniques
  const localites = Array.from(
    new Set(state.proprietes.map((p) => p.localite).filter(Boolean))
  );

  // Filtrage
  const filteredOwners = state.proprietaires.filter((p) => {
    if (p.archive) return false;

    // Filtre texte
    const fullName = `${p.nom} ${p.prenom || ''}`.toLowerCase();
    const matchesSearch =
      fullName.includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.telephone.includes(search);

    // Filtre patrimoine
    const matchesPatrimoine =
      filterPatrimoine === 'TOUS' ||
      (filterPatrimoine === 'PROPRE' && p.estRamiaGroup) ||
      (filterPatrimoine === 'TIERS' && !p.estRamiaGroup);

    // Filtre localité (via les propriétés du propriétaire)
    const ownerProps = state.proprietes.filter((pr) => pr.proprietaireId === p.id);
    const matchesLocalite =
      filterLocalite === 'TOUS' ||
      ownerProps.some((pr) => pr.localite === filterLocalite);

    return matchesSearch && matchesPatrimoine && matchesLocalite;
  });

  const totalLogementsCount = state.logements.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. En-tête de la page */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
            Propriétaires & Mandats
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6A85', marginTop: '2px' }}>
            {state.proprietaires.filter((p) => !p.archive).length} propriétaires enregistrés · {state.proprietes.length} propriétés · {totalLogementsCount} logements
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px' }}>
          <Button
            variant="outline"
            iconLeft={<Building2 size={16} />}
            onClick={() => {
              setSelectedOwnerForProp(undefined);
              setShowAddProperty(true);
            }}
          >
            Ajouter une propriété
          </Button>
          <Button
            variant="primary"
            iconLeft={<Plus size={16} />}
            onClick={() => {
              setEditingOwner(null);
              setShowAddOwner(true);
            }}
          >
            Nouveau propriétaire
          </Button>
        </div>
      </div>

      {/* 2. Barre de filtres */}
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
            placeholder="Rechercher par nom, téléphone, code..."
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
          value={filterLocalite}
          onChange={(e) => setFilterLocalite(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid #DDE3F0',
            backgroundColor: '#FFFFFF',
            fontSize: '13px',
            color: '#0D204C',
          }}
        >
          <option value="TOUS">Toutes les localités</option>
          {localites.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          value={filterPatrimoine}
          onChange={(e) => setFilterPatrimoine(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid #DDE3F0',
            backgroundColor: '#FFFFFF',
            fontSize: '13px',
            color: '#0D204C',
          }}
        >
          <option value="TOUS">Tous les patrimoines</option>
          <option value="TIERS">Propriétaires tiers (Mandats)</option>
          <option value="PROPRE">Patrimoine propre RAMIA GROUP</option>
        </select>
      </div>

      {/* 3. Table des propriétaires */}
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
            <tr style={{ backgroundColor: '#F8FAFD', borderBottom: '1px solid #DDE3F0', fontSize: '12px', color: '#5A6A85', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              <th style={{ padding: '14px 20px', fontWeight: 600 }}>Propriétaire</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Contact</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Patrimoine</th>
              <th style={{ padding: '14px 16px', fontWeight: 600 }}>Mandat de gestion</th>
              <th style={{ padding: '14px 20px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredOwners.map((owner) => {
              const properties = state.proprietes.filter((p) => p.proprietaireId === owner.id);
              const propertyIds = properties.map((p) => p.id);
              const unitsCount = state.logements.filter((l) => propertyIds.includes(l.proprieteId)).length;
              const ownerMandat = state.mandats.find((m) => m.proprietaireId === owner.id && m.actif);

              return (
                <tr
                  key={owner.id}
                  style={{
                    borderBottom: '1px solid #F1F5F9',
                    fontSize: '13px',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F8FAFD'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#FFFFFF'; }}
                >
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ fontWeight: 700, color: '#0D204C', fontSize: '14px' }}>
                      {owner.nom} {owner.prenom || ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                      <span style={{ fontSize: '11px', color: '#8FA4CC' }}>{owner.code}</span>
                      {owner.estRamiaGroup ? (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#1565C0',
                            backgroundColor: '#EAF0FB',
                            padding: '1px 7px',
                            borderRadius: '4px',
                          }}
                        >
                          Patrimoine propre
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#5A6A85',
                            backgroundColor: '#F1F5F9',
                            padding: '1px 7px',
                            borderRadius: '4px',
                          }}
                        >
                          Propriétaire tiers
                        </span>
                      )}
                    </div>
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1E293B' }}>
                      <Phone size={13} color="#8FA4CC" />
                      <span>{owner.telephone}</span>
                    </div>
                    {owner.coordonneesPaiement && (
                      <div style={{ fontSize: '11px', color: '#5A6A85', marginTop: '3px' }}>
                        {owner.coordonneesPaiement}
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    <div style={{ fontWeight: 600, color: '#0D204C' }}>
                      {properties.length} {properties.length > 1 ? 'propriétés' : 'propriété'}
                    </div>
                    <div style={{ fontSize: '12px', color: '#5A6A85', marginTop: '2px' }}>
                      {unitsCount} logements au total
                    </div>
                  </td>

                  <td style={{ padding: '16px 16px' }}>
                    {owner.estRamiaGroup ? (
                      <Badge variant="neutre">Non applicable (propre)</Badge>
                    ) : ownerMandat ? (
                      <Badge variant="actif">
                        Actif · {ownerMandat.tauxCommission}% com.
                      </Badge>
                    ) : (
                      <button
                        onClick={() => {
                          setSelectedOwnerForProp(owner.id);
                          setShowAddMandat(true);
                        }}
                        style={{
                          fontSize: '12px',
                          color: '#E8631A',
                          fontWeight: 600,
                          textDecoration: 'underline',
                        }}
                      >
                        + Établir mandat
                      </button>
                    )}
                  </td>

                  <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }}>
                      <button
                        onClick={() => {
                          setEditingOwner(owner);
                          setShowAddOwner(true);
                        }}
                        style={{
                          fontSize: '12px',
                          color: '#1565C0',
                          fontWeight: 600,
                          padding: '4px 8px',
                          borderRadius: '6px',
                        }}
                      >
                        Modifier
                      </button>

                      {properties.length > 0 && (
                        <button
                          onClick={() => {
                            setActiveScreen('property_detail', { propertyId: properties[0].id });
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '12px',
                            fontWeight: 600,
                            backgroundColor: '#EAF0FB',
                            color: '#1565C0',
                            padding: '6px 10px',
                            borderRadius: '6px',
                          }}
                        >
                          <span>Voir les biens</span>
                          <ChevronRight size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredOwners.length === 0 && (
          <div style={{ padding: '40px', textAlign: 'center', color: '#8FA4CC' }}>
            Aucun propriétaire ne correspond à votre recherche.
          </div>
        )}
      </div>

      {/* 4. Bandeau d'information bas */}
      <div
        style={{
          backgroundColor: '#EAF0FB',
          border: '1px solid #C5D4F0',
          borderRadius: '10px',
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          fontSize: '13px',
          color: '#0D204C',
        }}
      >
        <FileText size={18} color="#1565C0" style={{ flexShrink: 0 }} />
        <div>
          <strong>Règle de gestion des mandats :</strong> Les commissions d'agence sont calculées sur les loyers effectivement encaissés, à hauteur de 10% par défaut (loi ivoirienne et barème agence). Les versements aux propriétaires doivent être préparés avant le 15 de chaque mois.
        </div>
      </div>

      {/* Modales */}
      {showAddOwner && (
        <OwnerModalForm
          isOpen={showAddOwner}
          onClose={() => setShowAddOwner(false)}
          onSubmit={(data) => {
            if (editingOwner) {
              updateProprietaire(editingOwner.id, data);
            } else {
              addProprietaire(data);
            }
          }}
          initialData={editingOwner}
        />
      )}

      {showAddProperty && (
        <PropertyModalForm
          isOpen={showAddProperty}
          onClose={() => setShowAddProperty(false)}
          onSubmit={(data) => addPropriete(data)}
          proprietaires={state.proprietaires}
          defaultProprietaireId={selectedOwnerForProp}
        />
      )}

      {showAddMandat && (
        <MandatFormModal
          isOpen={showAddMandat}
          onClose={() => setShowAddMandat(false)}
          onSubmit={(data) => addMandat(data)}
          proprietaires={state.proprietaires}
          proprietes={state.proprietes}
        />
      )}
    </div>
  );
};
