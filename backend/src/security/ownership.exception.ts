import { NotFoundException } from '@nestjs/common';

/**
 * Accès à une ressource qui existe mais appartient à un tiers.
 * Le client reçoit la même réponse 404 que pour une ressource inexistante ;
 * seul le journal de sécurité connaît la différence.
 */
export class OwnershipException extends NotFoundException {
  constructor(
    message: string,
    readonly resourceType: 'client' | 'request' | 'program',
    readonly resourceId: number,
  ) {
    super(message);
  }
}
