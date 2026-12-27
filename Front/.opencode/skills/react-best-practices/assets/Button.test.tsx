import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('llama a onClick al hacer click', async () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Guardar</Button>);

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('no dispara onClick si está deshabilitado', async () => {
    const handleClick = vi.fn();
    render(
      <Button disabled onClick={handleClick}>
        Guardar
      </Button>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(handleClick).not.toHaveBeenCalled();
  });

  it('expone el estado de carga con aria-busy', () => {
    render(<Button isLoading>Guardando</Button>);

    expect(screen.getByRole('button', { name: 'Guardando' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('usa type="button" por defecto para no enviar formularios', () => {
    render(<Button>Acción</Button>);

    expect(screen.getByRole('button', { name: 'Acción' })).toHaveAttribute(
      'type',
      'button',
    );
  });

  it('permite sobrescribir type cuando se necesita submit', () => {
    render(<Button type="submit">Enviar</Button>);

    expect(screen.getByRole('button', { name: 'Enviar' })).toHaveAttribute(
      'type',
      'submit',
    );
  });
});
