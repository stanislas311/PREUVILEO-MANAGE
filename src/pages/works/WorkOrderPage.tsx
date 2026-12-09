import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { accordProprietaireRequis } from '@/services/lot3AccountingService';
import { formatFCFA } from '@/utils/currency';
import { cn } from '@/lib/utils';
import { isApiConfigured } from '@/api/client';
import {
  ajouterJustificatifsTravauxApi,
  listerJustificatifsTravauxApi,
  supprimerJustificatifTravauxApi,
  telechargerFichierApi,
} from '@/api/files';
import { verifierDroit } from '@/utils/permissions';
import type { DocumentTravaux, Travaux } from '@/types';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  ChevronRight,
  Coins,
  Download,
  Paperclip,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Section, champClasse, formatDateCourte } from './workOrderUi';

export const WorkOrderPage: React.FC = () => {
  const { state, setActiveScreen, addTravaux, updateTravaux } = useAppStore();

  const travailExistant = state.selectedWorkId
    ? state.travaux.find((travail) => travail.id === state.selectedWorkId)
    : undefined;
  const modeEdition = Boolean(travailExistant);

  const premiereProprieteId = travailExistant?.proprieteId ?? state.proprietes[0]?.id ?? 0;
  const premierLogementId =
    travailExistant?.logementId ??
    state.logements.find((logement) => logement.proprieteId === premiereProprieteId)?.id ??
    0;

  const [proprieteId, setProprieteId] = useState<number>(premiereProprieteId);
  const [logementId, setLogementId] = useState<number>(premierLogementId);
  const [nature, setNature] = useState(travailExistant?.nature ?? travailExistant?.description ?? '');
  const [description, setDescription] = useState(
    travailExistant?.nature ? travailExistant.description : ''
  );
  const [date, setDate] = useState(travailExistant?.date ?? state.config.dateReferenceSimulation);
  const [montant, setMontant] = useState(
    travailExistant ? String(travailExistant.montant) : ''
  );
  const [imputationCaution, setImputationCaution] = useState(
    travailExistant?.estRemiseEnEtat ?? false
  );
  const [accord, setAccord] = useState(travailExistant?.accordProprietaire ?? false);
  const [justificatifs, setJustificatifs] = useState<string[]>(
    travailExistant?.justificatifs ?? []
  );
  const [justificatifSaisi, setJustificatifSaisi] = useState('');
  const [fichiers, setFichiers] = useState<File[]>([]);
  const [documents, setDocuments] = useState<DocumentTravaux[]>([]);
  const [envoiDocuments, setEnvoiDocuments] = useState(false);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const peutModifierTravaux = verifierDroit(state.currentUser, 'TRAVAUX', 'MODIFICATION');

  useEffect(() => {
    if (!isApiConfigured() || !travailExistant) {
      setDocuments([]);
      return;
    }
    let annule = false;
    void listerJustificatifsTravauxApi(travailExistant.id)
      .then((items) => {
        if (!annule) setDocuments(items);
      })
      .catch((error: unknown) => {
        if (!annule) {
          toast.error(error instanceof Error ? error.message : 'Impossible de charger les justificatifs.');
        }
      });
    return () => {
      annule = true;
    };
  }, [travailExistant?.id]);

  const unites = state.logements.filter((logement) => logement.proprieteId === proprieteId);
  const logement = unites.find((item) => item.id === logementId) ?? unites[0];
  const propriete = state.proprietes.find((item) => item.id === proprieteId);
  const proprietaire = propriete
    ? state.proprietaires.find((item) => item.id === propriete.proprietaireId)
    : undefined;
  const bailActif = state.baux.find(
    (bail) => bail.logementId === logement?.id && bail.statut === 'ACTIF'
  );
  const bailExistant =
    travailExistant?.estRemiseEnEtat && travailExistant.bailId
      ? state.baux.find(
          (bail) => bail.id === travailExistant.bailId && bail.logementId === logement?.id
        )
      : undefined;
  const bail =
    travailExistant?.estRemiseEnEtat && bailExistant ? bailExistant : bailActif;
  const locataire = bail
    ? state.locataires.find((item) => item.id === bail.locataireId)
    : undefined;

  const montantNombre = Math.round(Number(montant) || 0);
  const seuilAccord = state.config.seuilAccordTravauxFCFA ?? 0;
  const accordObligatoire = accordProprietaireRequis(montantNombre, seuilAccord);
  const cautionDisponible = Boolean(bailActif || bailExistant);

  const titre = modeEdition ? "Modifier l'ordre de travail" : 'Nouvel ordre de travail';
  const sousTitre = useMemo(
    () =>
      modeEdition
        ? 'Même formulaire que la création : ajustez les informations puis enregistrez.'
        : 'Rattachement, imputation et accord du propriétaire avant enregistrement.',
    [modeEdition]
  );

  const changerPropriete = (valeur: number) => {
    setProprieteId(valeur);
    const premierLogement = state.logements.find(
      (item) => item.proprieteId === valeur
    );
    setLogementId(premierLogement?.id ?? 0);
    setErreurs((precedent) => ({ ...precedent, propriete: '', logement: '' }));
  };

  const ajouterJustificatif = (nom: string) => {
    const valeur = nom.trim();
    if (!valeur) return;
    setJustificatifs((precedent) =>
      precedent.some((item) => item.toLowerCase() === valeur.toLowerCase())
        ? precedent
        : [...precedent, valeur]
    );
    setErreurs((precedent) => ({ ...precedent, justificatifs: '' }));
  };

  const ajouterJustificatifsFichiers = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selection = Array.from(event.target.files ?? []);
    if (selection.length) {
      setFichiers((precedent) => {
        const cle = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;
        const existants = new Set(precedent.map(cle));
        return [...precedent, ...selection.filter((f) => !existants.has(cle(f)))];
      });
      setErreurs((precedent) => ({ ...precedent, justificatifs: '' }));
    }
    event.target.value = '';
  };

  const telechargerDocument = async (document: DocumentTravaux) => {
    try {
      await telechargerFichierApi(document.url, document.nomFichier);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de télécharger le justificatif.');
    }
  };

  const supprimerDocument = async (document: DocumentTravaux) => {
    if (!travailExistant || !peutModifierTravaux) return;
    if (!window.confirm(`Supprimer le justificatif « ${document.nomFichier} » ?`)) return;
    try {
      await supprimerJustificatifTravauxApi(travailExistant.id, document.id);
      setDocuments((precedent) => precedent.filter((item) => item.id !== document.id));
      toast.success('Justificatif supprimé.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Impossible de supprimer le justificatif.');
    }
  };

  const ajouterJustificatifSaisi = () => {
    ajouterJustificatif(justificatifSaisi);
    setJustificatifSaisi('');
  };

  const retirerJustificatif = (nom: string) => {
    setJustificatifs((precedent) => precedent.filter((item) => item !== nom));
  };

  const valider = () => {
    const suivantes: Record<string, string> = {};
    if (!propriete) suivantes.propriete = 'Sélectionnez une propriété.';
    if (!logement) suivantes.logement = 'Sélectionnez un logement.';
    if (!nature.trim()) suivantes.nature = 'La nature des travaux est obligatoire.';
    if (!date) suivantes.date = "La date d'intervention est obligatoire.";
    if (!Number.isSafeInteger(montantNombre) || montantNombre <= 0) {
      suivantes.montant = 'Saisissez un montant entier positif en FCFA.';
    }
    if (imputationCaution && !cautionDisponible) {
      suivantes.imputation =
        'Aucun bail actif : la caution ne peut pas être retenue pour ce logement.';
    }
    if (accordObligatoire && !accord) {
      suivantes.accord =
        seuilAccord > 0
          ? `L'accord du propriétaire est obligatoire dès ${formatFCFA(seuilAccord)}.`
          : "L'accord du propriétaire est obligatoire pour tous les travaux.";
    }
    if (justificatifs.length === 0 && fichiers.length === 0) {
      suivantes.justificatifs = 'Ajoutez au moins un justificatif (devis, facture ou photo).';
    }
    setErreurs(suivantes);
    return Object.keys(suivantes).length === 0;
  };

  const enregistrer = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valider() || !logement || !propriete) return;

    const donnees: Omit<Travaux, 'id'> = {
      proprieteId: propriete.id,
      logementId: logement.id,
      nature: nature.trim(),
      description: description.trim() || nature.trim(),
      montant: montantNombre,
      date,
      statut: travailExistant?.statut ?? 'TERMINE',
      estRemiseEnEtat: imputationCaution,
      bailId: imputationCaution ? bail?.id : undefined,
      accordProprietaire: accord,
      justificatifs,
    };

    const resultat =
      modeEdition && travailExistant
        ? await updateTravaux(travailExistant.id, donnees)
        : await addTravaux(donnees);

    if (!resultat.success || !resultat.travaux) {
      toast.error(resultat.message ?? "Impossible d'enregistrer l'ordre de travail.");
      return;
    }

    if (isApiConfigured() && fichiers.length > 0) {
      setEnvoiDocuments(true);
      try {
        await ajouterJustificatifsTravauxApi(resultat.travaux.id, fichiers);
        setFichiers([]);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? `Travaux enregistrés, mais justificatifs non envoyés : ${error.message}`
            : 'Travaux enregistrés, mais justificatifs non envoyés.'
        );
        setEnvoiDocuments(false);
        return;
      } finally {
        setEnvoiDocuments(false);
      }
    }

    toast.success(
      modeEdition ? 'Ordre de travail modifié' : 'Ordre de travail enregistré',
      {
        description: `${donnees.nature}, ${formatFCFA(donnees.montant)}, ${formatDateCourte(
          donnees.date
        )}`,
      }
    );
    setActiveScreen('works', { workId: null });
  };

  const annuler = () => {
    setActiveScreen('works', { workId: null });
  };

  return (
    <div className="rentila-page">
      <nav
        className="flex flex-wrap items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400"
        aria-label="Fil d'Ariane"
      >
        <button
          type="button"
          onClick={annuler}
          className="inline-flex items-center gap-1.5 font-medium text-[#0071D7] transition-colors hover:text-[#005bb0] dark:text-[#7DC4FB]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Travaux</span>
        </button>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="font-semibold text-slate-900 dark:text-slate-100">{titre}</span>
      </nav>

      <PageHeader title={titre} subtitle={sousTitre} />

      <form className="space-y-5" onSubmit={enregistrer} noValidate>
        <Section
          icon={<Building2 size={18} />}
          title="Rattachement"
          description="Propriété et logement concernés par l'ordre de travail."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Propriété"
              value={proprieteId}
              error={erreurs.propriete}
              onChange={(event) => changerPropriete(Number(event.target.value))}
              options={state.proprietes.map((item) => ({ value: item.id, label: item.nom }))}
            />
            <Select
              label="Logement"
              value={logement?.id ?? ''}
              error={erreurs.logement}
              onChange={(event) => {
                setLogementId(Number(event.target.value));
                setErreurs((precedent) => ({ ...precedent, logement: '', imputation: '' }));
              }}
              options={unites.map((item) => ({
                value: item.id,
                label: `${item.designation}, ${formatFCFA(item.loyerMensuel)}`,
              }))}
            />
          </div>
          <div className="mt-4 grid gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-[12px] text-slate-600 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
            <p>
              Propriétaire :{' '}
              <strong className="font-medium text-slate-900 dark:text-white">
                {proprietaire ? `${proprietaire.nom} ${proprietaire.prenom || ''}`.trim() : 'Non renseigné'}
              </strong>
            </p>
            <p>
              Locataire en place :{' '}
              <strong className="font-medium text-slate-900 dark:text-white">
                {locataire ? `${locataire.prenom} ${locataire.nom}` : 'Logement vacant'}
              </strong>
            </p>
          </div>
        </Section>

        <Section
          icon={<Wrench size={18} />}
          title="Nature et description"
          description="Une nature courte pour la liste, une description pour le détail de l'intervention."
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <Input
              label="Nature des travaux"
              value={nature}
              error={erreurs.nature}
              onChange={(event) => {
                setNature(event.target.value);
                setErreurs((precedent) => ({ ...precedent, nature: '' }));
              }}
              placeholder="Ex. Réfection peinture cage d'escalier"
              required
            />
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="travaux-description"
                className="text-[13px] font-medium text-slate-600 dark:text-slate-300"
              >
                Description détaillée
              </label>
              <textarea
                id="travaux-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Détail des prestations, zone concernée, artisan…"
                className={champClasse}
              />
            </div>
          </div>
        </Section>

        <Section
          icon={<CalendarDays size={18} />}
          title="Dates"
          description="Date à laquelle l'intervention a été réalisée ou est planifiée."
        >
          <div className="max-w-xs">
            <Input
              label="Date d'intervention"
              type="date"
              value={date}
              error={erreurs.date}
              onChange={(event) => {
                setDate(event.target.value);
                setErreurs((precedent) => ({ ...precedent, date: '' }));
              }}
              required
            />
          </div>
        </Section>

        <Section
          icon={<Coins size={18} />}
          title="Montant et imputation"
          description="Montant en FCFA et destination de la déduction."
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
            <div>
              <Input
                label="Montant (FCFA)"
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                className="text-right tabular-nums"
                value={montant}
                error={erreurs.montant}
                onChange={(event) => {
                  setMontant(event.target.value);
                  setErreurs((precedent) => ({ ...precedent, montant: '', accord: '' }));
                }}
                required
              />
              <p className="mt-1.5 text-[12px] text-slate-500 dark:text-slate-400">
                Soit{' '}
                <strong className="font-medium tabular-nums text-slate-700 dark:text-slate-200">
                  {formatFCFA(montantNombre)}
                </strong>
              </p>
            </div>

            <fieldset className="min-w-0">
              <legend className="mb-2 text-[13px] font-medium text-slate-600 dark:text-slate-300">
                Imputation
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <label
                  className={cn(
                    'flex cursor-pointer flex-col gap-1 rounded-xl border p-3.5 transition-colors',
                    !imputationCaution
                      ? 'border-[#0071D7] bg-[#0071D7]/5 dark:border-[#7DC4FB] dark:bg-[#0071D7]/15'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                  )}
                >
                  <span className="flex items-center gap-2 text-[13px] font-medium text-slate-900 dark:text-white">
                    <input
                      type="radio"
                      name="imputation"
                      checked={!imputationCaution}
                      onChange={() => {
                        setImputationCaution(false);
                        setErreurs((precedent) => ({ ...precedent, imputation: '' }));
                      }}
                    />
                    Versement propriétaire
                  </span>
                  <span className="pl-5 text-[12px] text-slate-500 dark:text-slate-400">
                    Déduit du prochain versement à effectuer au propriétaire.
                  </span>
                </label>

                <label
                  className={cn(
                    'flex flex-col gap-1 rounded-xl border p-3.5 transition-colors',
                    cautionDisponible
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-60',
                    imputationCaution
                      ? 'border-[#0071D7] bg-[#0071D7]/5 dark:border-[#7DC4FB] dark:bg-[#0071D7]/15'
                      : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
                  )}
                >
                  <span className="flex items-center gap-2 text-[13px] font-medium text-slate-900 dark:text-white">
                    <input
                      type="radio"
                      name="imputation"
                      checked={imputationCaution}
                      disabled={!cautionDisponible}
                      onChange={() => {
                        setImputationCaution(true);
                        setErreurs((precedent) => ({ ...precedent, imputation: '' }));
                      }}
                    />
                    Caution / remise en état
                  </span>
                  <span className="pl-5 text-[12px] text-slate-500 dark:text-slate-400">
                    {cautionDisponible
                      ? `Retenu sur la restitution de caution${bail ? ` du bail n° ${bail.id}` : ''}.`
                      : 'Aucun bail actif pour ce logement.'}
                  </span>
                </label>
              </div>
              {erreurs.imputation && (
                <p className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400">
                  {erreurs.imputation}
                </p>
              )}
            </fieldset>
          </div>
        </Section>

        <Section
          icon={<ShieldCheck size={18} />}
          title="Accord du propriétaire"
          description="Le seuil paramétré dans les paramètres détermine quand l'accord formel est obligatoire."
        >
          <div
            className={cn(
              'rounded-xl border p-3.5',
              accordObligatoire
                ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/20'
                : 'border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/40'
            )}
          >
            <div className="flex items-start gap-2.5">
              <Sparkles
                size={16}
                className={cn(
                  'mt-0.5 shrink-0',
                  accordObligatoire ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                )}
              />
              <div className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  Seuil d&apos;accord configuré :{' '}
                  <strong className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatFCFA(seuilAccord)}
                  </strong>
                  {seuilAccord > 0
                    ? ' (accord obligatoire à partir de ce montant).'
                    : ' (accord systématiquement obligatoire pour tous les travaux).'}
                </p>
                <p className="mt-1">
                  {accordObligatoire
                    ? "L'accord du propriétaire est requis pour ce montant."
                    : "L'accord n'est pas obligatoire pour ce montant, mais peut être consigné."}
                </p>
              </div>
            </div>
          </div>

          <label
            className={cn(
              'mt-3 flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
              erreurs.accord
                ? 'border-red-300 bg-red-50/40 dark:border-red-900 dark:bg-red-950/20'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60'
            )}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]/25 dark:border-slate-600"
              checked={accord}
              onChange={(event) => {
                setAccord(event.target.checked);
                setErreurs((precedent) => ({ ...precedent, accord: '' }));
              }}
            />
            <span className="text-[13px] text-slate-700 dark:text-slate-300">
              <span className="block font-medium text-slate-900 dark:text-white">
                Accord du propriétaire obtenu
              </span>
              <span className="mt-0.5 block text-[12px] text-slate-500 dark:text-slate-400">
                {accordObligatoire
                  ? 'Obligatoire pour ce montant : cochez après avoir recueilli l’accord.'
                  : 'Facultatif : cochez si un accord a été obtenu.'}
              </span>
            </span>
          </label>
          {erreurs.accord && (
            <p className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400">
              {erreurs.accord}
            </p>
          )}
        </Section>

        <Section
          icon={<Paperclip size={18} />}
          title="Justificatifs"
          description="Références saisies et fichiers joints (devis, facture ou photo)."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Ajouter une référence"
                value={justificatifSaisi}
                onChange={(event) => setJustificatifSaisi(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    ajouterJustificatifSaisi();
                  }
                }}
                placeholder="Ex. devis-peinture.pdf"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="lg"
                iconLeft={<Plus size={15} />}
                onClick={ajouterJustificatifSaisi}
              >
                Ajouter
              </Button>
              <Button
                variant="outline"
                size="lg"
                iconLeft={<Paperclip size={15} />}
                onClick={() => document.getElementById('travaux-fichiers')?.click()}
              >
                Choisir des fichiers
              </Button>
              <input
                id="travaux-fichiers"
                type="file"
                multiple
                accept=".pdf,.docx,image/jpeg,image/png"
                className="sr-only"
                onChange={ajouterJustificatifsFichiers}
              />
            </div>
          </div>

          {fichiers.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {fichiers.map((fichier) => (
                <li
                  key={`${fichier.name}:${fichier.size}:${fichier.lastModified}`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[12px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                >
                  <Paperclip size={12} className="shrink-0" />
                  <span className="truncate">{fichier.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFichiers((precedent) =>
                        precedent.filter(
                          (item) =>
                            `${item.name}:${item.size}:${item.lastModified}` !==
                            `${fichier.name}:${fichier.size}:${fichier.lastModified}`
                        )
                      )
                    }
                    className="ml-0.5 rounded p-0.5 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-900"
                    aria-label={`Retirer ${fichier.name}`}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {documents.length > 0 && (
            <ul className="mt-4 flex flex-col gap-2">
              {documents.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[12px] dark:border-slate-700"
                >
                  <span className="min-w-0 truncate font-medium text-slate-700 dark:text-slate-200">
                    {document.nomFichier}
                    {document.taille ? (
                      <span className="ml-1 font-normal text-slate-400">
                        ({Math.ceil(document.taille / 1024)} Ko)
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      iconLeft={<Download size={13} />}
                      onClick={() => telechargerDocument(document)}
                    >
                      Télécharger
                    </Button>
                    {peutModifierTravaux && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                        iconLeft={<Trash2 size={13} />}
                        onClick={() => supprimerDocument(document)}
                      >
                        Supprimer
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {justificatifs.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {justificatifs.map((justificatif) => (
                <li
                  key={justificatif}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[12px] text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Paperclip size={12} className="shrink-0" />
                  <span className="truncate">{justificatif}</span>
                  <button
                    type="button"
                    onClick={() => retirerJustificatif(justificatif)}
                    className="ml-0.5 rounded p-0.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    aria-label={`Retirer ${justificatif}`}
                  >
                    <X size={12} />
                  </button>
                </li>
              ))}
            </ul>
          ) : fichiers.length === 0 && documents.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-slate-200 px-3 py-2 text-[12px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Aucun justificatif ajouté.
            </p>
          ) : null}
          {erreurs.justificatifs && (
            <p className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400">
              {erreurs.justificatifs}
            </p>
          )}
        </Section>

        <div className="flex flex-col-reverse gap-2 pb-2 sm:flex-row sm:justify-end">
          <Button variant="outline" size="lg" onClick={annuler} type="button">
            Annuler
          </Button>
          <Button variant="accent" size="lg" type="submit" loading={envoiDocuments}>
            {modeEdition ? 'Enregistrer les modifications' : 'Enregistrer'}
          </Button>
        </div>
      </form>
    </div>
  );
};
