import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/hooks/useTheme';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ArrearsDistributionCard,
  ArrearsKpiGrid,
  calculerDistributionParAnciennete,
} from './ArrearsAnalytics';
import { QuickReminderModal } from '@/components/arrears/QuickReminderModal';
import { ArrearsCaseModal } from '@/components/arrears/ArrearsCaseModal';
import { LegalLetterPreview } from '@/components/arrears/LegalLetterPreview';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { formatFCFA } from '@/utils/currency';
import { formatDateFR, estEnRetard, joursDeRetard } from '@/utils/dateUtils';
import { Clock, FolderOpen, MessageSquare, ShieldAlert, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { montantEligiblePourDossier } from '@/services/arrearsService';
import { isApiConfigured } from '@/api/client';

export const ArrearsPage: React.FC = () => {
  const { state, ouvrirDossierImpaye, chargerDossiersImpayes } = useAppStore();
  const { isDark } = useTheme();
  const dateRef = state.config.dateReferenceSimulation;
  const [apiLoaded, setApiLoaded] = useState(!isApiConfigured());

  useEffect(() => {
    if (!isApiConfigured()) return;
    void chargerDossiersImpayes()
      .then(() => setApiLoaded(true))
      .catch((error: unknown) => {
        setApiLoaded(true);
        toast.error(error instanceof Error ? error.message : 'Chargement des dossiers impossible');
      });
  }, [chargerDossiersImpayes]);

  // Modales
  const [reminderTarget, setReminderTarget] = useState<{
    nom: string;
    tel: string;
    logement: string;
    montant: number;
    jours: number;
    periode: string;
  } | null>(null);

  const [activeDossierId, setActiveDossierId] = useState<number | null>(null);
  const [letterConfig, setLetterConfig] = useState<{
    type: 'SOMMATION' | 'MISE_EN_DEMEURE';
    locataireId: number;
    bailId: number;
  } | null>(null);

  const [showOpenModal, setShowOpenModal] = useState(false);
  const [selectedBailToOpen, setSelectedBailToOpen] = useState<number | ''>('');
  const [openComment, setOpenComment] = useState('');

  // 1. Échéances en retard dynamique (US-045 & RG-30)
  const echeancesEnRetard = useMemo(() => {
    return state.echeances
      .filter((e) => estEnRetard(e, dateRef))
      .map((e) => {
        const bail = state.baux.find((b) => b.id === e.bailId);
        const locataire = bail ? state.locataires.find((l) => l.id === bail.locataireId) : null;
        const logement = bail ? state.logements.find((l) => l.id === bail.logementId) : null;
        const propriete = logement ? state.proprietes.find((p) => p.id === logement.proprieteId) : null;
        const jours = joursDeRetard(e, dateRef);

        return {
          ...e,
          bail,
          locataire,
          logement,
          propriete,
          jours,
        };
      })
      .sort((a, b) => b.jours - a.jours);
  }, [state.echeances, state.baux, state.locataires, state.logements, state.proprietes, dateRef]);
  const bauxEligiblesPourDossier = state.baux.filter(
    (bail) =>
      bail.statut === 'ACTIF' &&
      montantEligiblePourDossier(
        state.echeances,
        bail.id,
        dateRef,
        state.config.toleranceRetardJours
      ) > 0
  );
  const bauxPourOuverture = isApiConfigured()
    ? state.baux.filter((bail) => bail.statut === 'ACTIF')
    : bauxEligiblesPourDossier;

  // 2. Répartition par ancienneté avec codes couleurs de criticité professionnels
  const distributionParAnciennete = useMemo(
    () => calculerDistributionParAnciennete(echeancesEnRetard),
    [echeancesEnRetard]
  );

  const totalArrieres = echeancesEnRetard.reduce((s, e) => s + e.resteDu, 0);
  const dossiersEnCours = state.dossiersImpayes.filter((d) => !d.clos);

  const selectedDossier = state.dossiersImpayes.find((d) => d.id === activeDossierId);
  const selectedDossierBail = selectedDossier
    ? state.baux.find((b) => b.id === selectedDossier.bailId)
    : null;
  const selectedDossierLoc = selectedDossier
    ? state.locataires.find((l) => l.id === selectedDossier.locataireId)
    : null;
  const selectedDossierLog = selectedDossierBail
    ? state.logements.find((l) => l.id === selectedDossierBail.logementId)
    : null;
  const selectedDossierProp = selectedDossierLog
    ? state.proprietes.find((p) => p.id === selectedDossierLog.proprieteId)
    : null;
  const selectedDossierOwner = selectedDossierProp
    ? state.proprietaires.find((p) => p.id === selectedDossierProp.proprietaireId)
    : null;
  const selectedDossierEtapes = selectedDossier
    ? state.etapesImpayes.filter((et) => et.dossierId === selectedDossier.id)
    : [];

  const handleOpenDossier = async () => {
    if (!selectedBailToOpen) return;
    const bail = state.baux.find((b) => b.id === Number(selectedBailToOpen));
    if (!bail) return;
    const arrieresBail = echeancesEnRetard
      .filter((e) => e.bailId === bail.id)
      .reduce((s, e) => s + e.resteDu, 0);

    const res = await ouvrirDossierImpaye({
      bailId: bail.id,
      locataireId: bail.locataireId,
      montantDu: arrieresBail || bail.loyerConvenu,
      commentaire: openComment || 'Ouverture du dossier suite tolérance dépassée',
    });

    if (!res.success) {
      toast.error(res.message);
      return;
    }
    toast.success('Dossier d’impayé ouvert avec succès');
    setShowOpenModal(false);
    setSelectedBailToOpen('');
    setOpenComment('');
  };

  return (
    <div className="rentila-page space-y-6">
      <PageHeader
        title="Impayés & procédures"
        subtitle={isApiConfigured()
          ? apiLoaded
            ? `Suivi des procédures API · ${dossiersEnCours.length} dossier(s) ouvert(s)`
            : 'Chargement des dossiers de procédure…'
          : `Suivi dynamique des retards · ${echeancesEnRetard.length} échéance(s) en retard · ${dossiersEnCours.length} dossier(s) ouvert(s)`}
        actions={
          <Button
            variant="accent"
            size="sm"
            iconLeft={<Plus size={15} />}
            onClick={() => setShowOpenModal(true)}
          >
            Ouvrir un dossier
          </Button>
        }
      />

      {isApiConfigured() ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          Seuls les dossiers de procédure sont chargés depuis l’API. Les échéances en retard, pénalités, frais de procédure et historique détaillé ne sont pas fournis par les routes actuelles.
        </div>
      ) : (
      <>
      {/* 1. Grille des 3 Cartes KPI Financières & Opérationnelles */}
      <ArrearsKpiGrid
        totalArrieres={totalArrieres}
        nbEcheances={echeancesEnRetard.length}
        nbDossiers={dossiersEnCours.length}
        nbBauxEligibles={bauxEligiblesPourDossier.length}
        toleranceJours={state.config.toleranceRetardJours}
        penaliteActive={state.config.penaliteRetardActive}
        penaliteTaux={state.config.penaliteTauxPourcent}
      />

      {/* 2. Diagramme professionnel de répartition par ancienneté & gravité */}
      <ArrearsDistributionCard
        distribution={distributionParAnciennete}
        totalArrieres={totalArrieres}
        isDark={isDark}
      />

      {/* Tableau 1 : Liste des échéances en retard dynamique */}
      <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Échéances en retard de paiement
            </CardTitle>
            <p className="text-[12px] text-slate-500 mt-0.5 dark:text-slate-400">
              Calculé dynamiquement au {formatDateFR(dateRef)} (date limite dépassée et non soldée)
            </p>
          </div>
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
            {echeancesEnRetard.length} retard(s)
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {echeancesEnRetard.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-slate-400 dark:text-slate-500">
              Aucune échéance en retard. Tous les loyers sont à jour au {formatDateFR(dateRef)}.
            </div>
          ) : (
            <table className="w-full min-w-[800px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">Locataire / Logement</th>
                  <th className="px-4 py-3 font-medium">Terme échu</th>
                  <th className="px-4 py-3 text-right font-medium">Montant dû</th>
                  <th className="px-4 py-3 text-right font-medium">Reste impayé</th>
                  <th className="px-4 py-3 font-medium">Retard constaté</th>
                  <th className="px-4 py-3 font-medium">Statut métier</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {echeancesEnRetard.map((ech) => {
                  const existingDossier = state.dossiersImpayes.find(
                    (d) => d.bailId === ech.bailId && !d.clos
                  );

                  return (
                    <tr key={ech.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {ech.locataire ? `${ech.locataire.prenom} ${ech.locataire.nom}` : '—'}
                        </div>
                        <div className="text-[12px] text-slate-500 dark:text-slate-400">
                          {ech.logement?.designation} · {ech.propriete?.nom}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900 dark:text-slate-200">Mois {ech.mois}/{ech.annee}</div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Date limite : {formatDateFR(ech.dateLimite)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {formatFCFA(ech.montant)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-red-600 dark:text-red-400">
                        {formatFCFA(ech.resteDu)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                          <Clock size={13} />
                          <span>{ech.jours} j. de retard</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={ech.statut === 'PARTIELLE' ? 'partiel' : 'retard'}>
                          {ech.statut === 'PARTIELLE' ? 'Partiel' : 'Impayé'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {/* Bouton relance disponible dès 1 jour de retard */}
                          <Button
                            variant="outline"
                            size="sm"
                            iconLeft={<MessageSquare size={13} />}
                            onClick={() => {
                              if (!ech.locataire || !ech.logement) return;
                              setReminderTarget({
                                nom: `${ech.locataire.prenom} ${ech.locataire.nom}`,
                                tel: ech.locataire.telephone,
                                logement: ech.logement.designation,
                                montant: ech.resteDu,
                                jours: ech.jours,
                                periode: `terme ${ech.mois}/${ech.annee}`,
                              });
                            }}
                          >
                            Relancer
                          </Button>

                          {existingDossier ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              iconLeft={<FolderOpen size={13} className="text-[#0071D7] dark:text-[#38A4F8]" />}
                              onClick={() => setActiveDossierId(existingDossier.id)}
                            >
                              Dossier #{existingDossier.id}
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              iconLeft={<ShieldAlert size={13} className="text-red-600 dark:text-red-400" />}
                              onClick={() => {
                                setSelectedBailToOpen(ech.bailId);
                                setShowOpenModal(true);
                              }}
                            >
                              Ouvrir dossier
                            </Button>
                          )}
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
      </>
      )}

      {/* Tableau 2 : Dossiers de procédure légale */}
      <Card className="border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <CardHeader className="border-b border-slate-100 pb-3 dark:border-slate-800 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[15px] font-semibold text-slate-900 dark:text-white">
              Dossiers d&apos;impayés & contentieux
            </CardTitle>
            <p className="text-[12px] text-slate-500 mt-0.5 dark:text-slate-400">
              Étapes légales : Relance → Sommation → Mise en demeure → Huissier → Issue finale
            </p>
          </div>
          <span className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
            {apiLoaded ? state.dossiersImpayes.length : '…'} dossier(s) au total
          </span>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {!apiLoaded ? (
            <div className="py-12 text-center text-[13px] text-slate-400 dark:text-slate-500">
              Chargement des dossiers…
            </div>
          ) : state.dossiersImpayes.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-slate-400 dark:text-slate-500">
              Aucun dossier d’impayé ouvert pour le moment.
            </div>
          ) : (
            <table className="w-full min-w-[800px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">N° Dossier / Date</th>
                  <th className="px-4 py-3 font-medium">Locataire & Logement</th>
                  <th className="px-4 py-3 text-right font-medium">Arriérés dus</th>
                  <th className="px-4 py-3 text-right font-medium">Frais engagés</th>
                  <th className="px-4 py-3 font-medium">Étape en cours</th>
                  <th className="px-4 py-3 font-medium">État du dossier</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.dossiersImpayes.map((d) => {
                  const bail = state.baux.find((b) => b.id === d.bailId);
                  const loc = state.locataires.find((l) => l.id === d.locataireId);
                  const log = bail ? state.logements.find((l) => l.id === bail.logementId) : null;

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          Dossier #{d.id}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500">
                          Ouvert le {formatDateFR(d.dateOuverture)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {loc ? `${loc.prenom} ${loc.nom}` : '—'}
                        </div>
                        <div className="text-[12px] text-slate-500 dark:text-slate-400">
                          {log?.designation}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-red-600 dark:text-red-400">
                        {formatFCFA(d.montantDu)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {formatFCFA(d.fraisProcedure)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {d.etapeActuelle}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {d.clos ? (
                          <Badge variant="solde">
                            Clos ({d.issue === 'REGLEMENT' ? 'Règlement' : d.issue === 'EXPULSION_SANS_RECOUVREMENT' ? 'Expulsion' : 'Poursuite'})
                          </Badge>
                        ) : (
                          <Badge variant="partiel">En cours</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveDossierId(d.id)}
                          >
                            Suivre le dossier
                          </Button>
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

      {/* Modale de relance rapide par message */}
      {reminderTarget && (
        <QuickReminderModal
          isOpen={reminderTarget !== null}
          onClose={() => setReminderTarget(null)}
          locataireNom={reminderTarget.nom}
          locataireTelephone={reminderTarget.tel}
          logementDesignation={reminderTarget.logement}
          montantRestant={reminderTarget.montant}
          joursRetard={reminderTarget.jours}
          periode={reminderTarget.periode}
        />
      )}

      {/* Modale d'ouverture de dossier impayé */}
      {showOpenModal && (
        <Modal
          isOpen={showOpenModal}
          onClose={() => setShowOpenModal(false)}
          title="Ouvrir un dossier d'impayé"
          subtitle="Déclenchement formel de la procédure de recouvrement"
          footer={
            <>
              <Button variant="outline" onClick={() => setShowOpenModal(false)}>
                Annuler
              </Button>
              <Button
                variant="accent"
                onClick={handleOpenDossier}
                disabled={!selectedBailToOpen || !bauxPourOuverture.some((bail) => bail.id === Number(selectedBailToOpen))}
              >
                Ouvrir le dossier
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Select
              label="Sélectionner le bail / locataire concerné"
              value={selectedBailToOpen}
              onChange={(e) => setSelectedBailToOpen(Number(e.target.value))}
              options={bauxPourOuverture
                .map((b) => {
                  const loc = state.locataires.find((l) => l.id === b.locataireId);
                  const log = state.logements.find((l) => l.id === b.logementId);
                  const unpaidSum = echeancesEnRetard
                    .filter((ech) => ech.bailId === b.id)
                    .reduce((s, ech) => s + ech.resteDu, 0);

                  return {
                    value: b.id,
                    label: `${loc?.prenom || ''} ${loc?.nom || ''} · ${log?.designation || ''} (${formatFCFA(unpaidSum || b.loyerConvenu)} après tolérance)`,
                  };
                })}
            />
            {!bauxPourOuverture.length && (
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                {isApiConfigured()
                  ? 'Aucun bail actif disponible pour vérification par le serveur.'
                  : `Aucun bail actif ne dépasse la tolérance de ${state.config.toleranceRetardJours} jours.`}
              </p>
            )}

            {isApiConfigured() ? (
              <p className="text-[12px] text-amber-700 dark:text-amber-300">
                La route API n’enregistre pas de note d’ouverture; le dossier est créé à partir du solde vérifié côté serveur.
              </p>
            ) : (
              <Input
                label="Motif / Note d'ouverture"
                placeholder="ex: Tolérance contractuelle de 30 jours dépassée sans retour locataire"
                value={openComment}
                onChange={(e) => setOpenComment(e.target.value)}
              />
            )}

            <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
              📌 L&apos;ouverture crée le dossier au statut initial « RELANCE » et consigne l&apos;opération dans le journal d&apos;audit.
            </p>
          </div>
        </Modal>
      )}

      {/* Modale de suivi complet du dossier d'impayé */}
      {activeDossierId != null &&
        selectedDossier &&
        selectedDossierBail &&
        selectedDossierLoc &&
        selectedDossierLog &&
        selectedDossierOwner && (
          <ArrearsCaseModal
            isOpen={activeDossierId !== null}
            onClose={() => setActiveDossierId(null)}
            dossier={selectedDossier}
            locataire={selectedDossierLoc}
            logement={selectedDossierLog}
            proprietaire={selectedDossierOwner}
            bail={selectedDossierBail}
            etapesHistorique={selectedDossierEtapes}
            onOpenLetter={(type) => {
              setLetterConfig({
                type,
                locataireId: selectedDossierLoc.id,
                bailId: selectedDossierBail.id,
              });
            }}
          />
        )}

      {/* Aperçu A4 Sommation / Mise en demeure */}
      {letterConfig != null && (() => {
        const loc = state.locataires.find((l) => l.id === letterConfig.locataireId);
        const bail = state.baux.find((b) => b.id === letterConfig.bailId);
        const log = bail ? state.logements.find((l) => l.id === bail.logementId) : null;
        const prop = log ? state.proprietes.find((p) => p.id === log.proprieteId) : null;
        const owner = prop ? state.proprietaires.find((p) => p.id === prop.proprietaireId) : null;
        const unpaidForBail = state.echeances.filter(
          (e) => e.bailId === letterConfig.bailId && estEnRetard(e, dateRef)
        );
        const total = unpaidForBail.reduce((s, e) => s + e.resteDu, 0);

        if (!loc || !bail || !log || !owner) return null;

        return (
          <LegalLetterPreview
            type={letterConfig.type}
            locataire={loc}
            logement={log}
            proprietaire={owner}
            bail={bail}
            echeancesEnRetard={unpaidForBail}
            montantTotalDu={total}
            fraisProcedure={0}
            dateReference={dateRef}
            onClose={() => setLetterConfig(null)}
          />
        );
      })()}
    </div>
  );
};
