/**
 * Contrôle de sécurité sur une API démarrée (CI ou serveur), avec la vraie base MariaDB.
 * Usage : API_URL=http://localhost:3000/api node scripts/smoke-security.mjs
 * Crée des comptes jetables : ne pas lancer sur une base contenant des données réelles.
 */
const API = process.env.API_URL || 'http://localhost:3000/api';
const PASSWORD = 'Entrainement#2026';
const run = Date.now().toString(36);
let failures = 0;

function check(label, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`);
  if (!ok) failures++;
}

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const raw = await res.text();
  return { status: res.status, raw, headers: res.headers, body: raw ? JSON.parse(raw) : null };
}

const register = async (name, role) => {
  const slug = `${name}-${run}`;
  const res = await call('POST', '/auth/register', null, { email: `${slug}@example.com`, password: PASSWORD, role, name, slug });
  return { slug, token: res.body?.access_token, status: res.status };
};

/** Le catalogue est vide sur une base neuve : l'administrateur de test y crée un exercice. */
async function firstExercise() {
  const list = await call('GET', '/exercises', coachA.token);
  if (list.body?.length) return list.body[0].id;
  const login = await call('POST', '/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  return (await call('POST', '/exercises', login.body?.access_token, { name: `Squat ${run}`, muscleGroup: 'legs' })).body?.id;
}

const clean = (raw) => !raw.includes('$2') && !raw.includes('@example.com');

check('API et base disponibles', (await call('GET', '/health')).status === 200);

const coachA = await register('coach-a', 'COACH');
const coachB = await register('coach-b', 'COACH');
const clientA = await register('client-a', 'CLIENT');
const clientB = await register('client-b', 'CLIENT');
check('Inscriptions valides', [coachA, coachB, clientA, clientB].every((a) => a.status === 201));
check('Inscription ADMIN refusée', (await register('pirate', 'ADMIN')).status === 400);

const publicCoach = await call('GET', `/coaches/slug/${coachA.slug}`);
check('Profil public sans hash ni e-mail', publicCoach.status === 200 && clean(publicCoach.raw));
check('En-têtes de sécurité présents', !!publicCoach.headers.get('x-frame-options') && !publicCoach.headers.get('x-powered-by'));
check('Liste des coachs sans hash ni e-mail', clean((await call('GET', '/coaches', clientA.token)).raw));
for (const path of ['/clients', '/programs/1', '/requests', '/admin/users', '/exercises']) {
  check(`Anonyme refusé sur ${path}`, (await call('GET', path)).status === 401);
}

const profile = { name: 'Client A', healthConsent: true, age: 30, diseases: 'Asthme', workoutFrequency: 3 };
check('Profil sans consentement refusé', (await call('POST', '/clients/profile', clientA.token, { ...profile, healthConsent: false })).status === 400);
const saved = await call('POST', '/clients/profile', clientA.token, profile);
check('Profil avec consentement enregistré', saved.status === 200 && !!saved.body.healthConsentAt);
const request = await call('POST', `/requests/${coachA.slug}`, clientA.token);
check('Demande envoyée', request.status === 201 && clean(request.raw));

check('Autre coach : fiche client invisible', (await call('GET', `/clients/${saved.body.id}`, coachB.token)).status === 404);
check('Autre coach : ne peut pas répondre', (await call('PATCH', `/requests/${request.body.id}/status`, coachB.token, { status: 'approved' })).status === 404);
check('Coach sollicité : accepte', (await call('PATCH', `/requests/${request.body.id}/status`, coachA.token, { status: 'approved' })).status === 200);

const program = await call('POST', '/programs', coachA.token, { clientId: saved.body.id, days: 2, duration: '4 semaines' });
check('Programme créé avec ses jours', program.status === 201 && program.body.days.length === 2);
const id = program.body.id;
const day = program.body.days[0].id;
check('Autre coach : ne lit pas le programme', (await call('GET', `/programs/${id}`, coachB.token)).status === 404);
check('Autre coach : ne modifie pas le programme', (await call('PATCH', `/programs/day/${day}/type`, coachB.token, { type: 'rest' })).status === 404);
check('Autre coach : n\'envoie pas le programme', (await call('POST', `/programs/${id}/send`, coachB.token)).status === 404);
check('Client : programme non envoyé invisible', (await call('GET', `/programs/${id}`, clientA.token)).status === 404);
check('Autre client : programme invisible', (await call('GET', `/programs/${id}`, clientB.token)).status === 404);
check('Envoi d\'un programme vide refusé', (await call('POST', `/programs/${id}/send`, coachA.token)).status === 400);

// Modification d'un programme envoyé : versions et demandes du client
const added = await call('POST', `/programs/day/${day}/exercises`, coachA.token, { exerciseId: await firstExercise(), sets: 4, reps: 12 });
check('Exercice ajouté', added.status === 201);
check('Autre coach : ne change pas les séries', (await call('PATCH', `/programs/day/exercise/${added.body?.id}`, coachB.token, { sets: 1, reps: 1 })).status === 404);
check('Coach auteur : change les séries', (await call('PATCH', `/programs/day/exercise/${added.body?.id}`, coachA.token, { sets: 5, reps: 8 })).status === 200);
check('Coach auteur : donne un titre au jour', (await call('PATCH', `/programs/day/${day}/title`, coachA.token, { title: 'Pull' })).body?.title === 'Pull');
check('Programme envoyé', (await call('POST', `/programs/${id}/send`, coachA.token)).status === 200);
check('Programme envoyé verrouillé', (await call('PATCH', `/programs/day/${day}/title`, coachA.token, { title: 'Push' })).status === 409);
const change = { reason: 'pain', dayNumber: 1, message: 'Douleur au genou pendant la séance' };
check('Autre client : ne demande pas de modification', (await call('POST', `/programs/${id}/change-requests`, clientB.token, change)).status === 404);
check('Client : demande une modification', (await call('POST', `/programs/${id}/change-requests`, clientA.token, change)).status === 201);
check('Autre coach : ne crée pas de version', (await call('POST', `/programs/${id}/revise`, coachB.token)).status === 404);
const v2 = await call('POST', `/programs/${id}/revise`, coachA.token);
const copied = v2.body?.days?.find((d) => d.dayNumber === 1);
check('Version 2 : copie complète et demande visible', v2.body?.version === 2 && copied?.title === 'Pull' && copied.exercises[0]?.sets === 5 && !!v2.body.pendingChange);
check('Client : version 2 invisible avant envoi', (await call('GET', `/programs/${v2.body?.id}`, clientA.token)).status === 404);
check('Version 2 envoyée', (await call('POST', `/programs/${v2.body?.id}/send`, coachA.token)).status === 200);
const mine = await call('GET', '/programs/client/mine', clientA.token);
check('Client : seule la version 2 est affichée', mine.body?.length === 1 && mine.body[0].version === 2 && mine.body[0].pendingChange === null);
check('Seconde demande enregistrée', (await call('POST', `/programs/${v2.body?.id}/change-requests`, clientA.token, change)).status === 201);

const erased = await call('DELETE', '/clients/profile/health', clientA.token);
check('Retrait du consentement : données effacées', erased.status === 200 && erased.body.diseases === null);
check('Retrait du consentement : texte des demandes effacé', !(await call('GET', '/programs/coach/mine', coachA.token)).raw.includes('Douleur au genou'));

const start = performance.now();
await call('POST', '/auth/login', null, { email: `${coachA.slug}@example.com`, password: PASSWORD });
const duration = Math.round(performance.now() - start);
check(`Connexion en moins de 500 ms (${duration} ms)`, duration < 500);

// Suppression d'un compte (si l'administrateur de test est fourni)
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const login = await call('POST', '/auth/login', null, { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  const admin = login.body?.access_token;
  const users = await call('GET', '/admin/users', admin);
  check('Admin : liste des comptes sans hash', users.status === 200 && !users.raw.includes('$2'));
  const target = users.body.find((u) => u.email === `${clientA.slug}@example.com`);
  check('Coach : suppression de compte refusée', (await call('DELETE', `/admin/users/${target.id}`, coachA.token)).status === 403);
  check('Admin : compte supprimé', (await call('DELETE', `/admin/users/${target.id}`, admin)).status === 200);
  check('Session du compte supprimé invalide', (await call('GET', '/auth/me', clientA.token)).status === 401);
}

const statuses = [];
for (let i = 0; i < 5; i++) statuses.push((await call('POST', '/auth/login', null, { email: 'x@example.com', password: 'faux' })).status);
check('Force brute bloquée au-delà de 5 essais (429)', statuses.at(-1) === 429);

console.log(failures ? `\n${failures} contrôle(s) en échec` : '\nTous les contrôles sont passés');
process.exit(failures ? 1 : 0);
