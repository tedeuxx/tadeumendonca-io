// Shared column primitives (/frontend/design-system) — X-style sticky column header + the explicit
// loading / error / empty states reused across the feed, articles, post, and article pages.
import { type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useT } from '../i18n';

export function ColumnHeader({
  title,
  description,
  actions,
  back,
  as: Title = 'h1',
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: boolean;
  /** `p` where the page below carries its own `h1`, so the document keeps exactly one. */
  as?: 'h1' | 'p';
}) {
  const navigate = useNavigate();
  const t = useT();
  return (
    <div className="z-10 flex items-center gap-3 border-b border-border bg-background px-4 py-3">
      {back && (
        <button
          onClick={() => navigate(-1)}
          aria-label={t('column.back')}
          className="-ml-1 p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft size={20} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <Title className="truncate font-display text-xl font-bold leading-tight">{title}</Title>
        {description && <div className="truncate text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions}
    </div>
  );
}

export function CenterLoader() {
  const t = useT();
  return (
    <div role="status" aria-label={t('column.loading')} className="flex justify-center py-16 text-muted-foreground">
      <Loader2 className="animate-spin" size={28} />
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="m-4 border border-border p-4 text-sm text-foreground">{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-16 text-center text-muted-foreground">{children}</div>;
}
