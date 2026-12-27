import { Button } from "./button";
import { Modal } from "./modal";

export function ConfirmDialog({
  open,
  title,
  description,
  error,
  confirmLabel = "Confirmar",
  isLoading = false,
  theme = "paper",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  error?: string | null;
  confirmLabel?: string;
  isLoading?: boolean;
  theme?: "paper" | "darkroom";
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      theme={theme}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={onConfirm} isLoading={isLoading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-text">{description}</p>
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger"
        >
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
