import { Info, TriangleAlert, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { INTENSITY_LABELS } from '../domain/labels';

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="sheet-grip" />
        <div className="row-between" style={{ marginBottom: 16 }}>
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Notice({ tone, children, icon }: { tone?: 'gold' | 'alert' | 'sage'; children: ReactNode; icon?: ReactNode }) {
  return (
    <div className={`notice ${tone ?? ''}`} role={tone === 'alert' ? 'alert' : undefined}>
      {icon ?? (tone === 'alert' ? <TriangleAlert size={16} /> : <Info size={16} />)}
      <div>{children}</div>
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span />
    </label>
  );
}

export function SettingRow({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="row-between" style={{ alignItems: 'flex-start' }}>
      <div>
        <div style={{ fontWeight: 600 }}>{title}</div>
        {desc && <div className="small muted">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

export function Scale<T extends number>({ value, onChange, labels, emoji, label }: { value?: T; onChange: (v: T | undefined) => void; labels: readonly string[]; emoji?: readonly string[]; label: string }) {
  return (
    <div className="scale" role="group" aria-label={label}>
      {labels.map((l, i) => {
        const v = (i + 1) as T;
        return (
          <button key={l} type="button" aria-pressed={value === v} onClick={() => onChange(value === v ? undefined : v)}>
            {emoji ? <span className="em" aria-hidden>{emoji[i]}</span> : <span className="num">{i + 1}</span>}
            <span>{l}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ChoiceChips<T extends string>({ options, value, onChange, label, tone }: { options: Record<T, string> | [T, string][]; value?: T; onChange: (v: T | undefined) => void; label: string; tone?: 'sage' }) {
  const entries = Array.isArray(options) ? options : (Object.entries(options) as [T, string][]);
  return (
    <div className="chips" role="group" aria-label={label}>
      {entries.map(([k, l]) => (
        <button key={k} type="button" className={`chip ${tone ?? ''}`} aria-pressed={value === k} onClick={() => onChange(value === k ? undefined : k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Tap cycles: absent → léger → modéré → intense → absent. */
export function IntensityChip({ label, value, onChange }: { label: string; value: number; onChange: (v: 0 | 1 | 2 | 3) => void }) {
  return (
    <button type="button" className="chip" aria-pressed={value > 0} onClick={() => onChange(((value + 1) % 4) as 0 | 1 | 2 | 3)} aria-label={`${label} : ${INTENSITY_LABELS[value]}`} title={INTENSITY_LABELS[value]}>
      {label}
      {value > 0 && (
        <span className="lvl" aria-hidden>
          {[1, 2, 3].map((i) => (
            <i key={i} className={i <= value ? 'on' : ''} />
          ))}
        </span>
      )}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="faint">{hint}</small>}
    </label>
  );
}

export function PageHead({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <header className="page-head rise">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <div className="row-between">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="center stack" style={{ padding: '24px 8px', alignItems: 'center' }}>
      {icon}
      <h3>{title}</h3>
      {children && <div className="muted small">{children}</div>}
    </div>
  );
}

/** Two-step in-page confirmation (no browser dialogs, which some hosts block). */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'btn ghost', icon }: { label: string; confirmLabel: string; onConfirm: () => void | Promise<void>; className?: string; icon?: ReactNode }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className={armed ? 'btn danger' : className} onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {icon} {armed ? confirmLabel : label}
    </button>
  );
}

type ClaudeHost = { use?: (name: string) => Promise<{ save: (o: { filename: string; data: string | Blob }) => Promise<unknown> } | null> };

/**
 * Offers a file to save. Inside a claude.ai artifact, the host's `downloads`
 * capability is used (direct downloads are blocked there); elsewhere, a
 * regular browser download.
 */
export async function download(filename: string, content: Blob | string, type = 'application/json'): Promise<void> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude;
  if (host?.use) {
    const d = await host.use('downloads').catch(() => null);
    if (d) {
      await d.save({ filename, data: content });
      return;
    }
  }
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
