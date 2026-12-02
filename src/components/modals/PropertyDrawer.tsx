import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { useAppStore } from '@/store/useAppStore';
import { getStatutLogementDerive } from '@/services/unitLifecycleService';
import { compresserImage, listerPhotosPropriete } from '@/services/photoStorage';
import type { Propriete, StatutLogement } from '@/types';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  Home,
  Image as ImageIcon,
  Info,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { toast } from 'sonner';

export interface PropertyDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyToEdit?: Propriete | null;
  onSuccess?: (propertyId: number) => void;
  onRequestNewOwner?: () => void;
}

type OngletDrawer = 'info' | 'photos' | 'logements';

interface PhotoDraft {
  id?: string;
  dataUrl: string;
  nomFichier: string;
  taille: number;
  estCouverture: boolean;
  ordre: number;
}

interface LogementDraft {
  id?: number;
  reference: string;
  type: string;
  loyerMensuel: number;
  compteurElectricite: string;
  compteurEau: string;
  etat: string;
  tauxCommissionSpecifique: string;
  aConfigurer: boolean;
  statut: StatutLogement;
}

const TYPES_LOGEMENT = [
  'Studio',
  '2 pièces',
  '3 pièces',
  '4 pièces',
  'Villa',
  'Chambre-salon',
  'Bureau',
  'Magasin',
  'Autre',
];

const ETATS_LOGEMENT = ['Très bon état', 'Bon état', 'À rafraîchir', 'En travaux'];
const ETATS_GENERAUX = ['Très bon état', 'Bon état', 'Travaux à prévoir', 'En rénovation'];

const LOCALITES_SUGGEREES = [
  'Bonoua',
  'Samo',
  'Bassam',
  'Port-Bouët',
  'Marcory',
  'Abobo',
  'Cocody',
  'Koumassi',
  'Yopougon',
];

function prochainCodePropriete(proprietes: Propriete[]): string {
  let maximum = 0;
  for (const propriete of proprietes) {
    const correspondance = /^BIEN-(\d+)$/.exec(propriete.code.trim().toUpperCase());
    if (correspondance) maximum = Math.max(maximum, Number(correspondance[1]));
  }
  return `BIEN-${String(maximum + 1).padStart(4, '0')}`;
}

function construireReference(base: string, index: number): string {
  const code = (base || 'BIEN').trim().toUpperCase();
  return `${code}-${String(index).padStart(2, '0')}`;
}

function creerLogementDraft(base: string, index: number): LogementDraft {
  const reference = construireReference(base, index);
  return {
    reference,
    type: 'Studio',
    loyerMensuel: 50000,
    compteurElectricite: '',
    compteurEau: '',
    etat: 'Bon état',
    tauxCommissionSpecifique: '',
    aConfigurer: false,
    statut: 'VACANT',
  };
}

