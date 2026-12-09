import type { Logement, Locataire, Mandat, Proprietaire, Propriete } from '@/types';
import type { StoreContext } from '../storeContext';
import { isApiConfigured } from '@/api/client';
import { chargerMandatsApi, chargerProprietairesApi, creerMandatApi, creerProprietaireApi } from '@/api/owners';
import { creerLogementApi } from '@/api/properties';
import { chargerLocatairesApi, creerLocataireApi } from '@/api/tenants';

export function createReferenceActions(ctx: StoreContext) {
  const chargerProprietaires = async () => {
    if (!isApiConfigured()) return;
    ctx.state.proprietaires = await chargerProprietairesApi();
    ctx.notify();
  };

  const addProprietaire = async (prop: Omit<Proprietaire, 'id' | 'code' | 'archive' | 'dateCreation'>) => {
    if (isApiConfigured()) {
      const owner = await creerProprietaireApi(prop);
      ctx.state.proprietaires = [...ctx.state.proprietaires.filter((item) => item.id !== owner.id), owner];
      ctx.notify();
      return owner;
    }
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

  const updateProprietaire = async (id: number, modifs: Partial<Proprietaire>) => {
    if (isApiConfigured()) {
      throw new Error('La modification des propriétaires est indisponible pour le moment.');
    }
    ctx.state.proprietaires = ctx.state.proprietaires.map((p) =>
      p.id === id ? { ...p, ...modifs } : p
    );
    ctx.logAction('Modification propriétaire', 'Proprietaire', id, `Mise à jour des coordonnées`);
    ctx.notify();
  };

  const archiveProprietaire = async (id: number) => {
    if (isApiConfigured()) {
      throw new Error('L’archivage des propriétaires est indisponible pour le moment.');
    }
    ctx.state.proprietaires = ctx.state.proprietaires.map((p) =>
      p.id === id ? { ...p, archive: true } : p
    );
    ctx.logAction('Archivage propriétaire', 'Proprietaire', id, `Archivage logique`);
    ctx.notify();
  };

  const chargerMandats = async () => {
    if (!isApiConfigured()) return;
    ctx.state.mandats = await chargerMandatsApi();
    ctx.notify();
  };

  const addMandat = async (mandat: Omit<Mandat, 'id' | 'actif'>) => {
    if (isApiConfigured()) {
      const created = await creerMandatApi(mandat);
      ctx.state.mandats = [...ctx.state.mandats, created];
      ctx.notify();
      return created;
    }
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

  const addLogement = async (log: Omit<Logement, 'id' | 'code'>) => {
    if (isApiConfigured()) {
      const created = await creerLogementApi(log);
      ctx.state.logements = [...ctx.state.logements, created];
      ctx.state.proprietes = ctx.state.proprietes.map((property) =>
        property.id === created.proprieteId
          ? { ...property, nombreLogements: property.nombreLogements + 1 }
          : property
      );
      ctx.notify();
      return created;
    }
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

  const chargerLocataires = async () => {
    if (!isApiConfigured()) return;
    ctx.state.locataires = await chargerLocatairesApi();
    ctx.notify();
  };

  const addLocataire = async (loc: Omit<Locataire, 'id' | 'code' | 'dateCreation'>) => {
    if (isApiConfigured()) {
      const created = await creerLocataireApi(loc);
      ctx.state.locataires = [...ctx.state.locataires, created];
      ctx.notify();
      return created;
    }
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

  const updateLocataire = async (id: number, modifs: Partial<Locataire>) => {
    if (isApiConfigured()) {
      throw new Error('La modification des locataires est indisponible pour le moment.');
    }
    ctx.state.locataires = ctx.state.locataires.map((l) =>
      l.id === id ? { ...l, ...modifs } : l
    );
    ctx.logAction('Modification locataire', 'Locataire', id, `Mise à jour fiche locataire`);
    ctx.notify();
  };

  return {
    chargerProprietaires,
    addProprietaire,
    updateProprietaire,
    archiveProprietaire,
    addMandat,
    chargerMandats,
    addPropriete,
    addLogement,
    addLocataire,
    chargerLocataires,
    updateLocataire,
  };
}
