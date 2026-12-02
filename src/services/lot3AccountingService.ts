import type { Bail, Echeance, Travaux, Versement } from '@/types';
import type { MoisCloture } from '@/store/useAppStore';

export interface FrozenMonthTotals {
  attendu: number;
  encaisse: number;
  reste: number;
}

export function calculateFrozenMonthTotals(
  echeances: Echeance[],
  mois: number,
  annee: number
): FrozenMonthTotals {
  const monthEntries = echeances.filter(
    (entry) => entry.mois === mois && entry.annee === annee
  );
  return {
    attendu: monthEntries.reduce((sum, entry) => sum + entry.montant, 0),
    encaisse: monthEntries.reduce((sum, entry) => sum + entry.montantPaye, 0),
    reste: monthEntries.reduce((sum, entry) => sum + entry.resteDu, 0),
  };
}

export function isMonthClosed(
  closures: Pick<MoisCloture, 'mois' | 'annee'>[],
  date: string
): boolean {
  const [year, month] = date.split('-').map(Number);
  return closures.some((closure) => closure.mois === month && closure.annee === year);
}

export function correctFrozenMonthTotals(
  closure: MoisCloture | undefined,
  totals: FrozenMonthTotals,
  reason: string,
  roleName: string | undefined
): { ok: true; closure: MoisCloture; auditDetails: string } | { ok: false; error: string } {
  if (roleName !== 'Administrateur') {
    return { ok: false, error: 'Réservé à la directrice.' };
  }
  const trimmedReason = reason.trim();
  if (!closure) return { ok: false, error: 'Mois non clôturé.' };
  if (!trimmedReason) return { ok: false, error: 'Motif obligatoire.' };
  if (
    Object.values(totals).some((amount) => !Number.isSafeInteger(amount) || amount < 0) ||
    totals.attendu !== totals.encaisse + totals.reste
  ) {
    return { ok: false, error: 'Totaux invalides : attendu doit égaler encaissé + reste.' };
  }
  const before = closure.totauxFiges;
  const updatedClosure = { ...closure, totauxFiges: totals };
  return {
    ok: true,
    closure: updatedClosure,
    auditDetails:
      `${closure.mois}/${closure.annee} · ${trimmedReason} · ` +
      `avant ${before.attendu}/${before.encaisse}/${before.reste} · ` +
      `après ${totals.attendu}/${totals.encaisse}/${totals.reste}`,
  };
}

export function validerVersementAutorise(
  versements: Versement[],
  versementId: number,
  data: {
    dateVersement: string;
    mode: Versement['mode'];
    reference?: string;
  },
  roleName: string | undefined,
  userId: number | undefined
): { ok: true; versements: Versement[] } | { ok: false; error: string } {
  if (roleName !== 'Administrateur') {
    return { ok: false, error: 'Réservé à la directrice.' };
  }
  const target = versements.find((versement) => versement.id === versementId);
  if (!target || target.statut === 'VERSE') {
    return { ok: false, error: 'Versement introuvable ou déjà versé.' };
  }
  return {
    ok: true,
    versements: versements.map((versement) =>
      versement.id === versementId
        ? {
            ...versement,
            statut: 'VERSE',
            dateVersement: data.dateVersement,
            mode: data.mode,
            reference: data.reference,
            valideParId: userId,
          }
        : versement
    ),
  };
}

export function accordProprietaireRequis(montant: number, seuil: number): boolean {
  if (!Number.isFinite(seuil) || seuil <= 0) return true;
  return montant >= seuil;
}

export type VersementReminder =
  | { status: 'PAID'; label: string }
  | { status: 'UPCOMING'; label: string }
  | { status: 'DUE'; label: string }
  | { status: 'OVERDUE'; label: string };

export function getVersementReminder(
  statut: Versement['statut'],
  datePrevisionnelle: string,
  dateReference: string
): VersementReminder {
  if (statut === 'VERSE') return { status: 'PAID', label: 'Versement effectué' };
  const due = new Date(`${datePrevisionnelle}T00:00:00Z`).getTime();
  const today = new Date(`${dateReference}T00:00:00Z`).getTime();
  if (today > due) return { status: 'OVERDUE', label: 'Versement en retard' };
  if (today === due) return { status: 'DUE', label: 'Versement à effectuer aujourd’hui' };
  return { status: 'UPCOMING', label: 'Rappel : versement à effectuer avant le 15' };
}

export function travauxImputesSurCaution(travaux: Travaux[], bailId: number): number {
  return travaux
    .filter(
      (work) =>
        work.estRemiseEnEtat &&
        work.bailId === bailId &&
        work.statut === 'TERMINE'
    )
    .reduce((sum, work) => sum + work.montant, 0);
}

export function validateWorkAllocation(
  work: Omit<Travaux, 'id'>,
  baux: Bail[]
): { ok: true } | { ok: false; error: string } {
  if (!Number.isSafeInteger(work.montant) || work.montant <= 0) {
    return { ok: false, error: 'Le montant des travaux doit être un entier positif.' };
  }
  if (!work.justificatifs?.some((attachment) => attachment.trim())) {
    return { ok: false, error: 'Au moins un justificatif doit être rattaché aux travaux.' };
  }
  if (work.estRemiseEnEtat) {
    if (work.bailId == null || !baux.some((bail) => bail.id === work.bailId)) {
      return { ok: false, error: 'Un travail de remise en état doit être rattaché à un bail.' };
    }
  } else if (work.bailId != null) {
    return { ok: false, error: 'Un travail courant ne peut pas être imputé à une caution.' };
  }
  return { ok: true };
}
