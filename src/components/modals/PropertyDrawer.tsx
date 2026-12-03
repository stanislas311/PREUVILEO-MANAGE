import React from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/Button';
import type { Propriete } from '@/types';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { PropertyInfoTab } from './propertyDrawer/PropertyInfoTab';
import { PropertyPhotosTab } from './propertyDrawer/PropertyPhotosTab';
import { PropertyUnitsTab } from './propertyDrawer/PropertyUnitsTab';
import { usePropertyDrawer } from './propertyDrawer/usePropertyDrawer';

export interface PropertyDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyToEdit?: Propriete | null;
  onSuccess?: (propertyId: number) => void;
  onRequestNewOwner?: () => void;
}

export const PropertyDrawer: React.FC<PropertyDrawerProps> = ({
  open,
  onOpenChange,
  propertyToEdit,
  onSuccess,
  onRequestNewOwner,
}) => {
  const {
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
    baux,
  } = usePropertyDrawer({ open, onOpenChange, propertyToEdit, onSuccess });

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
            <PropertyInfoTab
              nom={nom}
              setNom={setNom}
              code={code}
              setCode={setCode}
              localite={localite}
              setLocalite={setLocalite}
              adresse={adresse}
              setAdresse={setAdresse}
              etatGeneral={etatGeneral}
              setEtatGeneral={setEtatGeneral}
              notes={notes}
              setNotes={setNotes}
              estRamiaGroup={estRamiaGroup}
              setEstRamiaGroup={setEstRamiaGroup}
              proprietaireId={proprietaireId}
              setProprietaireId={setProprietaireId}
              proprietairesTiers={proprietairesTiers}
              mandatActif={mandatActif ?? null}
              onRequestNewOwner={onRequestNewOwner}
            />
          )}

          {activeTab === 'photos' && (
            <PropertyPhotosTab
              photos={photos}
              isCompressing={isCompressing}
              dragOver={dragOver}
              setDragOver={setDragOver}
              fileInputRef={fileInputRef}
              handleFileDrop={handleFileDrop}
              processFiles={(files) => void processFiles(files)}
              setCoverPhoto={setCoverPhoto}
              deletePhoto={deletePhoto}
              movePhoto={movePhoto}
            />
          )}

          {activeTab === 'logements' && (
            <PropertyUnitsTab
              logements={logements}
              duplicateRefs={duplicateRefs}
              baux={baux}
              nombreLogementsInput={nombreLogementsInput}
              handleNombreLogementsChange={handleNombreLogementsChange}
              showApplyAll={showApplyAll}
              setShowApplyAll={setShowApplyAll}
              applyType={applyType}
              setApplyType={setApplyType}
              applyLoyer={applyLoyer}
              setApplyLoyer={setApplyLoyer}
              handleApplyToAll={handleApplyToAll}
              handleAddUnit={handleAddUnit}
              handleDuplicateUnit={handleDuplicateUnit}
              handleDeleteUnit={handleDeleteUnit}
              handleUnitChange={handleUnitChange}
            />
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
