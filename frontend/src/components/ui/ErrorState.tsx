import { Button } from './Button';
import { EmptyState } from './EmptyState';

type ErrorStateProps = {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
};

export const ErrorState = ({ title, description, retryLabel, onRetry }: ErrorStateProps) => (
  <EmptyState
    tone="error"
    title={title}
    description={description}
    action={
      onRetry &&
      retryLabel && (
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      )
    }
  />
);
