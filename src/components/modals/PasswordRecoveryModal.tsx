import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

interface PasswordRecoveryModalProps {
  onClose: () => void;
}

/**
 * Modale de récupération de mot de passe par question secrète.
 * Choix de conception à confirmer avec la directrice (voir Ecarts_maquette.md).
 * En simulation, la question secrète est : "Nom de votre premier animal ?"
 * Réponse attendue : valeur stockée dans le profil utilisateur (non implémenté côté back-end).
 */
export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({ onClose }) => {
  const [identifiant, setIdentifiant] = useState('');
  const [reponse, setReponse] = useState('');
  const [etape, setEtape] = useState<'identifiant' | 'question' | 'resultat'>('identifiant');
  const [message, setMessage] = useState('');

  const handleChercherCompte = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifiant.trim()) return;
    // En simulation, on affiche toujours la question secrète
    setEtape('question');
  };

  const handleVerifierReponse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reponse.trim()) return;
    // En simulation, on affiche un message de succès
    setMessage('Un mot de passe temporaire a été généré. Veuillez contacter la directrice pour le récupérer.');
    setEtape('resultat');
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Récupération de mot de passe"
      subtitle="Cette fonctionnalité sera disponible après validation avec la directrice."
      maxWidth="480px"
      footer={
        etape === 'resultat' ? (
          <Button variant="primary" onClick={onClose}>
            Compris
          </Button>
        ) : undefined
      }
    >
      {etape === 'identifiant' && (
        <form onSubmit={handleChercherCompte} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ fontSize: '13px', color: '#5A6A85', lineHeight: 1.6 }}>
            Saisissez votre identifiant de connexion. Si votre compte dispose d'une question secrète, 
            vous pourrez réinitialiser votre mot de passe.
          </p>
          <Input
            label="Identifiant"
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            placeholder="ex: mme.guei"
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <Button variant="secondary" onClick={onClose}>
              Annuler
            </Button>
            <Button variant="primary" type="submit">
              Chercher mon compte
            </Button>
          </div>
        </form>
      )}

      {etape === 'question' && (
        <form onSubmit={handleVerifierReponse} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              backgroundColor: '#EAF0FB',
              border: '1px solid #C5D4F0',
              borderRadius: '8px',
              padding: '12px 16px',
              fontSize: '13px',
              color: '#0D204C',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>Question secrète :</div>
            <div>Nom de votre premier animal ?</div>
          </div>
          <Input
            label="Votre réponse"
            value={reponse}
            onChange={(e) => setReponse(e.target.value)}
            placeholder="Saisissez votre réponse"
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <Button variant="secondary" onClick={() => setEtape('identifiant')}>
              Retour
            </Button>
            <Button variant="primary" type="submit">
              Vérifier
            </Button>
          </div>
        </form>
      )}

      {etape === 'resultat' && (
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: '#EAF3ED',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              fontSize: '24px',
            }}
          >
            ✓
          </div>
          <p style={{ fontSize: '14px', color: '#0D204C', fontWeight: 600, marginBottom: '8px' }}>
            Demande enregistrée
          </p>
          <p style={{ fontSize: '13px', color: '#5A6A85', lineHeight: 1.6, maxWidth: '360px', margin: '0 auto' }}>
            {message}
          </p>
        </div>
      )}
    </Modal>
  );
};