export const PropertyDrawer: React.FC<PropertyDrawerProps> = ({
  open,
  onOpenChange,
  propertyToEdit,
  onSuccess,
  onRequestNewOwner,
}) => {
  const { state, creerProprieteAvecLogements, modifierProprieteAvecLogements } = useAppStore();
  const isEditing = Boolean(propertyToEdit);

  const [activeTab, setActiveTab] = useState<OngletDrawer>('info');

  const [nom, setNom] = useState('');
  const [code, setCode] = useState('');
  const [localite, setLocalite] = useState('Bonoua');
  const [adresse, setAdresse] = useState('');
  const [etatGeneral, setEtatGeneral] = useState('Bon état');
  const [notes, setNotes] = useState('');
  const [estRamiaGroup, setEstRamiaGroup] = useState(false);
  const [proprietaireId, setProprietaireId] = useState<number | ''>('');

  const [photos, setPhotos] = useState<PhotoDraft[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [logements, setLogements] = useState<LogementDraft[]>([]);
  const [nombreLogementsInput, setNombreLogementsInput] = useState('1');
  const [applyType, setApplyType] = useState('Studio');
  const [applyLoyer, setApplyLoyer] = useState('50000');
  const [showApplyAll, setShowApplyAll] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab('info');
    setErrorMsg(null);
    setSaving(false);

    if (propertyToEdit) {
      setNom(propertyToEdit.nom);
      setCode(propertyToEdit.code);
      setLocalite(propertyToEdit.localite || 'Bonoua');
      setAdresse(propertyToEdit.adresse || '');
      setEtatGeneral(propertyToEdit.etatGeneral || 'Bon état');
      setNotes(propertyToEdit.notes || '');
      setProprietaireId(propertyToEdit.proprietaireId);

      const proprietaire = state.proprietaires.find(
        (item) => item.id === propertyToEdit.proprietaireId
      );
      setEstRamiaGroup(Boolean(proprietaire?.estRamiaGroup));

      const logementsExistants: LogementDraft[] = state.logements
        .filter((logement) => logement.proprieteId === propertyToEdit.id)
        .map((logement) => ({
          id: logement.id,
          reference: logement.code || logement.designation,
          type: logement.type,
          loyerMensuel: logement.loyerMensuel,
          compteurElectricite: logement.compteurElectricite || '',
          compteurEau: logement.compteurEau || '',
          etat: logement.etat || 'Bon état',
          tauxCommissionSpecifique:
            logement.tauxCommissionSpecifique !== undefined
              ? String(logement.tauxCommissionSpecifique)
              : '',
          aConfigurer: Boolean(logement.aConfigurer),
          statut: logement.statut,
        }));

      setLogements(logementsExistants);
      setNombreLogementsInput(String(logementsExistants.length || 1));

      listerPhotosPropriete(propertyToEdit.id)
        .then((stockees) => {
          if (stockees.length > 0) {
            setPhotos(
              stockees.map((photo) => ({
                id: photo.id,
                dataUrl: photo.dataUrl,
                nomFichier: photo.nomFichier,
                taille: photo.taille,
                estCouverture: photo.estCouverture,
                ordre: photo.ordre,
              }))
            );
          } else if (propertyToEdit.photoUrl) {
            setPhotos([
              {
                dataUrl: propertyToEdit.photoUrl,
                nomFichier: 'Photo de couverture',
                taille: 0,
                estCouverture: true,
                ordre: 0,
              },
            ]);
          } else {
            setPhotos([]);
          }
        })
        .catch(() => {
          setPhotos(
            propertyToEdit.photoUrl
              ? [
                  {
                    dataUrl: propertyToEdit.photoUrl,
                    nomFichier: 'Photo de couverture',
                    taille: 0,
                    estCouverture: true,
                    ordre: 0,
                  },
                ]
              : []
          );
        });
      return;
    }

    const defaultCode = prochainCodePropriete(state.proprietes);
    const premierTiers = state.proprietaires.find(
      (item) => !item.estRamiaGroup && !item.archive
    );
    const ramia = state.proprietaires.find((item) => item.estRamiaGroup && !item.archive);

    setNom('');
    setCode(defaultCode);
    setLocalite('Bonoua');
    setAdresse('');
    setEtatGeneral('Bon état');
    setNotes('');
    setEstRamiaGroup(!premierTiers && Boolean(ramia));
    setProprietaireId(premierTiers?.id ?? ramia?.id ?? '');
    setPhotos([]);
    setLogements([creerLogementDraft(defaultCode, 1)]);
    setNombreLogementsInput('1');
  }, [open, propertyToEdit, state.proprietaires, state.logements, state.proprietes]);

  const ramiaOwner = useMemo(
    () => state.proprietaires.find((item) => item.estRamiaGroup && !item.archive),
    [state.proprietaires]
  );

  const proprietairesTiers = useMemo(
    () => state.proprietaires.filter((item) => !item.estRamiaGroup && !item.archive),
    [state.proprietaires]
  );

  const proprietaireEffectif = estRamiaGroup
    ? ramiaOwner?.id
    : proprietaireId
      ? Number(proprietaireId)
      : undefined;

  const mandatActif = useMemo(() => {
    if (estRamiaGroup || !proprietaireEffectif) return null;
    return state.mandats.find(
      (mandat) =>
        mandat.proprietaireId === proprietaireEffectif &&
        mandat.actif &&
        (!propertyToEdit || mandat.proprieteId === propertyToEdit.id || !mandat.proprieteId)
    );
  }, [estRamiaGroup, proprietaireEffectif, state.mandats, propertyToEdit]);

  const duplicateRefs = useMemo(() => {
    const occurrences = new Map<string, number>();
    for (const logement of logements) {
      const reference = logement.reference.trim().toUpperCase();
      if (!reference) continue;
      occurrences.set(reference, (occurrences.get(reference) || 0) + 1);
    }
    const doublons = new Set<string>();
    occurrences.forEach((valeur, reference) => {
      if (valeur > 1) doublons.add(reference);
    });
    return doublons;
  }, [logements]);

  const referenceUnique = (base: string, depart: number): string => {
    const existantes = new Set(logements.map((logement) => logement.reference.trim().toUpperCase()));
    let index = depart;
    let reference = construireReference(base, index);
    while (existantes.has(reference.toUpperCase())) {
      index += 1;
      reference = construireReference(base, index);
    }
    return reference;
  };

  const handleNombreLogementsChange = (valeur: string) => {
    setNombreLogementsInput(valeur);
    const nombre = parseInt(valeur, 10);
    if (Number.isNaN(nombre) || nombre < 1) return;

    if (nombre > logements.length) {
      const ajouts: LogementDraft[] = [];
      for (let index = logements.length; index < nombre; index += 1) {
        const draft = creerLogementDraft(code, index + 1);
        if (logements.some((item) => item.reference.toUpperCase() === draft.reference.toUpperCase())) {
          draft.reference = referenceUnique(code, index + 1);
        }
        ajouts.push(draft);
      }
      setLogements([...logements, ...ajouts]);
    } else if (nombre < logements.length) {
      setLogements(logements.slice(0, nombre));
    }
  };

  const handleAddUnit = () => {
    const draft = creerLogementDraft(code, logements.length + 1);
    if (logements.some((item) => item.reference.toUpperCase() === draft.reference.toUpperCase())) {
      draft.reference = referenceUnique(code, logements.length + 1);
    }
    const misAJour = [...logements, draft];
    setLogements(misAJour);
    setNombreLogementsInput(String(misAJour.length));
  };

  const handleDuplicateUnit = (index: number) => {
    const source = logements[index];
    const reference = referenceUnique(code, logements.length + 1);
    const copie: LogementDraft = {
      ...source,
      id: undefined,
      reference,
      statut: 'VACANT',
    };
    const misAJour = [...logements, copie];
    setLogements(misAJour);
    setNombreLogementsInput(String(misAJour.length));
    toast.success(`Logement dupliqué sous la référence ${reference}.`);
  };

  const handleDeleteUnit = (index: number) => {
    if (logements.length <= 1) {
      toast.error('Une propriété doit comporter au moins un logement.');
      return;
    }
    const misAJour = logements.filter((_, position) => position !== index);
    setLogements(misAJour);
    setNombreLogementsInput(String(misAJour.length));
  };

  const handleUnitChange = <K extends keyof LogementDraft>(
    index: number,
    field: K,
    value: LogementDraft[K]
  ) => {
    const misAJour = [...logements];
    misAJour[index] = { ...misAJour[index], [field]: value };
    setLogements(misAJour);
  };

  const handleApplyToAll = () => {
    const loyer = parseInt(applyLoyer, 10);
    const misAJour = logements.map((logement) => ({
      ...logement,
      type: applyType || logement.type,
      loyerMensuel: Number.isNaN(loyer) || loyer < 0 ? logement.loyerMensuel : loyer,
    }));
    setLogements(misAJour);
    setShowApplyAll(false);
    toast.success(
      `Type « ${applyType} » et loyer appliqués aux ${logements.length} logements.`
    );
  };

  const processFiles = async (files: FileList | File[]) => {
    const liste = Array.from(files);
    if (liste.length === 0) return;

    setIsCompressing(true);
    const nouvelles: PhotoDraft[] = [...photos];
    let ajoutees = 0;

    for (const fichier of liste) {
      try {
        const { dataUrl, taille } = await compresserImage(fichier);
        nouvelles.push({
          dataUrl,
          nomFichier: fichier.name,
          taille,
          estCouverture: nouvelles.length === 0,
          ordre: nouvelles.length,
        });
        ajoutees += 1;
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Traitement de l’image impossible.';
        toast.error(`${fichier.name} : ${message}`);
      }
    }

    setIsCompressing(false);
    setPhotos(nouvelles);
    if (ajoutees > 0) {
      toast.success(`${ajoutees} photo(s) prête(s) pour l’enregistrement.`);
    }
  };

  const handleFileDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    if (event.dataTransfer.files) void processFiles(event.dataTransfer.files);
  };

  const setCoverPhoto = (index: number) => {
    setPhotos((actuelles) =>
      actuelles.map((photo, position) => ({
        ...photo,
        estCouverture: position === index,
      }))
    );
    toast.success('Photo de couverture définie.');
  };

  const deletePhoto = (index: number) => {
    const restantes = photos.filter((_, position) => position !== index);
    if (restantes.length > 0 && !restantes.some((photo) => photo.estCouverture)) {
      restantes[0] = { ...restantes[0], estCouverture: true };
    }
    setPhotos(restantes.map((photo, position) => ({ ...photo, ordre: position })));
  };

  const movePhoto = (index: number, direction: 'gauche' | 'droite') => {
    const cible = direction === 'gauche' ? index - 1 : index + 1;
    if (cible < 0 || cible >= photos.length) return;
    const misAJour = [...photos];
    const [deplacee] = misAJour.splice(index, 1);
    misAJour.splice(cible, 0, deplacee);
    setPhotos(misAJour.map((photo, position) => ({ ...photo, ordre: position })));
  };

  const validateForm = (): boolean => {
    setErrorMsg(null);

    if (!nom.trim()) {
      setErrorMsg('Veuillez renseigner le nom de la propriété.');
      setActiveTab('info');
      return false;
    }

    if (!proprietaireEffectif) {
      setErrorMsg('Veuillez sélectionner un propriétaire pour ce bien.');
      setActiveTab('info');
      return false;
    }

    if (logements.length === 0) {
      setErrorMsg('Veuillez ajouter au moins un logement.');
      setActiveTab('logements');
      return false;
    }

    if (duplicateRefs.size > 0) {
      setErrorMsg(
        `Références dupliquées : ${Array.from(duplicateRefs).join(', ')}. Chaque logement doit avoir une référence unique.`
      );
      setActiveTab('logements');
      return false;
    }

    for (let index = 0; index < logements.length; index += 1) {
      const logement = logements[index];
      if (!logement.reference.trim()) {
        setErrorMsg(`Le logement n°${index + 1} n’a pas de référence.`);
        setActiveTab('logements');
        return false;
      }
      if (!Number.isSafeInteger(logement.loyerMensuel) || logement.loyerMensuel < 0) {
        setErrorMsg(`Le loyer du logement n°${index + 1} doit être un entier FCFA positif ou nul.`);
        setActiveTab('logements');
        return false;
      }
      if (logement.tauxCommissionSpecifique.trim() !== '') {
        const taux = Number(logement.tauxCommissionSpecifique);
        if (!Number.isFinite(taux) || taux < 0 || taux > 100) {
          setErrorMsg(`Le taux spécifique du logement n°${index + 1} doit être compris entre 0 et 100.`);
          setActiveTab('logements');
          return false;
        }
      }
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm() || !proprietaireEffectif) return;

    setSaving(true);
    setErrorMsg(null);

    const logementsPayload = logements.map((logement) => ({
      id: logement.id,
      reference: logement.reference.trim(),
      designation: logement.reference.trim(),
      type: logement.type,
      loyerMensuel: logement.loyerMensuel,
      compteurElectricite: logement.compteurElectricite.trim() || undefined,
      compteurEau: logement.compteurEau.trim() || undefined,
      etat: logement.etat,
      tauxCommissionSpecifique:
        logement.tauxCommissionSpecifique.trim() === ''
          ? undefined
          : Number(logement.tauxCommissionSpecifique),
      aConfigurer: logement.aConfigurer,
    }));

    try {
      if (isEditing && propertyToEdit) {
        const resultat = await modifierProprieteAvecLogements(propertyToEdit.id, {
          nom: nom.trim(),
          code: code.trim().toUpperCase() || undefined,
          adresse: adresse.trim(),
          localite: localite.trim(),
          etatGeneral,
          notes: notes.trim(),
          proprietaireId: proprietaireEffectif,
          logements: logementsPayload,
          photos: photos.map((photo, index) => ({
            id: photo.id,
            dataUrl: photo.dataUrl,
            nomFichier: photo.nomFichier,
            taille: photo.taille,
            estCouverture: photo.estCouverture,
            ordre: index,
          })),
        });

        if (!resultat.success) {
          setErrorMsg(resultat.message || 'Échec de la modification.');
          return;
        }

        toast.success(`Propriété « ${nom.trim()} » mise à jour avec succès.`);
        onOpenChange(false);
        onSuccess?.(propertyToEdit.id);
      } else {
        const resultat = await creerProprieteAvecLogements({
          nom: nom.trim(),
          code: code.trim().toUpperCase() || undefined,
          adresse: adresse.trim(),
          localite: localite.trim(),
          etatGeneral,
          notes: notes.trim(),
          proprietaireId: proprietaireEffectif,
          logements: logementsPayload.map(({ id: _id, ...logement }) => logement),
          photos: photos.map((photo) => ({
            dataUrl: photo.dataUrl,
            nomFichier: photo.nomFichier,
            taille: photo.taille,
            estCouverture: photo.estCouverture,
          })),
        });

        if (!resultat.success) {
          setErrorMsg(resultat.message || 'Échec de la création.');
          return;
        }

        toast.success(
          `Propriété « ${nom.trim()} » et ses ${logements.length} logements créés avec succès.`
        );
        onOpenChange(false);
        onSuccess?.(resultat.propriete.id);
      }
    } catch (error) {
      console.error('Erreur de soumission de la propriété :', error);
      setErrorMsg('Une erreur inattendue est survenue.');
    } finally {
      setSaving(false);
    }
  };

  const onglets: Array<{ id: OngletDrawer; label: string; icone: React.ReactNode }> = [
    { id: 'info', label: '1. Informations', icone: <Info size={15} /> },
    { id: 'photos', label: `2. Photos (${photos.length})`, icone: <ImageIcon size={15} /> },
    { id: 'logements', label: `3. Logements (${logements.length})`, icone: <Home size={15} /> },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex h-full w-full flex-col sm:max-w-2xl md:max-w-3xl lg:max-w-4xl"
      >
        <SheetHeader className="mb-3 shrink-0 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0071D7]/10 text-[#0071D7] dark:bg-[#0071D7]/20">
              <Building2 size={20} />
            </div>
            <div>
              <SheetTitle className="text-[17px] font-semibold text-slate-900 dark:text-white">
                {isEditing
                  ? `Modifier la propriété : ${propertyToEdit?.nom}`
                  : 'Nouvelle propriété'}
              </SheetTitle>
              <SheetDescription className="text-[12px] text-slate-500">
                Informations, photos HD et configuration des logements.
              </SheetDescription>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/70">
            {onglets.map((onglet) => (
              <button
                key={onglet.id}
                type="button"
                onClick={() => setActiveTab(onglet.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-medium transition-colors ${
                  activeTab === onglet.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {onglet.icone}
                <span>{onglet.label}</span>
              </button>
            ))}
          </div>
        </SheetHeader>

        {errorMsg && (
          <div className="mx-1 mb-2 flex shrink-0 items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[13px] text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-1 pr-2">
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Nom du bien / résidence"
                  placeholder="ex: Résidence Comoé"
                  value={nom}
                  onChange={(event) => setNom(event.target.value)}
                  required
                />
                <Input
                  label="Code référence (auto)"
                  placeholder="ex: BIEN-0014"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Input
                    label="Localité"
                    list="localites-suggestions"
                    value={localite}
                    onChange={(event) => setLocalite(event.target.value)}
                    required
                  />
                  <datalist id="localites-suggestions">
                    {LOCALITES_SUGGEREES.map((suggestion) => (
                      <option key={suggestion} value={suggestion} />
                    ))}
                  </datalist>
                </div>
                <Input
                  label="Adresse ou repère géographique"
                  placeholder="ex: Quartier Résidentiel, carrefour Bananeraie"
                  value={adresse}
                  onChange={(event) => setAdresse(event.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="etat-general-propriete"
                    className="text-[13px] font-medium text-slate-600 dark:text-slate-300"
                  >
                    État général du bâtiment
                  </label>
                  <select
                    id="etat-general-propriete"
                    value={etatGeneral}
                    onChange={(event) => setEtatGeneral(event.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {ETATS_GENERAUX.map((etat) => (
                      <option key={etat} value={etat}>
                        {etat}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Notes & observations"
                  placeholder="ex: Sécurité 24h/24, portail automatique"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={estRamiaGroup}
                    onChange={(event) => setEstRamiaGroup(event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                  />
                  <div>
                    <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
                      Propriété de RAMIA GROUP elle-même (patrimoine propre)
                    </span>
                    <p className="text-[12px] text-slate-500 dark:text-slate-400">
                      Cochez si cet immeuble appartient directement à l’agence RAMIA GROUP SARLU.
                    </p>
                  </div>
                </label>

                {estRamiaGroup ? (
                  <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-[13px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <ShieldCheck size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      <strong>Patrimoine propre :</strong> Aucun mandat, aucun frais d’agence,
                      aucun versement.
                    </span>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="proprietaire-propriete"
                        className="block text-[13px] font-medium text-slate-700 dark:text-slate-300"
                      >
                        Propriétaire bailleur <span className="text-red-500">*</span>
                      </label>
                      {onRequestNewOwner && (
                        <button
                          type="button"
                          onClick={onRequestNewOwner}
                          className="text-[12px] font-medium text-[#0071D7] hover:underline dark:text-[#7DC4FB]"
                        >
                          + Créer un nouveau propriétaire
                        </button>
                      )}
                    </div>

                    <select
                      id="proprietaire-propriete"
                      value={proprietaireId}
                      onChange={(event) => setProprietaireId(Number(event.target.value) || '')}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- Sélectionner un propriétaire --</option>
                      {proprietairesTiers.map((proprietaire) => (
                        <option key={proprietaire.id} value={proprietaire.id}>
                          {proprietaire.nom} {proprietaire.prenom || ''} ({proprietaire.code} ·{' '}
                          {proprietaire.telephone})
                        </option>
                      ))}
                    </select>

                    {proprietaireId && (
                      <div className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[12px] text-blue-900 dark:border-blue-900/30 dark:bg-blue-950/30 dark:text-blue-200">
                        <Info size={16} className="shrink-0 text-[#0071D7]" />
                        <div>
                          {mandatActif ? (
                            <span>
                              Mandat actif <strong>#{mandatActif.id}</strong> · Taux de commission
                              de gestion : <strong>{mandatActif.tauxCommission}%</strong> (valable
                              jusqu’au {mandatActif.dateFin})
                            </span>
                          ) : (
                            <span>
                              Aucun mandat actif rattaché pour le moment (le taux standard de
                              gestion sera appliqué).
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'photos' && (
            <div className="space-y-4">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleFileDrop}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                  dragOver
                    ? 'border-[#0071D7] bg-[#0071D7]/5'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0071D7]/10 text-[#0071D7]">
                  <Upload size={22} />
                </div>
                <div className="mt-3 text-[14px] font-semibold text-slate-800 dark:text-slate-100">
                  Glissez-déposez des photos de la propriété ici
                </div>
                <p className="mt-1 text-[12px] text-slate-500">
                  Formats acceptés : JPG, PNG, WebP (max 10 Mo par photo, compression WebP
                  automatique à 1 600 px).
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) void processFiles(event.target.files);
                    event.target.value = '';
                  }}
                />

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={isCompressing}
                  className="mt-3"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Sélectionner des images
                </Button>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-2.5 text-[12px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Info size={15} className="shrink-0 text-slate-500" />
                <span>
                  <strong>Stockage haute capacité IndexedDB :</strong> les photos ne saturent pas le
                  quota local et sont intégrées aux exports de sauvegarde JSON.
                </span>
              </div>

              {photos.length === 0 ? (
                <div className="py-6 text-center text-[13px] text-slate-400">
                  Aucune photo ajoutée pour l’instant. Une illustration par défaut sera utilisée.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((photo, index) => (
                    <div
                      key={photo.id || `${photo.nomFichier}-${index}`}
                      className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                        <img
                          src={photo.dataUrl}
                          alt={photo.nomFichier}
                          className="h-full w-full object-cover"
                        />
                        {photo.estCouverture && (
                          <div className="absolute left-2 top-2 rounded-md bg-[#0071D7] px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                            Couverture
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between p-2 text-[11px]">
                        <span className="max-w-[100px] truncate text-slate-600 dark:text-slate-300">
                          {photo.nomFichier}
                        </span>

                        <div className="flex items-center gap-1">
                          {!photo.estCouverture && (
                            <button
                              type="button"
                              onClick={() => setCoverPhoto(index)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-amber-500 dark:hover:bg-slate-800"
                              title="Définir comme photo de couverture"
                              aria-label={`Définir la photo ${index + 1} comme couverture`}
                            >
                              <Star size={14} />
                            </button>
                          )}
                          {index > 0 && (
                            <button
                              type="button"
                              onClick={() => movePhoto(index, 'gauche')}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                              title="Déplacer à gauche"
                              aria-label={`Déplacer la photo ${index + 1} à gauche`}
                            >
                              ←
                            </button>
                          )}
                          {index < photos.length - 1 && (
                            <button
                              type="button"
                              onClick={() => movePhoto(index, 'droite')}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                              title="Déplacer à droite"
                              aria-label={`Déplacer la photo ${index + 1} à droite`}
                            >
                              →
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deletePhoto(index)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/40"
                            title="Supprimer la photo"
                            aria-label={`Supprimer la photo ${index + 1}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'logements' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="nombre-logements"
                    className="text-[13px] font-medium text-slate-700 dark:text-slate-300"
                  >
                    Nombre total de logements :
                  </label>
                  <input
                    id="nombre-logements"
                    type="number"
                    min={1}
                    max={100}
                    value={nombreLogementsInput}
                    onChange={(event) => handleNombreLogementsChange(event.target.value)}
                    className="h-8 w-16 rounded-md border border-slate-200 bg-white text-center text-[13px] font-semibold tabular-nums text-slate-900 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconLeft={<Wand2 size={14} />}
                    onClick={() => setShowApplyAll((visible) => !visible)}
                  >
                    Appliquer à tous...
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    iconLeft={<Plus size={14} />}
                    onClick={handleAddUnit}
                  >
                    Ajouter un lot
                  </Button>
                </div>
              </div>

              {showApplyAll && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3 text-[13px] dark:border-blue-900/40 dark:bg-blue-950/30">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-blue-900 dark:text-blue-200">Type :</span>
                    <select
                      value={applyType}
                      onChange={(event) => setApplyType(event.target.value)}
                      className="h-8 rounded-md border border-blue-200 bg-white px-2 text-[12px] text-slate-800 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {TYPES_LOGEMENT.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-medium text-blue-900 dark:text-blue-200">
                      Loyer mensuel :
                    </span>
                    <input
                      type="number"
                      step={5000}
                      value={applyLoyer}
                      onChange={(event) => setApplyLoyer(event.target.value)}
                      className="h-8 w-28 rounded-md border border-blue-200 bg-white px-2 text-[12px] font-semibold tabular-nums text-slate-800 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100"
                    />
                    <span className="text-[12px] text-slate-500">FCFA</span>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={handleApplyToAll}
                  >
                    Confirmer sur les {logements.length} lots
                  </Button>
                </div>
              )}

              {duplicateRefs.size > 0 && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-[12px] text-red-700 dark:border-red-900/40 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>
                    Références dupliquées :{' '}
                    <strong>{Array.from(duplicateRefs).join(', ')}</strong>. Chaque logement doit
                    avoir une référence unique.
                  </span>
                </div>
              )}

              <div className="space-y-3">
                {logements.map((logement, index) => {
                  const reference = logement.reference.trim().toUpperCase();
                  const estDupliquee = duplicateRefs.has(reference);
                  const statutAffiche = logement.id
                    ? getStatutLogementDerive(
                        { id: logement.id, statut: logement.statut },
                        state.baux
                      )
                    : logement.statut;

                  return (
                    <div
                      key={logement.id ?? `nouveau-${index}`}
                      className={`relative rounded-xl border p-3 transition-colors ${
                        estDupliquee
                          ? 'border-red-300 bg-red-50/20 dark:border-red-800 dark:bg-red-950/20'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-[12px] dark:border-slate-800">
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {index + 1}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Lot #{index + 1}
                          </span>
                          <Badge variant={statutAffiche === 'OCCUPE' ? 'actif' : 'neutre'}>
                            {statutAffiche === 'OCCUPE' ? 'Occupé' : 'Vacant'}
                          </Badge>
                          {logement.aConfigurer && (
                            <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              À configurer
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDuplicateUnit(index)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                            title="Dupliquer ce logement"
                          >
                            <Copy size={13} />
                            <span>Dupliquer</span>
                          </button>
                          {logements.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteUnit(index)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40"
                              title="Supprimer ce logement"
                            >
                              <Trash2 size={13} />
                              <span>Supprimer</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            Référence lot <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            aria-label={`Référence du logement ${index + 1}`}
                            value={logement.reference}
                            onChange={(event) =>
                              handleUnitChange(index, 'reference', event.target.value)
                            }
                            className={`h-8 w-full rounded-md border px-2 text-[12px] font-medium outline-none transition-colors dark:bg-slate-950 ${
                              estDupliquee
                                ? 'border-red-500 bg-red-50 text-red-900'
                                : 'border-slate-200 text-slate-900 focus:border-[#0071D7] dark:border-slate-700 dark:text-slate-100'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            Type de bien
                          </label>
                          <select
                            aria-label={`Type du logement ${index + 1}`}
                            value={logement.type}
                            onChange={(event) =>
                              handleUnitChange(index, 'type', event.target.value)
                            }
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            {TYPES_LOGEMENT.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            Loyer de base (FCFA)
                          </label>
                          <input
                            type="number"
                            step={1000}
                            min={0}
                            aria-label={`Loyer du logement ${index + 1}`}
                            value={logement.loyerMensuel}
                            onChange={(event) =>
                              handleUnitChange(
                                index,
                                'loyerMensuel',
                                parseInt(event.target.value, 10) || 0
                              )
                            }
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] font-semibold tabular-nums text-slate-900 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                            État du logement
                          </label>
                          <select
                            aria-label={`État du logement ${index + 1}`}
                            value={logement.etat}
                            onChange={(event) =>
                              handleUnitChange(index, 'etat', event.target.value)
                            }
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-[12px] text-slate-800 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            {ETATS_LOGEMENT.map((etat) => (
                              <option key={etat} value={etat}>
                                {etat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                            Compteur CIE (Électricité)
                          </label>
                          <input
                            type="text"
                            placeholder="ex: CIE-048210"
                            aria-label={`Compteur CIE du logement ${index + 1}`}
                            value={logement.compteurElectricite}
                            onChange={(event) =>
                              handleUnitChange(index, 'compteurElectricite', event.target.value)
                            }
                            className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          />
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                            Compteur SODECI (Eau)
                          </label>
                          <input
                            type="text"
                            placeholder="ex: SOD-11849"
                            aria-label={`Compteur SODECI du logement ${index + 1}`}
                            value={logement.compteurEau}
                            onChange={(event) =>
                              handleUnitChange(index, 'compteurEau', event.target.value)
                            }
                            className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          />
                        </div>

                        <div>
                          <label className="mb-0.5 block text-[11px] font-medium text-slate-500">
                            Taux spécifique (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={1}
                            placeholder="Défaut"
                            aria-label={`Taux spécifique du logement ${index + 1}`}
                            value={logement.tauxCommissionSpecifique}
                            onChange={(event) =>
                              handleUnitChange(
                                index,
                                'tauxCommissionSpecifique',
                                event.target.value
                              )
                            }
                            className="h-7 w-full rounded border border-slate-200 bg-slate-50/50 px-2 text-[11px] text-slate-700 outline-none focus:border-[#0071D7] dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                          />
                        </div>

                        <div className="flex items-center pt-3">
                          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                            <input
                              type="checkbox"
                              checked={logement.aConfigurer}
                              onChange={(event) =>
                                handleUnitChange(index, 'aConfigurer', event.target.checked)
                              }
                              className="h-3.5 w-3.5 rounded border-slate-300 text-[#0071D7] focus:ring-[#0071D7]"
                            />
                            <span>Marquer « à configurer »</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <SheetFooter className="mt-3 shrink-0 flex-row items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            {activeTab !== 'info' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                iconLeft={<ArrowLeft size={14} />}
                onClick={() => {
                  if (activeTab === 'logements') setActiveTab('photos');
                  else if (activeTab === 'photos') setActiveTab('info');
                }}
              >
                Précédent
              </Button>
            )}
            {activeTab !== 'logements' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                iconRight={<ArrowRight size={14} />}
                onClick={() => {
                  if (activeTab === 'info') setActiveTab('photos');
                  else if (activeTab === 'photos') setActiveTab('logements');
                }}
              >
                Suivant
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              loading={saving}
              iconLeft={<CheckCircle2 size={15} />}
              onClick={() => void handleSubmit()}
            >
              {isEditing ? 'Enregistrer les modifications' : 'Créer la propriété'}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
