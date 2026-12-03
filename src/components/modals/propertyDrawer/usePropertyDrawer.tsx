import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { compresserImage, listerPhotosPropriete } from '@/services/photoStorage';
import type { Propriete } from '@/types';
import { Home, Image as ImageIcon, Info } from 'lucide-react';
import { toast } from 'sonner';
import {
  construireReference,
  creerLogementDraft,
  prochainCodePropriete,
  type LogementDraft,
  type OngletDrawer,
  type PhotoDraft,
} from './model';

export interface UsePropertyDrawerOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyToEdit?: Propriete | null;
  onSuccess?: (propertyId: number) => void;
}

export function usePropertyDrawer({
  open,
  onOpenChange,
  propertyToEdit,
  onSuccess,
}: UsePropertyDrawerOptions) {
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

  return {
    isEditing,
    activeTab,
    setActiveTab,
    nom,
    setNom,
    code,
    setCode,
    localite,
    setLocalite,
    adresse,
    setAdresse,
    etatGeneral,
    setEtatGeneral,
    notes,
    setNotes,
    estRamiaGroup,
    setEstRamiaGroup,
    proprietaireId,
    setProprietaireId,
    photos,
    isCompressing,
    dragOver,
    setDragOver,
    fileInputRef,
    logements,
    nombreLogementsInput,
    applyType,
    setApplyType,
    applyLoyer,
    setApplyLoyer,
    showApplyAll,
    setShowApplyAll,
    saving,
    errorMsg,
    proprietairesTiers,
    mandatActif,
    duplicateRefs,
    handleNombreLogementsChange,
    handleAddUnit,
    handleDuplicateUnit,
    handleDeleteUnit,
    handleUnitChange,
    handleApplyToAll,
    processFiles,
    handleFileDrop,
    setCoverPhoto,
    deletePhoto,
    movePhoto,
    handleSubmit,
    onglets,
    baux: state.baux,
  };
}
