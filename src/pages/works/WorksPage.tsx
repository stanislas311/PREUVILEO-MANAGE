import React from 'react';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR } from '@/utils/dateUtils';
import { propertyImage } from '@/data/media';
import { Plus, Paperclip, Pencil, Wrench } from 'lucide-react';

export const WorksPage: React.FC = () => {
  const { state, setActiveScreen } = useAppStore();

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
            onClick={() => setActiveScreen('work_order', { workId: null })}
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
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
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
                        <div className="font-medium text-slate-900 dark:text-white">
                          {t.nature || t.description}
                        </div>
                        {t.nature && t.description && t.description !== t.nature && (
                          <div className="text-[12px] text-slate-500">{t.description}</div>
                        )}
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
                      <td className="px-4 py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          iconLeft={<Pencil size={14} />}
                          onClick={() => setActiveScreen('work_order', { workId: t.id })}
                          aria-label={`Modifier l'ordre de travail ${t.id}`}
                        >
                          Modifier
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
