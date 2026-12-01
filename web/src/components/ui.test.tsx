import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Alert, Badge, Button, ListItemLink, MissionStatusBadge, RequestStatusBadge } from './ui';

describe('Button', () => {
  it('rend un bouton accessible avec son label', () => {
    render(<Button>Payer</Button>);
    expect(screen.getByRole('button', { name: 'Payer' })).toBeInTheDocument();
  });

  it('respecte disabled', () => {
    render(<Button disabled>Envoyer</Button>);
    expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled();
  });
});

describe('Badge', () => {
  it('affiche son contenu', () => {
    render(<Badge tone="teal">Publiée</Badge>);
    expect(screen.getByText('Publiée')).toBeInTheDocument();
  });
});

describe('Badges métier', () => {
  it('affiche le libellé du statut de mission', () => {
    render(<MissionStatusBadge status="on_the_way" />);
    expect(screen.getByText('En route')).toBeInTheDocument();
  });

  it('affiche le libellé du statut de demande', () => {
    render(<RequestStatusBadge status="published" />);
    expect(screen.getByText('Publiée')).toBeInTheDocument();
  });
});

describe('Alert', () => {
  it('utilise role=alert pour les erreurs', () => {
    render(<Alert>Échec de l\'opération</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Échec');
  });
});

describe('ListItemLink', () => {
  it('rend un lien de navigation', () => {
    render(
      <MemoryRouter>
        <ListItemLink to="/requests/1" title="Course marché" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /Course marché/ })).toHaveAttribute('href', '/requests/1');
  });
});
