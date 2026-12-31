import { type ComponentPropsWithRef, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

// Si el repo usa clsx/tailwind-merge, sustituye este helper por el local.
function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(' ');
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="btn-spinner"
      style={{
        width: 14,
        height: 14,
        borderRadius: '50%',
        border: '2px solid rgb(5 7 13 / 0.3)',
        borderTopColor: 'rgb(5 7 13)',
        animation: 'spin 600ms linear infinite',
      }}
    />
  );
}

/**
 * Botón base de la librería interna.
 *
 * React 19: `ref` llega como prop normal.
 * React 18: envuelve con `forwardRef` y pasa el ref al `<button>`.
 * Requiere los estilos `.btn`, `.btn-{variant}` y `.btn-{size}`.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn('btn', `btn-${variant}`, `btn-${size}`, className)}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <Spinner /> : leftIcon}
      {children}
      {rightIcon}
    </button>
  );
}
