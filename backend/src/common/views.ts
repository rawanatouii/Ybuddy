import { Client } from '../clients/client.entity';
import { Program } from '../programs/program.entity';
import { ProgramChangeRequest } from '../programs/change-request.entity';
import { Request, RequestStatus } from '../requests/request.entity';
import { User } from '../users/user.entity';

/**
 * Projections de sortie de l'API (OWASP A01).
 * Règle : une entité liée à une personne n'est jamais renvoyée brute. Chaque réponse est construite
 * champ par champ (liste blanche), donc un champ sensible ajouté demain à une entité
 * ne peut pas fuiter par oubli.
 */

/** Profil visible par un anonyme : ni e-mail, ni mot de passe, ni identifiant technique. */
export function toPublicCoach(user: User) {
  return { slug: user.slug, name: user.name, publicProfileName: user.publicProfileName };
}

/** Compte connecté, renvoyé uniquement à son propriétaire. */
export function toOwnAccount(user: User) {
  return { id: user.id, email: user.email, role: user.role, name: user.name, slug: user.slug };
}

/** Ligne de la liste d'administration. */
export function toAdminUser(user: User) {
  return { ...toOwnAccount(user), createdAt: user.createdAt };
}

/** Fiche complète, données de santé comprises : le client lui-même ou un coach qu'il a sollicité. */
export function toFullClient(client: Client) {
  return {
    id: client.id,
    name: client.name,
    age: client.age,
    height: client.height,
    weight: client.weight,
    goal: client.goal,
    work: client.work,
    diseases: client.diseases,
    injuries: client.injuries,
    activityLevel: client.activityLevel,
    diet: client.diet,
    workoutFrequency: client.workoutFrequency,
    healthConsentAt: client.healthConsentAt ?? null,
    contactEmail: client.user?.email ?? null,
  };
}

/** Fiche minimale (RGPD, minimisation) : l'administrateur n'a pas besoin des données de santé. */
export function toMinimalClient(client: Client) {
  return { id: client.id, name: client.name };
}

/** Demande vue par le coach. Une demande refusée ne donne plus accès aux données de santé. */
export function toCoachRequest(request: Request) {
  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    client:
      request.status === RequestStatus.REJECTED
        ? toMinimalClient(request.client)
        : toFullClient(request.client),
  };
}

/** Demande vue par le client. */
export function toClientRequest(request: Request) {
  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    coach: toPublicCoach(request.coach),
  };
}

/** Demande vue par l'administrateur : suivi d'activité, sans donnée de santé. */
export function toAdminRequest(request: Request) {
  return {
    id: request.id,
    status: request.status,
    createdAt: request.createdAt,
    client: toMinimalClient(request.client),
    coach: toPublicCoach(request.coach),
  };
}

/** Demande de modification : visible du client qui l'a écrite et de son coach, jamais de l'administrateur. */
export function toChangeRequest(change: ProgramChangeRequest) {
  return {
    id: change.id,
    reason: change.reason,
    dayNumber: change.dayNumber ?? null,
    message: change.message,
    status: change.status,
    createdAt: change.createdAt,
  };
}

/** Programme : contenu sportif uniquement, sans donnée de santé ni donnée de compte. */
export function toProgram(program: Program & { pendingChange?: ProgramChangeRequest }) {
  return {
    id: program.id,
    startDate: program.startDate ?? null,
    duration: program.duration,
    sent: program.sent,
    version: program.version,
    previousId: program.previousId ?? null,
    archived: program.archived,
    createdAt: program.createdAt,
    client: program.client ? toMinimalClient(program.client) : undefined,
    coach: program.coach ? toPublicCoach(program.coach) : undefined,
    pendingChange: program.pendingChange ? toChangeRequest(program.pendingChange) : null,
    days: (program.days ?? []).map((day) => ({
      id: day.id,
      dayNumber: day.dayNumber,
      type: day.type,
      title: day.title ?? null,
      // Ordre d'ajout, stable après une modification des séries
      exercises: [...(day.exercises ?? [])].sort((a, b) => a.id - b.id).map((pe) => ({
        id: pe.id,
        sets: pe.sets,
        reps: pe.reps,
        exercise: pe.exercise,
      })),
    })),
  };
}
