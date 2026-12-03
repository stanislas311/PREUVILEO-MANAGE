import { afterEach, describe, expect, it, vi } from 'vitest';

const sessionValues = new Map<string, string>();
const sessionStorageMock = {
  getItem: (key: string) => sessionValues.get(key) ?? null,
  setItem: (key: string, value: string) => sessionValues.set(key, value),
  removeItem: (key: string) => sessionValues.delete(key),
};

const apiUser = {
  id: 8,
  nom: 'N’Guessan',
  prenom: 'Clarisse',
  identifiant: 'clarisse',
  role: { id: 1, nom: 'Administrateur', protege: true },
  doitChangerMotDePasse: true,
  permissions: { ADMINISTRATION: 'MODIFICATION' },
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
  sessionValues.clear();
});

describe('Authentification API', () => {
  it('ouvre une session, conserve le jeton en sessionStorage et l’envoie pour le changement de mot de passe', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    vi.stubGlobal('window', { sessionStorage: sessionStorageMock });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        token: 'token-test',
        expiresIn: 3600,
        user: apiUser,
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { ouvrirSessionApi, changerMotDePasseApi } = await import('@/api/auth');
    const user = await ouvrirSessionApi('clarisse', 'MotDePasse123');
    await changerMotDePasseApi('MotDePasse123', 'NouveauPass456');

    expect(user.identifiant).toBe('clarisse');
    expect(sessionValues.get('preuvileo_api_session_token')).toBe('token-test');
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.test/api/auth/login');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      identifier: 'clarisse',
      password: 'MotDePasse123',
    });
    expect(new Headers(fetchMock.mock.calls[1][1].headers).get('Authorization')).toBe('Bearer token-test');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      currentPassword: 'MotDePasse123',
      newPassword: 'NouveauPass456',
    });
  });

  it('termine la session avec son jeton explicite après son retrait du stockage local', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.test/api');
    vi.stubGlobal('window', { sessionStorage: sessionStorageMock });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();

    const { fermerSessionApi } = await import('@/api/auth');
    await fermerSessionApi('token-to-revoke');

    expect(new Headers(fetchMock.mock.calls[0][1].headers).get('Authorization')).toBe('Bearer token-to-revoke');
  });
});
