import React from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Building2, Save } from 'lucide-react';

interface SettingsIdentityFormProps {
  canModifySettings: boolean;
  onSubmit: (e: React.FormEvent) => void;
  nomAgence: string;
  setNomAgence: (value: string) => void;
  localiteAgence: string;
  setLocaliteAgence: (value: string) => void;
  activitesAgence: string;
  setActivitesAgence: (value: string) => void;
  adresseAgence: string;
  setAdresseAgence: (value: string) => void;
  ccAgence: string;
  setCcAgence: (value: string) => void;
  rccmAgence: string;
  setRccmAgence: (value: string) => void;
  telephoneAgence: string;
  setTelephoneAgence: (value: string) => void;
  emailAgence: string;
  setEmailAgence: (value: string) => void;
}

export const SettingsIdentityForm: React.FC<SettingsIdentityFormProps> = ({
  canModifySettings,
  onSubmit,
  nomAgence,
  setNomAgence,
  localiteAgence,
  setLocaliteAgence,
  activitesAgence,
  setActivitesAgence,
  adresseAgence,
  setAdresseAgence,
  ccAgence,
  setCcAgence,
  rccmAgence,
  setRccmAgence,
  telephoneAgence,
  setTelephoneAgence,
  emailAgence,
  setEmailAgence,
}) => (
  <form onSubmit={onSubmit} className="rentila-card p-5 sm:p-6">
    <div className="mb-4 flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20 dark:text-[#7DC4FB]">
        <Building2 size={16} />
      </span>
      <h2 className="rentila-section-title">Identité de l&apos;agence</h2>
    </div>

    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
      <Input
        label="Nom de l’agence"
        value={nomAgence}
        onChange={(e) => setNomAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="Localité"
        value={localiteAgence}
        onChange={(e) => setLocaliteAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="Activités"
        value={activitesAgence}
        onChange={(e) => setActivitesAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="Adresse"
        value={adresseAgence}
        onChange={(e) => setAdresseAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="CC"
        value={ccAgence}
        onChange={(e) => setCcAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="RCCM"
        value={rccmAgence}
        onChange={(e) => setRccmAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="Téléphone"
        value={telephoneAgence}
        onChange={(e) => setTelephoneAgence(e.target.value)}
        disabled={!canModifySettings}
      />
      <Input
        label="E-mail"
        type="email"
        value={emailAgence}
        onChange={(e) => setEmailAgence(e.target.value)}
        disabled={!canModifySettings}
      />
    </div>

    <div className="mt-5 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
      <Button
        type="submit"
        variant="primary"
        size="sm"
        iconLeft={<Save size={15} />}
        disabled={!canModifySettings}
      >
        Enregistrer
      </Button>
    </div>
  </form>
);
