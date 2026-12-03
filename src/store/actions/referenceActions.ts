import type { Logement, Locataire, Mandat, Proprietaire, Propriete } from '@/types';
import type { StoreContext } from '../storeContext';

export function createReferenceActions(ctx: StoreContext) {
  const addProprietaire = (prop: Omit<Proprietaire, 'id' | 'code' | 'archive' | 'dateCreation'>) => {
    const nextNum = ctx.state.proprietaires.length + 1;
    const code = `PROP-${nextNum.toString().padStart(4, '0')}`;
    const newProp: Proprietaire = {
      ...prop,
      id: Date.now(),
      code,
      archive: false,
      dateCreation: new Date().toISOString().split('T')[0],
    };
    ctx.state.proprietaires = [...ctx.state.proprietaires, newProp];
    ctx.logAction('Création propriétaire', 'Proprietaire', newProp.id, `Ajout de ${newProp.prenom || ''} ${newProp.nom} (${code})`);
    ctx.notify();
    return newProp;
  };

  const updateProprietaire = (id: number, modifs: Partial<Proprietaire>) => {
    ctx.state.proprietaires = ctx.state.proprietaires.map((p) =>
      p.id === id ? { ...p, ...modifs } : p
    );
    ctx.logAction('Modification propriétaire', 'Proprietaire', id, `Mise à jour des coordonnées`);
    ctx.notify();
  };

  const archiveProprietaire = (id: number) => {
    ctx.state.proprietaires = ctx.state.proprietaires.map((p) =>
      p.id === id ? { ...p, archive: true } : p
    );
    ctx.logAction('Archivage propriétaire', 'Proprietaire', id, `Archivage logique`);
    ctx.notify();
  };

  const addMandat = (mandat: Omit<Mandat, 'id' | 'actif'>) => {
    const newMandat: Mandat = {
      ...mandat,
      id: Date.now(),
      actif: true,
    };
    ctx.state.mandats = [...ctx.state.mandats, newMandat];
    ctx.logAction('Enregistrement mandat', 'Mandat', newMandat.id, `Taux ${newMandat.tauxCommission}% sur propriété ID ${newMandat.proprieteId}`);
    ctx.notify();
    return newMandat;
  };

  const addPropriete = (prop: Omit<Propriete, 'id' | 'code' | 'archive'>) => {
    const nextNum = ctx.state.proprietes.length + 1;
    const code = `BIEN-${nextNum.toString().padStart(4, '0')}`;
    const newProp: Propriete = {
      ...prop,
      id: Date.now(),
      code,
      archive: false,
    };
    ctx.state.proprietes = [...ctx.state.proprietes, newProp];
    ctx.logAction('Création propriété', 'Propriete', newProp.id, `Création ${newProp.nom} (${newProp.localite})`);
    ctx.notify();
    return newProp;
  };

  const addLogement = (log: Omit<Logement, 'id' | 'code'>) => {
    const newLog: Logement = {
      ...log,
      id: Date.now(),
      code: log.designation,
    };
    ctx.state.logements = [...ctx.state.logements, newLog];
    ctx.logAction('Création logement', 'Logement', newLog.id, `Logement ${newLog.designation} loyer ${newLog.loyerMensuel} FCFA`);
    ctx.notify();
    return newLog;
  };

  const addLocataire = (loc: Omit<Locataire, 'id' | 'code' | 'dateCreation'>) => {
    const nextNum = ctx.state.locataires.length + 1;
    const code = `LOC-${nextNum.toString().padStart(4, '0')}`;
    const newLoc: Locataire = {
      ...loc,
      id: Date.now(),
      code,
      dateCreation: new Date().toISOString().split('T')[0],
    };
    ctx.state.locataires = [...ctx.state.locataires, newLoc];
    ctx.logAction('Création locataire', 'Locataire', newLoc.id, `Ajout locataire ${newLoc.prenom} ${newLoc.nom} (${code})`);
    ctx.notify();
    return newLoc;
  };

  const updateLocataire = (id: number, modifs: Partial<Locataire>) => {
    ctx.state.locataires = ctx.state.locataires.map((l) =>
      l.id === id ? { ...l, ...modifs } : l
    );
    ctx.logAction('Modification locataire', 'Locataire', id, `Mise à jour fiche locataire`);
    ctx.notify();
  };

  return {
    addProprietaire,
    updateProprietaire,
    archiveProprietaire,
    addMandat,
    addPropriete,
    addLogement,
    addLocataire,
    updateLocataire,
  };
}
