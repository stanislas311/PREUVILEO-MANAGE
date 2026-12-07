import React, { useEffect, useState } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatFCFA } from '@/utils/currency';
import { isApiConfigured } from '@/api/client';
import { chargerSyntheseFinanciereApi, type SyntheseFinanciereApi } from '@/api/reports';

export const ReportsPage: React.FC = () => {
  const [summary, setSummary] = useState<SyntheseFinanciereApi | null>(null);
  const [loading, setLoading] = useState(isApiConfigured());
  const [error, setError] = useState<string | null>(
    isApiConfigured() ? null : 'Connexion au service impossible. Contactez l’administrateur.'
  );

  useEffect(() => {
    if (!isApiConfigured()) return;
    let active = true;
    void chargerSyntheseFinanciereApi()
      .then((result) => {
        if (active) {
          setSummary(result);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError('Connexion au service impossible. Contactez l’administrateur.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="rentila-page space-y-5">
      <PageHeader title="Rapports" subtitle="Synthèse cumulée" />

      <Card>
        <CardHeader>
          <CardTitle>Synthèse financière</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p role="status" className="text-sm text-slate-500">Chargement de la synthèse…</p>
          ) : error ? (
            <p role="alert" className="text-sm text-red-600">Impossible de charger la synthèse. {error}</p>
          ) : summary ? (
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric title="Loyers encaissés" value={formatFCFA(summary.loyersEncaisses)} />
              <Metric title="Cautions encaissées" value={formatFCFA(summary.cautionsEncaissees)} />
              <Metric title="Versements propriétaires" value={formatFCFA(summary.versements)} />
              <Metric title="Baux" value={String(summary.nombreBaux)} />
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Aucune synthèse disponible.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <dt className="text-xs text-slate-500">{title}</dt>
      <dd className="mt-2 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{value}</dd>
    </div>
  );
}
