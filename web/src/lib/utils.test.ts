import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import {
  errorMessage,
  formatDateTime,
  formatXof,
  isTerminalPayment,
  MISSION_STATUS_LABELS,
  REQUEST_TYPE_LABELS,
} from './utils';

describe('formatXof', () => {
  it('formate un montant en FCFA avec séparateur de milliers', () => {
    expect(formatXof(15000)).toBe('15 000 FCFA');
    expect(formatXof(0)).toBe('0 FCFA');
  });
});

describe('formatDateTime', () => {
  it('retourne un tiret pour une date absente ou invalide', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('pas-une-date')).toBe('—');
  });

  it('formate une date ISO valide', () => {
    const out = formatDateTime('2025-01-15T10:30:00.000Z');
    expect(out).toContain('2025');
  });
});

describe('errorMessage', () => {
  it('extrait le premier message d’erreur de validation Laravel', () => {
    const err = new ApiError('Erreur de validation.', 422, {
      message: 'Erreur de validation.',
      errors: { email: ['E-mail déjà utilisé.'] },
    });
    expect(errorMessage(err)).toBe('E-mail déjà utilisé.');
  });

  it('retourne le message ApiError sans détails', () => {
    expect(errorMessage(new ApiError('Accès refusé.', 403))).toBe('Accès refusé.');
  });

  it('retourne le fallback pour une erreur inconnue', () => {
    expect(errorMessage(null, 'Réessayez.')).toBe('Réessayez.');
    expect(errorMessage(new Error('oops'))).toBe('oops');
  });
});

describe('libellés métier', () => {
  it('couvre tous les types de demande', () => {
    expect(REQUEST_TYPE_LABELS.course).toBeTruthy();
    expect(REQUEST_TYPE_LABELS.service).toBeTruthy();
    expect(REQUEST_TYPE_LABELS.maison).toBeTruthy();
    expect(REQUEST_TYPE_LABELS.construction).toBeTruthy();
  });

  it('couvre tous les statuts de mission', () => {
    for (const s of ['assigned', 'in_progress', 'proof_submitted', 'on_the_way', 'delivered', 'confirmed', 'cancelled'] as const) {
      expect(MISSION_STATUS_LABELS[s]).toBeTruthy();
    }
  });

  it('identifie les paiements terminaux', () => {
    expect(isTerminalPayment('CLOTURE')).toBe(true);
    expect(isTerminalPayment('REMBOURSE')).toBe(true);
    expect(isTerminalPayment('SEQUESTRE')).toBe(false);
  });
});
