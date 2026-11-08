import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Check } from 'lucide-react';

interface PasswordRecoveryModalProps {
  onClose: () => void;
}

export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({ onClose }) => {
  const [identifiant, setIdentifiant] = useState('');
  const [reponse, setReponse] = useState('');
  const [etape, setEtape] = useState<'identifiant' | 'question' | 'resultat'>('identifiant');
  const [message, setMessage] = useState('');

  const handleChercherCompte = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifiant.trim()) return;
    setEtape('question');
  };

  const handleVerifierReponse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reponse.trim()) return;
    setMessage(
      'Un mot de passe temporaire a été généré. Veuillez contacter la directrice pour le récupérer.'
    );
    setEtape('resultat');
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Récupération de mot de passe"
      subtitle="Fonctionnalité disponible après validation avec la directrice."
      maxWidth="max-w-md"
      footer={
        etape === 'resultat' ? (
          <Button variant="primary" onClick={onClose}>
            Compris
          </Button>
        ) : undefined
      }
    >
      {etape === 'identifiant' && (
        <form onSubmit={handleChercherCompte} className="flex flex-col gap-4">
          <p className="text-[13px] leading-relaxed text-slate-500">
            Saisissez votre identifiant. Si une question secrète est configurée, vous pourrez
            poursuivre la réinitialisation.
          </p>
          <Input
            label="Identifiant"
            value={identifiant}
            onChange={(e) => setIdentifiant(e.target.value)}
            placeholder="ex: direction.demo"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              Annuler
            </Button>
            <Button variant="primary" type="submit">
              Chercher mon compte
            </Button>
          </div>
        </form>
      )}

      {etape === 'question' && (
        <form onSubmit={handleVerifierReponse} className="flex flex-col gap-4">
          <div className="rounded-xl border border-[#0071D7]/20 bg-[#0071D7]/5 px-3.5 py-3 text-[13px] text-slate-800 dark:text-slate-200">
            <div className="mb-1 font-semibold">Question secrète</div>
            <div>Nom de votre premier animal ?</div>
          </div>
          <Input
            label="Votre réponse"
            value={reponse}
            onChange={(e) => setReponse(e.target.value)}
            placeholder="Saisissez votre réponse"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setEtape('identifiant')}>
              Retour
            </Button>
            <Button variant="primary" type="submit">
              Vérifier
            </Button>
          </div>
        </form>
      )}

      {etape === 'resultat' && (
        <div className="py-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40">
            <Check size={22} />
          </div>
          <p className="mb-2 text-[14px] font-semibold text-slate-900 dark:text-white">
            Demande enregistrée
          </p>
          <p className="mx-auto max-w-sm text-[13px] leading-relaxed text-slate-500">{message}</p>
        </div>
      )}
    </Modal>
  );
};
