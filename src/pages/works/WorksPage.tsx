import React, { useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { propertyImage, media } from '@/data/media';
import { Plus, Paperclip, Wrench } from 'lucide-react';
import { toast } from 'sonner';

export const WorksPage: React.FC = () => {
  const { state, addTravaux } = useAppStore();
  const [open, setOpen] = useState(false);
  const [proprieteId, setProprieteId] = useState(state.proprietes[0]?.id ?? 1);
  const [logementId, setLogementId] = useState<number | ''>('');
  const [description, setDescription] = useState('');
  const [montant, setMontant] = useState('');
  const [date, setDate] = useState(state.config.dateReferenceSimulation);
  const [estRemiseEnEtat, setEstRemiseEnEtat] = useState(false);
  const [accord, setAccord] = useState(false);
  const [justificatifs, setJustificatifs] = useState('devis.pdf, facture.pdf');

  const units = state.logements.filter((l) => l.proprieteId === Number(proprieteId));

  const handleSubmit = () => {
    const prop = state.proprietes.find((p) => p.id === Number(proprieteId));
    if (!prop) return;
    const logId = logementId === '' ? units[0]?.id ?? 0 : Number(logementId);
    const bail = state.baux.find((b) => b.logementId === logId && b.statut === 'ACTIF');
    const res = addTravaux({
      proprieteId: prop.id,
      logementId: logId,
      description: description.trim() || 'Intervention',
      montant: Math.round(Number(montant) || 0),
      date,
      statut: 'TERMINE',
      estRemiseEnEtat,
      bailId: estRemiseEnEtat ? bail?.id : undefined,
      accordProprietaire: accord,
      justificatifs: justificatifs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success('Travaux enregistrés');
    setOpen(false);
    setDescription('');
    setMontant('');
    setAccord(false);
  };

  return (
    <div className="rentila-page">
      <PageHeader
        title="Travaux"
        subtitle={`${state.travaux.length} intervention(s) · déduction versement ou caution`}
        actions={
          <Button
            variant="accent"
            size="sm"
            iconLeft={<Plus size={15} />}
            onClick={() => setOpen(true)}
          >
            Nouvel ordre de travail
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {state.proprietes.slice(0, 4).map((p) => (
          <div
            key={p.id}
            className="overflow-hidden rounded-xl border border-slate-200/70 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="aspect-[16/10] overflow-hidden">
              <img src={propertyImage(p.id)} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="p-2.5 text-[12px] font-medium text-slate-800 dark:text-slate-200">
              {p.nom}
            </div>
          </div>
        ))}
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-0">
          {state.travaux.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-[13px] text-slate-400">
              <Wrench size={18} />
              Aucun travaux enregistré.
            </div>
          ) : (
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Bien / logement</th>
                  <th className="px-4 py-3 font-medium">Nature</th>
                  <th className="px-4 py-3 text-right font-medium">Montant</th>
                  <th className="px-4 py-3 font-medium">Imputation</th>
                  <th className="px-4 py-3 font-medium">Justificatifs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.travaux.map((t) => {
                  const prop = state.proprietes.find((p) => p.id === t.proprieteId);
                  const log = state.logements.find((l) => l.id === t.logementId);
                  return (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5 tabular-nums text-slate-600">
                        {formatDateFR(t.date)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {log?.designation}
                        </div>
                        <div className="text-[12px] text-slate-500">{prop?.nom}</div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                        {t.description}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                        {formatFCFA(t.montant)}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={t.estRemiseEnEtat ? 'partiel' : 'a_verser'}>
                          {t.estRemiseEnEtat ? 'Caution (sortie)' : 'Versement propriétaire'}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {(t.justificatifs || []).map((j) => (
                            <span
                              key={j}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] dark:bg-slate-800"
                            >
                              <Paperclip size={11} />
                              {j}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Nouvel ordre de travail"
        subtitle="Imputation au versement ou à la caution — accord propriétaire obligatoire"
        maxWidth="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button variant="accent" onClick={handleSubmit}>
              Enregistrer
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <img
            src={media.interiorChambre}
            alt=""
            className="h-28 w-full rounded-xl object-cover"
          />
          <Select
            label="Propriété"
            value={proprieteId}
            onChange={(e) => {
              setProprieteId(Number(e.target.value));
              setLogementId('');
            }}
            options={state.proprietes.map((p) => ({ value: p.id, label: p.nom }))}
          />
          <Select
            label="Logement"
            value={logementId === '' ? units[0]?.id ?? '' : logementId}
            onChange={(e) => setLogementId(Number(e.target.value))}
            options={units.map((u) => ({
              value: u.id,
              label: `${u.designation} (${formatFCFA(u.loyerMensuel)})`,
            }))}
          />
          <Input
            label="Nature des travaux"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex. Réfection peinture"
          />
          <Input
            label="Montant (FCFA)"
            type="number"
            className="text-right tabular-nums"
            value={montant}
            onChange={(e) => setMontant(e.target.value)}
          />
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Input
            label="Justificatifs (noms de fichiers locaux, séparés par virgule)"
            value={justificatifs}
            onChange={(e) => setJustificatifs(e.target.value)}
          />
          <label className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={estRemiseEnEtat}
              onChange={(e) => setEstRemiseEnEtat(e.target.checked)}
            />
            Remise en état (déduit de la caution, pas du versement)
          </label>
          <label className="flex items-center gap-2 text-[13px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={accord}
              onChange={(e) => setAccord(e.target.checked)}
            />
            Accord du propriétaire obtenu
          </label>
          <p className="text-[11px] text-slate-500">
            Seuil d&apos;accord configuré dans Paramètres :{' '}
            <strong className="text-slate-700 dark:text-slate-300">
              {formatFCFA(state.config.seuilAccordTravauxFCFA ?? 0)}
            </strong>{' '}
            {(state.config.seuilAccordTravauxFCFA ?? 0) === 0
              ? '(accord systématiquement obligatoire pour tous travaux).'
              : `(accord obligatoire dès que le montant atteint ou dépasse ce seuil).`}
          </p>
        </div>
      </Modal>
    </div>
  );
};
