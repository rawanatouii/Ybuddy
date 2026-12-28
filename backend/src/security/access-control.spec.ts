import { createTestApp, FAKE_HASH } from '../testing/create-test-app';
import { UserRole } from '../users/user.entity';

/**
 * Tests d'attaque : chaque cas joue une requête HTTP réelle contre l'API.
 * Ils verrouillent les deux failles relevées par le jury (hash exposé, propriété non contrôlée)
 * et celles trouvées pendant l'audit qui a suivi.
 */
describe('Sécurité — contrôle d\'accès (OWASP A01)', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  let coachA: any, coachB: any, clientA: any, clientB: any, admin: any;
  let clientId: number, requestId: number, programId: number, dayId: number, peId: number;
  let v2: any;

  const profile = {
    name: 'Agathe',
    healthConsent: true,
    age: 28,
    height: 168,
    weight: 62,
    diseases: 'Asthme-confidentiel',
    injuries: 'Genou',
    workoutFrequency: 3,
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    coachA = await ctx.addUser('coach-a', UserRole.COACH);
    coachB = await ctx.addUser('coach-b', UserRole.COACH);
    clientA = await ctx.addUser('client-a', UserRole.CLIENT);
    clientB = await ctx.addUser('client-b', UserRole.CLIENT);
    admin = await ctx.addUser('admin', UserRole.ADMIN);
    await ctx.exercises.save({ name: 'Squat', muscleGroup: 'legs' });
  });

  afterAll(() => ctx.app.close());

  // ── Faille n°1 du jury : hash et e-mail exposés ─────────────────────────────

  describe('exposition de données par les routes coach', () => {
    it('un anonyme ne reçoit que le profil public d\'un coach', async () => {
      const res = await ctx.call('GET', '/coaches/slug/coach-a');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ slug: 'coach-a', name: 'coach-a', publicProfileName: 'coach-a' });
      expect(res.raw).not.toContain(FAKE_HASH);
      expect(res.raw).not.toContain('@secret.test');
    });

    it('un slug inconnu répond 404', async () => {
      expect((await ctx.call('GET', '/coaches/slug/inconnu')).status).toBe(404);
    });

    it('le slug d\'un compte non coach répond 404', async () => {
      expect((await ctx.call('GET', '/coaches/slug/client-a')).status).toBe(404);
      expect((await ctx.call('GET', '/coaches/slug/admin')).status).toBe(404);
    });

    it('la liste des coachs ne contient ni hash ni e-mail', async () => {
      const res = await ctx.call('GET', '/coaches', clientA.token);
      expect(res.body).toHaveLength(2);
      expect(res.raw).not.toContain(FAKE_HASH);
      expect(res.raw).not.toContain('@secret.test');
    });
  });

  // ── Authentification obligatoire ────────────────────────────────────────────

  it.each([
    ['GET', '/coaches'],
    ['GET', '/clients'],
    ['GET', '/clients/1'],
    ['GET', '/clients/profile'],
    ['GET', '/requests'],
    ['GET', '/requests/coach/mine'],
    ['GET', '/programs'],
    ['GET', '/programs/1'],
    ['POST', '/programs/1/send'],
    ['POST', '/programs/1/revise'],
    ['POST', '/programs/1/change-requests'],
    ['GET', '/exercises'],
    ['GET', '/admin/users'],
    ['GET', '/admin/stats'],
    ['GET', '/auth/me'],
  ])('%s %s refuse un anonyme (401)', async (method, path) => {
    expect((await ctx.call(method, path)).status).toBe(401);
  });

  it('refuse un jeton falsifié', async () => {
    const [header, , signature] = clientA.token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: admin.user.id, role: 'ADMIN' })).toString('base64url');
    expect((await ctx.call('GET', '/admin/users', `${header}.${forged}.${signature}`)).status).toBe(401);
  });

  it('refuse un jeton expiré', async () => {
    const expired = ctx.jwt.sign({ sub: admin.user.id, role: 'ADMIN' }, { expiresIn: '-1s' });
    expect((await ctx.call('GET', '/admin/users', expired)).status).toBe(401);
  });

  it('la liste d\'administration ne contient aucun hash', async () => {
    const res = await ctx.call('GET', '/admin/users', admin.token);
    expect(res.status).toBe(200);
    expect(res.raw).not.toContain(FAKE_HASH);
  });

  // ── Élévation de privilèges ─────────────────────────────────────────────────

  describe('inscription', () => {
    const account = { email: 'pirate@test.fr', password: 'Entrainement#2026', role: 'CLIENT' };

    it('interdit de s\'inscrire comme ADMIN', async () => {
      expect((await ctx.call('POST', '/auth/register', undefined, { ...account, role: 'ADMIN' })).status).toBe(400);
    });

    it('refuse un mot de passe trop faible', async () => {
      expect((await ctx.call('POST', '/auth/register', undefined, { ...account, password: 'azerty' })).status).toBe(400);
      expect((await ctx.call('POST', '/auth/register', undefined, { ...account, password: 'aaaaaaaaaaaaaaaa' })).status).toBe(400);
    });

    it('refuse un champ non prévu par le DTO', async () => {
      expect((await ctx.call('POST', '/auth/register', undefined, { ...account, id: 1 })).status).toBe(400);
    });

    it('crée un compte valide sans renvoyer le mot de passe', async () => {
      const res = await ctx.call('POST', '/auth/register', undefined, account);
      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('CLIENT');
      expect(res.raw).not.toContain('$2');
    });
  });

  it.each([
    ['GET', '/admin/users'],
    ['GET', '/admin/stats'],
    ['GET', '/requests'],
    ['GET', '/programs'],
    ['POST', '/exercises'],
    ['DELETE', '/exercises/1'],
  ])('%s %s est interdit à un coach et à un client (403)', async (method, path) => {
    expect((await ctx.call(method, path, coachA.token, method === 'POST' ? {} : undefined)).status).toBe(403);
    expect((await ctx.call(method, path, clientA.token, method === 'POST' ? {} : undefined)).status).toBe(403);
  });

  // ── Faille n°2 du jury : propriété des ressources ───────────────────────────

  describe('demande de coaching', () => {
    it('refuse le profil sans consentement explicite (RGPD art. 9)', async () => {
      const res = await ctx.call('POST', '/clients/profile', clientA.token, { ...profile, healthConsent: false });
      expect(res.status).toBe(400);
    });

    it('enregistre le profil et date le consentement', async () => {
      const res = await ctx.call('POST', '/clients/profile', clientA.token, profile);
      expect(res.status).toBe(200);
      expect(res.body.healthConsentAt).toBeTruthy();
      clientId = res.body.id;
    });

    it('envoie la demande et notifie le coach par e-mail', async () => {
      const res = await ctx.call('POST', '/requests/coach-a', clientA.token);
      expect(res.status).toBe(201);
      requestId = res.body.id;
      expect(ctx.mail.notifyNewRequest).toHaveBeenCalledWith('coach-a@secret.test');
      expect(res.raw).not.toContain('@secret.test');
    });

    it('ne crée pas de doublon pour le même coach', async () => {
      const res = await ctx.call('POST', '/requests/coach-a', clientA.token);
      expect(res.body.id).toBe(requestId);
      expect(ctx.mail.notifyNewRequest).toHaveBeenCalledTimes(1);
    });

    it('un autre coach ne voit pas la fiche santé du client', async () => {
      expect((await ctx.call('GET', '/clients', coachB.token)).body).toEqual([]);
      expect((await ctx.call('GET', `/clients/${clientId}`, coachB.token)).status).toBe(404);
      expect((await ctx.call('GET', '/requests/coach/mine', coachB.token)).body).toEqual([]);
    });

    it('le coach sollicité voit la fiche, sans hash', async () => {
      const res = await ctx.call('GET', `/clients/${clientId}`, coachA.token);
      expect(res.body.diseases).toBe('Asthme-confidentiel');
      expect(res.raw).not.toContain(FAKE_HASH);
      const list = await ctx.call('GET', '/requests/coach/mine', coachA.token);
      expect(list.body).toHaveLength(1);
      expect(list.raw).not.toContain(FAKE_HASH);
    });

    it('l\'administrateur ne voit aucune donnée de santé', async () => {
      for (const path of ['/clients', '/requests']) {
        const res = await ctx.call('GET', path, admin.token);
        expect(res.status).toBe(200);
        expect(res.raw).not.toContain('Asthme-confidentiel');
        expect(res.raw).not.toContain(FAKE_HASH);
      }
    });

    it('aucun programme n\'est possible avant acceptation', async () => {
      const res = await ctx.call('POST', '/programs', coachA.token, { clientId, days: 7 });
      expect(res.status).toBe(404);
    });

    it('un autre coach ne peut pas répondre à la demande', async () => {
      const res = await ctx.call('PATCH', `/requests/${requestId}/status`, coachB.token, { status: 'approved' });
      expect(res.status).toBe(404);
    });

    it('refuse un statut hors liste', async () => {
      const res = await ctx.call('PATCH', `/requests/${requestId}/status`, coachA.token, { status: 'pending' });
      expect(res.status).toBe(400);
    });

    it('le coach destinataire accepte, une seule fois', async () => {
      const ok = await ctx.call('PATCH', `/requests/${requestId}/status`, coachA.token, { status: 'approved' });
      expect(ok.body.status).toBe('approved');
      expect(ctx.mail.notifyRequestStatus).toHaveBeenCalledWith('client-a@secret.test', true);
      const again = await ctx.call('PATCH', `/requests/${requestId}/status`, coachA.token, { status: 'rejected' });
      expect(again.status).toBe(409);
    });
  });

  describe('programme', () => {
    it('le coach crée un programme pour son client', async () => {
      const res = await ctx.call('POST', '/programs', coachA.token, { clientId, days: 2, duration: '4 semaines' });
      expect(res.status).toBe(201);
      expect(res.body.days).toHaveLength(2);
      programId = res.body.id;
      dayId = res.body.days[0].id;
    });

    it('un autre coach ne peut pas créer de programme pour ce client', async () => {
      expect((await ctx.call('POST', '/programs', coachB.token, { clientId, days: 2 })).status).toBe(404);
    });

    it('refuse un nombre de jours abusif', async () => {
      expect((await ctx.call('POST', '/programs', coachA.token, { clientId, days: 100000 })).status).toBe(400);
    });

    it('refuse l\'envoi d\'un programme vide', async () => {
      expect((await ctx.call('POST', `/programs/${programId}/send`, coachA.token)).status).toBe(400);
    });

    it('le coach auteur ajoute un exercice', async () => {
      const body = { exerciseId: 1, sets: 4, reps: 12 };
      const res = await ctx.call('POST', `/programs/day/${dayId}/exercises`, coachA.token, body);
      expect(res.status).toBe(201);
      expect(res.body.sets).toBe(4);
      peId = res.body.id;
    });

    it('un autre coach ne peut ni lire, ni modifier, ni envoyer', async () => {
      const body = { exerciseId: 1, sets: 3, reps: 10 };
      expect((await ctx.call('GET', `/programs/${programId}`, coachB.token)).status).toBe(404);
      expect((await ctx.call('POST', `/programs/day/${dayId}/exercises`, coachB.token, body)).status).toBe(404);
      expect((await ctx.call('DELETE', `/programs/day/exercise/${peId}`, coachB.token)).status).toBe(404);
      expect((await ctx.call('PATCH', `/programs/day/${dayId}/type`, coachB.token, { type: 'rest' })).status).toBe(404);
      expect((await ctx.call('POST', `/programs/${programId}/send`, coachB.token)).status).toBe(404);
    });

    it('le client ne voit pas un programme non envoyé', async () => {
      expect((await ctx.call('GET', `/programs/${programId}`, clientA.token)).status).toBe(404);
      expect((await ctx.call('GET', '/programs/client/mine', clientA.token)).body).toEqual([]);
    });

    it('le coach auteur envoie, le client est notifié et consulte', async () => {
      expect((await ctx.call('POST', `/programs/${programId}/send`, coachA.token)).status).toBe(200);
      expect(ctx.mail.notifyProgramSent).toHaveBeenCalledWith('client-a@secret.test', false);
      const res = await ctx.call('GET', `/programs/${programId}`, clientA.token);
      expect(res.status).toBe(200);
      expect(res.body.days[0].exercises[0].exercise.name).toBe('Squat');
      expect(res.raw).not.toContain(FAKE_HASH);
      expect(res.raw).not.toContain('Asthme-confidentiel');
    });

    it('un autre client ne peut pas lire le programme', async () => {
      expect((await ctx.call('GET', `/programs/${programId}`, clientB.token)).status).toBe(404);
    });

    it('un programme envoyé est verrouillé, même pour son auteur', async () => {
      const body = { exerciseId: 1, sets: 3, reps: 10 };
      expect((await ctx.call('POST', `/programs/day/${dayId}/exercises`, coachA.token, body)).status).toBe(409);
      expect((await ctx.call('DELETE', `/programs/day/exercise/${peId}`, coachA.token)).status).toBe(409);
      expect((await ctx.call('PATCH', `/programs/day/${dayId}/type`, coachA.token, { type: 'rest' })).status).toBe(409);
      expect((await ctx.call('POST', `/programs/${programId}/send`, coachA.token)).status).toBe(409);
    });
  });

  describe('modification d\'un programme envoyé', () => {
    const change = { reason: 'pain', dayNumber: 1, message: 'Douleur-confidentielle au genou pendant le squat' };
    const path = () => `/programs/${programId}/change-requests`;

    it('seul le client destinataire peut demander une modification', async () => {
      expect((await ctx.call('POST', path(), clientB.token, change)).status).toBe(404);
      expect((await ctx.call('POST', path(), coachA.token, change)).status).toBe(403);
      expect(ctx.changeRequests.rows).toHaveLength(0);
    });

    it.each([
      ['un motif hors liste', { reason: 'pirate' }],
      ['un message vide', { message: '             ' }],
      ['un message trop long', { message: 'a'.repeat(1001) }],
      ['un jour absent du programme', { dayNumber: 9 }],
      ['un champ non prévu', { status: 'done' }],
    ])('refuse %s', async (_label, wrong) => {
      expect((await ctx.call('POST', path(), clientA.token, { ...change, ...(wrong as object) })).status).toBe(400);
    });

    it('enregistre la demande et prévient le coach, sans le contenu', async () => {
      const res = await ctx.call('POST', path(), clientA.token, change);
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('pending');
      expect(ctx.mail.notifyChangeRequested).toHaveBeenCalledWith('coach-a@secret.test');
      expect((await ctx.call('POST', path(), clientA.token, change)).status).toBe(409);
    });

    it('le coach lit la demande, l\'administrateur ne la voit pas', async () => {
      const list = await ctx.call('GET', '/programs/coach/mine', coachA.token);
      expect(list.body[0].pendingChange.message).toBe(change.message);
      for (const url of ['/programs', `/programs/${programId}`]) {
        expect((await ctx.call('GET', url, admin.token)).raw).not.toContain('Douleur-confidentielle');
      }
    });

    it('un autre coach ou un client ne peut pas créer de nouvelle version', async () => {
      expect((await ctx.call('POST', `/programs/${programId}/revise`, coachB.token)).status).toBe(404);
      expect((await ctx.call('POST', `/programs/${programId}/revise`, clientA.token)).status).toBe(403);
    });

    it('le coach prépare une version 2, copie de la première', async () => {
      const res = await ctx.call('POST', `/programs/${programId}/revise`, coachA.token);
      v2 = res.body;
      expect(res.status).toBe(200);
      expect(v2).toMatchObject({ version: 2, sent: false, previousId: programId });
      expect(v2.days[0].exercises[0]).toMatchObject({ sets: 4, reps: 12 });
      expect(v2.pendingChange.message).toBe(change.message);
      // Un second clic rouvre le même brouillon
      expect((await ctx.call('POST', `/programs/${programId}/revise`, coachA.token)).body.id).toBe(v2.id);
    });

    it('le coach change les séries et le titre du jour, un autre coach non', async () => {
      const exercise = `/programs/day/exercise/${v2.days[0].exercises[0].id}`;
      const title = `/programs/day/${v2.days[0].id}/title`;
      expect((await ctx.call('PATCH', exercise, coachB.token, { sets: 1, reps: 1 })).status).toBe(404);
      expect((await ctx.call('PATCH', title, coachB.token, { title: 'Pirate' })).status).toBe(404);
      expect((await ctx.call('PATCH', exercise, coachA.token, { sets: 0, reps: 8 })).status).toBe(400);
      expect((await ctx.call('PATCH', title, coachA.token, { title: 'a'.repeat(61) })).status).toBe(400);
      expect((await ctx.call('PATCH', exercise, coachA.token, { sets: 5, reps: 8 })).status).toBe(200);
      expect((await ctx.call('PATCH', title, coachA.token, { title: ' Jambes ' })).body.title).toBe('Jambes');
    });

    it('le client garde la version 1 intacte tant que la version 2 n\'est pas envoyée', async () => {
      const mine = (await ctx.call('GET', '/programs/client/mine', clientA.token)).body;
      expect(mine).toHaveLength(1);
      expect(mine[0].days[0].exercises[0].sets).toBe(4);
      expect((await ctx.call('GET', `/programs/${v2.id}`, clientA.token)).status).toBe(404);
    });

    it('l\'envoi remplace la version 1, clôt la demande et prévient le client', async () => {
      expect((await ctx.call('POST', `/programs/${v2.id}/send`, coachA.token)).status).toBe(200);
      expect(ctx.mail.notifyProgramSent).toHaveBeenCalledWith('client-a@secret.test', true);
      const mine = (await ctx.call('GET', '/programs/client/mine', clientA.token)).body;
      expect(mine).toHaveLength(1);
      expect(mine[0]).toMatchObject({ version: 2, pendingChange: null });
      expect(mine[0].days[0]).toMatchObject({ title: 'Jambes' });
      expect(mine[0].days[0].exercises[0]).toMatchObject({ sets: 5, reps: 8 });
      expect(ctx.changeRequests.rows[0].status).toBe('done');
    });

    it('la version remplacée ne peut plus être ni révisée ni discutée', async () => {
      expect((await ctx.call('POST', `/programs/${programId}/revise`, coachA.token)).status).toBe(409);
      expect((await ctx.call('POST', path(), clientA.token, change)).status).toBe(409);
    });
  });

  it('les statistiques comptent les comptes par rôle', async () => {
    const res = await ctx.call('GET', '/admin/stats', admin.token);
    expect(res.body.totalCoaches).toBe(2);
    expect(res.body.totalPrograms).toBe(2);
    expect(res.body.mailStatus).toBe('off');
  });

  // ── Journal de sécurité (OWASP A09) ─────────────────────────────────────────

  describe('journal de sécurité', () => {
    beforeEach(() => ctx.securityLogger.ownershipViolation.mockClear());
    const violations = () => ctx.securityLogger.ownershipViolation.mock.calls.map((c) => c[0]);

    it.each([
      ['GET', () => `/programs/${programId}`, 'program', undefined],
      ['PATCH', () => `/programs/day/${dayId}/type`, 'program', { type: 'rest' }],
      ['DELETE', () => `/programs/day/exercise/${peId}`, 'program', undefined],
      ['GET', () => `/clients/${clientId}`, 'client', undefined],
      ['PATCH', () => `/requests/${requestId}/status`, 'request', { status: 'approved' }],
    ])('%s sur la ressource d\'un tiers est tracé, avec la réponse d\'une ressource inexistante', async (method, path, type, body) => {
      const intrusion = await ctx.call(method, path(), coachB.token, body);
      expect(violations()).toHaveLength(1);
      expect(violations()[0]).toMatchObject({ userId: coachB.user.id, resourceType: type, method });

      const missing = await ctx.call(method, path().replace(/\d+/, '99999'), coachB.token, body);
      expect(intrusion.status).toBe(404);
      expect(intrusion.raw).toBe(missing.raw);
      expect(violations()).toHaveLength(1);
    });

    it('l\'adresse IP ne peut pas être falsifiée par un en-tête', async () => {
      await ctx.call('GET', `/programs/${programId}`, coachB.token, undefined, { 'x-forwarded-for': '6.6.6.6' });
      expect(violations()[0].ip).not.toContain('6.6.6.6');
    });

    it('trace les accès refusés et les données invalides', () => {
      expect(ctx.securityLogger.accessDenied).toHaveBeenCalled();
      expect(ctx.securityLogger.validationError).toHaveBeenCalled();
    });
  });

  // ── Droits RGPD ─────────────────────────────────────────────────────────────

  it('le retrait du consentement efface les données de santé, y compris chez le coach', async () => {
    const res = await ctx.call('DELETE', '/clients/profile/health', clientA.token);
    expect(res.body.diseases).toBeNull();
    expect(res.body.healthConsentAt).toBeNull();
    const seenByCoach = await ctx.call('GET', `/clients/${clientId}`, coachA.token);
    expect(seenByCoach.raw).not.toContain('Asthme-confidentiel');
    expect((await ctx.call('POST', '/requests/coach-b', clientA.token)).status).toBe(400);
    // Le texte des demandes de modification est effacé aussi, et aucune nouvelle n'est acceptée
    expect(ctx.changeRequests.rows).toHaveLength(0);
    const again = { reason: 'other', message: 'Une nouvelle demande après retrait' };
    expect((await ctx.call('POST', `/programs/${v2.id}/change-requests`, clientA.token, again)).status).toBe(400);
  });

  // ── Vérification de l'adresse e-mail ────────────────────────────────────────

  describe('vérification de l\'adresse e-mail (SMTP actif)', () => {
    const account = { email: 'nouveau@test.fr', password: 'Entrainement#2026' };
    let token: string;

    beforeAll(() => {
      ctx.mail.enabled = true;
    });
    afterAll(() => {
      ctx.mail.enabled = false;
    });

    it('l\'inscription envoie un lien et ne donne aucun jeton de session', async () => {
      const res = await ctx.call('POST', '/auth/register', undefined, { ...account, role: 'CLIENT', applyTo: 'coach-a' });
      expect(res.status).toBe(201);
      expect(ctx.mail.sendVerification.mock.calls[0][2]).toBe('coach-a');
      expect(res.body).toEqual({ verificationRequired: true });
      token = ctx.mail.sendVerification.mock.calls[0][1];
      expect(ctx.users.rows.find((u) => u.email === account.email).verificationTokenHash).not.toBe(token);
    });

    it('la connexion est refusée et un nouveau lien remplace l\'ancien', async () => {
      expect((await ctx.call('POST', '/auth/login', undefined, { ...account, applyTo: 'coach-a' })).status).toBe(403);
      expect(ctx.mail.sendVerification.mock.calls[1][2]).toBe('coach-a');
      expect((await ctx.call('POST', '/auth/verify-email', undefined, { token })).status).toBe(400);
      token = ctx.mail.sendVerification.mock.calls[1][1];
    });

    it('refuse une page de retour qui n\'est pas un nom de coach', async () => {
      const body = { ...account, email: 'autre@test.fr', role: 'CLIENT', applyTo: 'x&redirect=https://pirate.test' };
      expect((await ctx.call('POST', '/auth/register', undefined, body)).status).toBe(400);
    });

    it('refuse un lien expiré', async () => {
      const user = ctx.users.rows.find((u) => u.email === account.email);
      const expiry = user.verificationExpiresAt;
      user.verificationExpiresAt = new Date(Date.now() - 1000);
      expect((await ctx.call('POST', '/auth/verify-email', undefined, { token })).status).toBe(400);
      user.verificationExpiresAt = expiry;
    });

    it('confirme le compte, une seule fois', async () => {
      const res = await ctx.call('POST', '/auth/verify-email', undefined, { token });
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(account.email);
      expect((await ctx.call('POST', '/auth/verify-email', undefined, { token })).status).toBe(400);
    });
  });

  // ── Suppression d'un compte ─────────────────────────────────────────────────

  describe('suppression d\'un compte par l\'administrateur', () => {
    it('est interdite aux autres rôles et sur son propre compte', async () => {
      expect((await ctx.call('DELETE', `/admin/users/${clientA.user.id}`, coachA.token)).status).toBe(403);
      expect((await ctx.call('DELETE', `/admin/users/${admin.user.id}`, admin.token)).status).toBe(400);
      expect((await ctx.call('DELETE', '/admin/users/99999', admin.token)).status).toBe(404);
    });

    it('efface la fiche, les demandes et les programmes, et invalide la session', async () => {
      expect((await ctx.call('DELETE', `/admin/users/${clientA.user.id}`, admin.token)).status).toBe(200);
      expect(ctx.clients.rows).toHaveLength(0);
      expect(ctx.requests.rows).toHaveLength(0);
      expect(ctx.programs.rows).toHaveLength(0);
      expect((await ctx.call('GET', '/auth/me', clientA.token)).status).toBe(401);
    });
  });

  // ── Entrées invalides et force brute ────────────────────────────────────────

  it('refuse un identifiant non numérique et un filtre hors liste', async () => {
    expect((await ctx.call('GET', '/programs/1%20OR%201=1', coachA.token)).status).toBe(400);
    expect((await ctx.call('GET', '/exercises?muscleGroup=pirate', coachA.token)).status).toBe(400);
  });

  it('l\'administrateur gère le catalogue d\'exercices', async () => {
    const body = { name: 'Burpees', muscleGroup: 'cardio' };
    const created = await ctx.call('POST', '/exercises', admin.token, body);
    expect(created.status).toBe(201);
    expect((await ctx.call('POST', '/exercises', admin.token, body)).status).toBe(409);
    const path = `/exercises/${created.body.id}`;
    expect((await ctx.call('PUT', path, admin.token, { description: 'Mouvement complet' })).body.description).toBe('Mouvement complet');
    expect((await ctx.call('DELETE', path, admin.token)).status).toBe(200);
    expect((await ctx.call('GET', path, admin.token)).status).toBe(404);
  });

  it('refuse une URL de média non HTTPS', async () => {
    const body = { name: 'Test', muscleGroup: 'legs', gifUrl: 'javascript:alert(1)' };
    expect((await ctx.call('POST', '/exercises', admin.token, body)).status).toBe(400);
  });

  it('bloque la connexion au-delà de 5 essais par minute (429)', async () => {
    const attempt = () => ctx.call('POST', '/auth/login', undefined, { email: 'x@test.fr', password: 'faux' });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await attempt()).status);
    expect(statuses[0]).toBe(401);
    expect(statuses[5]).toBe(429);
    expect(ctx.securityLogger.rateLimitExceeded).toHaveBeenCalled();
  }, 20000);
});
