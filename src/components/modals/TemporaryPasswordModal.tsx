import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Check, Copy, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

interface TemporaryPasswordResult {
  success: boolean;
  message?: string;
  motDePasseTemporaire?: string;
}

interface TemporaryPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  actionLabel: string;
  onConfirm: (motDePasseDirectrice: string) => Promise<TemporaryPasswordResult>;
}

export const TemporaryPasswordModal: React.FC<TemporaryPasswordModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  actionLabel,
  onConfirm,
}) => {
  const [motDePasseDirectrice, setMotDePasseDirectrice] = useState('');
  const [motDePasseTemporaire, setMotDePasseTemporaire] = useState<string | null>(null);
  const [showDirectrice, setShowDirectrice] = useState(false);
  const [showTemporaire, setShowTemporaire] = useState(false);
  const [copie, setCopie] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reset = () => {
    setMotDePasseDirectrice('');
    setMotDePasseTemporaire(null);
    setShowDirectrice(false);
    setShowTemporaire(false);
    setCopie(false);
    setErreur(null);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleConfirm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!motDePasseDirectrice) {
      setErreur('Saisissez votre mot de passe pour continuer.');
      return;
    }
    setErreur(null);
    setIsSubmitting(true);
    try {
      const result = await onConfirm(motDePasseDirectrice);
      if (!result.success || !result.motDePasseTemporaire) {
        setErreur(result.message ?? 'Impossible de générer le mot de passe temporaire.');
        return;
      }
      setMotDePasseTemporaire(result.motDePasseTemporaire);
      setMotDePasseDirectrice('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!motDePasseTemporaire) return;
    try {
      await navigator.clipboard.writeText(motDePasseTemporaire);
      setCopie(true);
      toast.success('Mot de passe temporaire copié.');
      window.setTimeout(() => setCopie(false), 2000);
    } catch {
      toast.error('La copie automatique a échoué.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      subtitle={description}
      maxWidth="460px"
      footer={
        motDePasseTemporaire ? (
          <Button variant="primary" onClick={handleClose} type="button">
            J&apos;ai noté le mot de passe
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={handleClose} type="button">
              Annuler
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirm}
              type="button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Vérification…' : actionLabel}
            </Button>
          </>
        )
      }
    >
      {motDePasseTemporaire ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[13px] text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
            <Check size={16} className="mt-0.5 shrink-0" />
            <span>Mot de passe temporaire généré. Il ne sera plus affiché après fermeture.</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-slate-950/40">
            <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-slate-500">
              <KeyRound size={14} />
              Mot de passe temporaire
            </div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-lg border border-slate-200 bg-white px-3 py-2 text-[15px] font-semibold tracking-wide text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                {showTemporaire ? motDePasseTemporaire : '••••••••••••••'}
              </code>
              <button
                type="button"
                onClick={() => setShowTemporaire((value) => !value)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-slate-900 dark:border-slate-700 dark:hover:text-white"
                aria-label={
                  showTemporaire
                    ? 'Masquer le mot de passe temporaire'
                    : 'Afficher le mot de passe temporaire'
                }
              >
                {showTemporaire ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-slate-900 dark:border-slate-700 dark:hover:text-white"
                aria-label="Copier le mot de passe"
              >
                {copie ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
              </button>
            </div>
          </div>

          <p className="text-[12px] text-slate-500">
            Communiquez-le à l&apos;utilisateur. Un changement sera obligatoire à sa première
            connexion.
          </p>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-3.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12.5px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            <span>
              Pour afficher le mot de passe temporaire, confirmez votre identité avec votre propre
              mot de passe.
            </span>
          </div>
          <Input
            label="Votre mot de passe de directrice"
            type={showDirectrice ? 'text' : 'password'}
            value={motDePasseDirectrice}
            onChange={(event) => setMotDePasseDirectrice(event.target.value)}
            prefixIcon={<KeyRound className="h-4 w-4" />}
            suffix={
              <button
                type="button"
                onClick={() => setShowDirectrice((value) => !value)}
                className="text-slate-400 hover:text-slate-700"
                aria-label={
                  showDirectrice ? 'Masquer votre mot de passe' : 'Afficher votre mot de passe'
                }
              >
                {showDirectrice ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            error={erreur || undefined}
            autoComplete="current-password"
            autoFocus
          />
        </form>
      )}
    </Modal>
  );
};
