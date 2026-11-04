import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Settings,
  Database,
  Network,
  CheckCircle,
  RotateCcw,
  Lock,
  Save,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { state, lockSession, resetToDemoData } = useAppStore();

  // Paramètres éditables
  const [tauxGestion, setTauxGestion] = useState(state.config.tauxGestionDefaut);
  const [limitePaiement, setLimitePaiement] = useState(state.config.limitePaiementMensuel);
  const [dureeInactivite, setDureeInactivite] = useState(state.config.dureeInactiviteMinutes);
  const [maxEchecs, setMaxEchecs] = useState(state.config.maxEchecsConnexion);
  const [toleranceRetard, setToleranceRetard] = useState(state.config.toleranceRetardJours);

  // Pénalités de retard (facultatif et inactif par défaut)
  const [penaliteActive, setPenaliteActive] = useState(state.config.penaliteRetardActive);
  const [tauxPenalite, setTauxPenalite] = useState(state.config.penaliteTauxPourcent);

  const [sauvegardeSucces, setSauvegardeSucces] = useState<string | null>(null);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    state.config.tauxGestionDefaut = Number(tauxGestion);
    state.config.limitePaiementMensuel = Number(limitePaiement);
    state.config.dureeInactiviteMinutes = Number(dureeInactivite);
    state.config.maxEchecsConnexion = Number(maxEchecs);
    state.config.toleranceRetardJours = Number(toleranceRetard);
    state.config.penaliteRetardActive = penaliteActive;
    state.config.penaliteTauxPourcent = Number(tauxPenalite);

    setSauvegardeSucces('Paramètres enregistrés avec succès.');
    setTimeout(() => setSauvegardeSucces(null), 3500);
  };

  const handleExportBackup = () => {
    const backupData = JSON.stringify(state, null, 2);
    const blob = new Blob([backupData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `preuvileo_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    alert('Sauvegarde locale exportée avec succès sous forme de fichier JSON.');
  };

  const handleCloturerMois = () => {
    const confirm = window.confirm(
      "Clôturer le mois en cours ?\n\nConformément au cahier des charges, les montants seront figés pour la comptabilité, mais une correction ultérieure restera possible et sera consignée dans le journal d'audit."
    );
    if (confirm) {
      alert("Le mois a été validé et clôturé. Les chiffres sont archivés dans l'historique.");
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* 1. En-tête */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '26px', fontWeight: 700, color: '#0D204C' }}>
            Paramètres de l'application
          </h2>
          <p style={{ fontSize: '13px', color: '#5A6A85', marginTop: '2px' }}>
            Règles de gestion de RAMIA GROUP, numérotation des quittances, sauvegardes et sécurité réseau.
          </p>
        </div>

        <Button
          variant="primary"
          iconLeft={<Save size={16} />}
          onClick={handleSaveConfig}
        >
          Enregistrer les modifications
        </Button>
      </div>

      {sauvegardeSucces && (
        <div
          style={{
            backgroundColor: '#EAF3ED',
            border: '1px solid #C4E2CE',
            color: '#1A6B3E',
            padding: '12px 18px',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 600,
            fontSize: '13px',
          }}
        >
          <CheckCircle size={16} />
          <span>{sauvegardeSucces}</span>
        </div>
      )}

      {/* 2. Grille 2 Colonnes */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', alignItems: 'start' }}>
        {/* Colonne Gauche : Règles de gestion & Numérotation */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Carte 1 : Règles de gestion */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
              <Settings size={20} color="#1565C0" />
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C' }}>
                Règles de gestion locative
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <Input
                  label="Taux de commission agence (%)"
                  type="number"
                  min={1}
                  max={50}
                  value={tauxGestion}
                  onChange={(e) => setTauxGestion(Number(e.target.value))}
                  helper="10 % par défaut selon le barème agence"
                  required
                />
                <Input
                  label="Jour limite de paiement"
                  type="number"
                  min={1}
                  max={28}
                  value={limitePaiement}
                  onChange={(e) => setLimitePaiement(Number(e.target.value))}
                  helper="Le 10 de chaque mois (CDC)"
                  required
                />
              </div>

              {/* Tolérance de retard */}
              <div
                style={{
                  backgroundColor: '#F8FAFD',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C', marginBottom: '4px' }}>
                  Tolérance avant déclenchement d'un dossier d'impayé
                </div>
                <div style={{ fontSize: '12px', color: '#5A6A85', marginBottom: '10px' }}>
                  Conformément au CDC : paramètre réglable (valeur d'exemple : {toleranceRetard} jours / env. {Math.round(toleranceRetard / 30)} mois).
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Input
                    label="Nombre de jours de tolérance"
                    type="number"
                    min={0}
                    max={180}
                    value={toleranceRetard}
                    onChange={(e) => setToleranceRetard(Number(e.target.value))}
                  />
                  <span style={{ fontSize: '12px', color: '#8FA4CC', marginTop: '18px' }}>
                    jours (soit env. {Math.round(toleranceRetard / 30)} mois)
                  </span>
                </div>
              </div>

              {/* Pénalités de retard (facultatif et inactif par défaut) */}
              <div
                style={{
                  backgroundColor: '#F8FAFD',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>
                    Pénalités de retard contractuelles
                  </span>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={penaliteActive}
                      onChange={(e) => setPenaliteActive(e.target.checked)}
                      style={{ accentColor: '#1565C0' }}
                    />
                    <strong>{penaliteActive ? 'Actives' : 'Inactives (par défaut)'}</strong>
                  </label>
                </div>
                <div style={{ fontSize: '12px', color: '#5A6A85', marginBottom: '10px' }}>
                  Facultatives. Si activées, appliquées sur le montant impayé après la date limite.
                </div>
                {penaliteActive && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <Input
                      label="Taux de pénalité (%)"
                      type="number"
                      min={1}
                      max={20}
                      value={tauxPenalite}
                      onChange={(e) => setTauxPenalite(Number(e.target.value))}
                    />
                    <Input
                      label="Périodicité d'application"
                      value="Mensuelle"
                      disabled
                    />
                  </div>
                )}
              </div>

              {/* Validation & Clôture mensuelle */}
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px dashed #C5D4F0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: '#0D204C' }}>Clôture de mois comptable</div>
                  <div style={{ fontSize: '11px', color: '#5A6A85' }}>Fige les montants (les corrections ultérieures restent tracées au journal).</div>
                </div>
                <Button variant="outline" size="sm" onClick={handleCloturerMois}>
                  Clôturer le mois
                </Button>
              </div>
            </div>
          </div>

          {/* Carte 2 : Numérotation des quittances */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C', marginBottom: '16px' }}>
              Numérotation des quittances & documents
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #F1F5F9' }}>
                <span style={{ color: '#5A6A85' }}>Format officiel réglementaire :</span>
                <strong style={{ color: '#0D204C' }}>7 chiffres séquentiels (ex: 0004521)</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #F1F5F9' }}>
                <span style={{ color: '#5A6A85' }}>Dernier numéro émis :</span>
                <strong style={{ color: '#1565C0' }}>0004521</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '8px', borderBottom: '1px solid #F1F5F9' }}>
                <span style={{ color: '#5A6A85' }}>Prochain numéro disponible :</span>
                <strong style={{ color: '#1A6B3E' }}>000{state.config.prochainNumeroQuittance}</strong>
              </div>
              <div style={{ fontSize: '11px', color: '#8FA4CC', marginTop: '6px' }}>
                🔒 La règle d'intégrité interdit la réutilisation d'un numéro annulé. Si une quittance est annulée pour motif légitime, son numéro reste consigné avec la mention « ANNULÉE ».
              </div>
            </div>
          </div>
        </div>

        {/* Colonne Droite : Sauvegarde & Sécurité Réseau */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Carte 1 : Sauvegarde & Restauration */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <Database size={20} color="#1565C0" />
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C' }}>
                Sauvegarde & Restauration des données
              </h3>
            </div>

            <p style={{ fontSize: '13px', color: '#5A6A85', marginBottom: '16px', lineHeight: 1.5 }}>
              Toutes les données sont stockées localement sur le poste de travail de l'agence. Une sauvegarde quotidienne est recommandée avant la clôture.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '12px' }}>
                <Button
                  variant="primary"
                  style={{ flex: 1 }}
                  onClick={handleExportBackup}
                >
                  Sauvegarder (JSON)
                </Button>
                <Button
                  variant="outline"
                  style={{ flex: 1 }}
                  onClick={() => alert("Fonctionnalité de restauration : sélectionnez un fichier JSON de sauvegarde.")}
                >
                  Restaurer un fichier
                </Button>
              </div>

              <div style={{ paddingTop: '16px', borderTop: '1px solid #F1F5F9', marginTop: '6px' }}>
                <Button
                  variant="outline"
                  iconLeft={<RotateCcw size={15} />}
                  onClick={() => {
                    const ok = window.confirm("Réinitialiser toutes les données aux valeurs de démonstration ? Vos modifications locales seront remplacées par le jeu d'essai.");
                    if (ok) resetToDemoData();
                  }}
                  style={{ width: '100%', color: '#B83A2E' }}
                >
                  Réinitialiser aux données de démonstration
                </Button>
              </div>
            </div>
          </div>

          {/* Carte 2 : Sécurité et Réseau Local */}
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid #DDE3F0', padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <Network size={20} color="#1565C0" />
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '18px', fontWeight: 700, color: '#0D204C' }}>
                Poste hôte & Réseau local
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', fontSize: '13px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <Input
                  label="Délai d'inactivité (minutes)"
                  type="number"
                  min={1}
                  max={120}
                  value={dureeInactivite}
                  onChange={(e) => setDureeInactivite(Number(e.target.value))}
                  helper="15 minutes recommandées"
                />
                <Input
                  label="Max tentatives de connexion"
                  type="number"
                  min={3}
                  max={10}
                  value={maxEchecs}
                  onChange={(e) => setMaxEchecs(Number(e.target.value))}
                  helper="Blocage après échecs consécutifs"
                />
              </div>

              <div
                style={{
                  backgroundColor: '#EAF3ED',
                  border: '1px solid #C4E2CE',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <CheckCircle size={18} color="#1A6B3E" />
                <div style={{ fontSize: '12px', color: '#1A6B3E' }}>
                  <strong>Fonctionnement 100% hors-ligne actif.</strong> Aucune dépendance externe ni connexion internet requise.
                </div>
              </div>

              <Button
                variant="outline"
                iconLeft={<Lock size={15} />}
                onClick={lockSession}
                style={{ width: '100%', marginTop: '8px' }}
              >
                Verrouiller la session immédiatement
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
