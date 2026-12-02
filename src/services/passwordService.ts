const PREFIXE_HACHAGE = 'pbkdf2_sha256';
const ITERATIONS_PAR_DEFAUT = 120_000;
const LONGUEUR_CLE_OCTETS = 32;
const LONGUEUR_SEL_OCTETS = 16;

const MAJUSCULES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MINUSCULES = 'abcdefghijkmnopqrstuvwxyz';
const CHIFFRES = '23456789';
const SYMBOLES = '!@#$%*-_+=?';
const TOUS_LES_CARACTERES = `${MAJUSCULES}${MINUSCULES}${CHIFFRES}${SYMBOLES}`;

function obtenirCrypto(): Crypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle || !cryptoApi.getRandomValues) {
    throw new Error('Le chiffrement Web Crypto est indisponible dans cet environnement.');
  }
  return cryptoApi;
}

function octetsEnBase64(octets: Uint8Array): string {
  let binaire = '';
  const tailleBloc = 0x8000;
  for (let index = 0; index < octets.length; index += tailleBloc) {
    binaire += String.fromCharCode(...octets.subarray(index, index + tailleBloc));
  }
  return btoa(binaire);
}

function base64EnOctets(value: string): Uint8Array<ArrayBuffer> {
  const binaire = atob(value);
  const octets = new Uint8Array(new ArrayBuffer(binaire.length));
  for (let index = 0; index < binaire.length; index += 1) {
    octets[index] = binaire.charCodeAt(index);
  }
  return octets;
}

async function deriverCle(
  motDePasse: string,
  sel: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<Uint8Array<ArrayBuffer>> {
  const cryptoApi = obtenirCrypto();
  const cle = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(motDePasse),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: sel,
      iterations,
      hash: 'SHA-256',
    },
    cle,
    LONGUEUR_CLE_OCTETS * 8
  );
  return new Uint8Array(bits);
}

function comparerEnTempsConstant(gauche: Uint8Array, droite: Uint8Array): boolean {
  if (gauche.length !== droite.length) return false;
  let difference = 0;
  for (let index = 0; index < gauche.length; index += 1) {
    difference |= gauche[index] ^ droite[index];
  }
  return difference === 0;
}

export function estMotDePasseHache(value: string | undefined | null): boolean {
  if (!value) return false;
  return /^pbkdf2_sha256\$\d+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/.test(value);
}

export async function hasherMotDePasse(
  motDePasse: string,
  iterations = ITERATIONS_PAR_DEFAUT
): Promise<string> {
  const cryptoApi = obtenirCrypto();
  const sel = cryptoApi.getRandomValues(new Uint8Array(LONGUEUR_SEL_OCTETS));
  const hash = await deriverCle(motDePasse, sel, iterations);
  return `${PREFIXE_HACHAGE}$${iterations}$${octetsEnBase64(sel)}$${octetsEnBase64(hash)}`;
}

export async function verifierMotDePasse(
  motDePasse: string,
  hashStocke: string | undefined | null
): Promise<boolean> {
  if (!motDePasse || !estMotDePasseHache(hashStocke)) return false;
  const [, iterationsTexte, selBase64, hashBase64] = hashStocke!.split('$');
  const iterations = Number(iterationsTexte);
  if (!Number.isSafeInteger(iterations) || iterations <= 0) return false;

  try {
    const sel = base64EnOctets(selBase64);
    const attendu = base64EnOctets(hashBase64);
    const calcule = await deriverCle(motDePasse, sel, iterations);
    return comparerEnTempsConstant(calcule, attendu);
  } catch {
    return false;
  }
}

function choisirCaractere(ensemble: string, octets: Uint8Array, index: number): string {
  return ensemble[octets[index] % ensemble.length];
}

export function genererMotDePasseTemporaire(longueur = 14): string {
  const cryptoApi = obtenirCrypto();
  const octets = cryptoApi.getRandomValues(new Uint8Array(longueur));
  const caracteres = [
    choisirCaractere(MAJUSCULES, octets, 0),
    choisirCaractere(MINUSCULES, octets, 1),
    choisirCaractere(CHIFFRES, octets, 2),
    choisirCaractere(SYMBOLES, octets, 3),
  ];

  for (let index = 4; index < longueur; index += 1) {
    caracteres.push(choisirCaractere(TOUS_LES_CARACTERES, octets, index));
  }

  for (let index = caracteres.length - 1; index > 0; index -= 1) {
    const cible = octets[index] % (index + 1);
    [caracteres[index], caracteres[cible]] = [caracteres[cible], caracteres[index]];
  }

  return caracteres.join('');
}

export function validerNouveauMotDePasse(
  nouveauMotDePasse: string,
  ancienMotDePasse?: string
): string | null {
  if (nouveauMotDePasse.length < 8) {
    return 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
  }
  if (!/[A-Za-z]/.test(nouveauMotDePasse) || !/\d/.test(nouveauMotDePasse)) {
    return 'Le nouveau mot de passe doit contenir au moins une lettre et un chiffre.';
  }
  if (ancienMotDePasse && nouveauMotDePasse === ancienMotDePasse) {
    return "Le nouveau mot de passe doit être différent de l'ancien.";
  }
  return null;
}
