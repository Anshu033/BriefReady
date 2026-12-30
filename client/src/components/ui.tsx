/* Small shadcn-style primitives: cva variants + tailwind-merge, with Radix for the dialog. */
import { motion } from 'framer-motion';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2, X, Inbox } from 'lucide-react';
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

export const cn = (...c: ClassValue[]) => twMerge(clsx(c));

const button = cva('inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all enabled:active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap', {
  variants: {
    variant: { primary: 'bg-violet text-bg shadow-md shadow-violet/20 hover:bg-violet/90 hover:shadow-lg', outline: 'border border-line bg-surface hover:bg-raised', ghost: 'hover:bg-raised text-muted hover:text-text', danger: 'border border-red/40 text-red hover:bg-red/10' },
    size: { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});
export function Button({ className, variant, size, asChild, busy, children, type = 'button', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button> & { asChild?: boolean; busy?: boolean }) {
  if (asChild) return <Slot className={cn(button({ variant, size }), className)} {...p}>{children}</Slot>;
  return <button type={type} className={cn(button({ variant, size }), className)} {...p} disabled={p.disabled || busy}>{busy && <Loader2 className="size-4 animate-spin" />}{children}</button>;
}
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => <div className={cn('rounded-2xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(60_45_20/0.06),0_8px_24px_-12px_rgb(60_45_20/0.18)]', className)} {...p} />;

const field = 'w-full min-w-0 rounded-lg border border-line bg-bg px-3 text-sm placeholder:text-muted/70';
export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cn(field, 'h-10', className)} {...p} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea className={cn(field, 'py-2 leading-relaxed', className)} {...p} />;
export const Select = ({ className, options, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { options: (string | [string, string])[] }) => (
  <select className={cn(field, 'h-10 w-auto capitalize', className)} {...p}>
    {options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
  </select>
);
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}{hint && <span className="block text-xs text-muted">{hint}</span>}</label>
);

const tones = { blue: 'bg-blue/12 text-blue', violet: 'bg-violet/12 text-violet', green: 'bg-green/12 text-green', amber: 'bg-amber/12 text-amber', red: 'bg-red/12 text-red', grey: 'bg-raised text-muted' };
const toneOf: Record<string, keyof typeof tones> = { confirmed: 'green', approved: 'green', unclear: 'amber', pending: 'amber', missing: 'red', critical: 'red', high: 'amber', medium: 'blue', important: 'amber', low: 'grey', optional: 'grey', suggested: 'violet', analyzed: 'blue', draft: 'grey', analyzing: 'violet' };
export const Badge = ({ children, tone }: { children: string; tone?: keyof typeof tones }) => <span className={cn('inline-block rounded-md border border-current/30 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide', tones[tone ?? toneOf[children.toLowerCase()] ?? 'grey'])}>{children}</span>;

export const Skeleton = ({ rows = 3 }: { rows?: number }) => <div className="space-y-3" role="status" aria-label="Loading">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-raised" />)}</div>;
export const Empty = ({ title, text, action }: { title: string; text: string; action?: ReactNode }) => (
  <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-8 text-center"><Inbox className="size-8 text-muted" /><h3 className="font-semibold">{title}</h3><p className="max-w-md text-sm text-muted">{text}</p>{action}</div>
);
export const ErrorState = ({ message, retry }: { message: string; retry: () => void }) => (
  <div role="alert" className="rounded-2xl border border-red/40 bg-red/5 p-6 text-center"><p className="mb-3 text-sm">{message}</p><Button variant="outline" onClick={retry}>Try again</Button></div>
);
export const PageHead = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">{title}</h1>{text && <p className="mt-1 text-sm text-muted">{text}</p>}</div><div className="flex flex-wrap gap-2">{children}</div></div>
);
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <DialogPrimitive.Content aria-describedby={undefined} className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(34rem,94vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-surface p-6">
          <div className="mb-4 flex items-center justify-between"><DialogPrimitive.Title className="font-display text-lg font-semibold">{title}</DialogPrimitive.Title><DialogPrimitive.Close aria-label="Close" className="text-muted hover:text-text"><X className="size-5" /></DialogPrimitive.Close></div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
export const Logo = ({ big }: { big?: boolean }) => (
  <span className={cn('flex items-center gap-2.5 font-serif font-semibold', big ? 'text-3xl sm:text-4xl' : 'text-xl')}>
    {/* A rough line (vague request) becomes straight lines and a tick (ready brief). */}
    <svg viewBox="0 0 40 40" className={cn('shrink-0 drop-shadow-md', big ? 'size-14 sm:size-16' : 'size-9')} aria-hidden="true">
      <defs><linearGradient id="br-mark" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#262a4a" /><stop offset="1" stopColor="#5a6cc4" /></linearGradient></defs>
      <rect width="40" height="40" rx="11" fill="url(#br-mark)" />
      <g fill="none" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <motion.path d="M9 12c3-4 5 4 8 0s5 4 8 0 4 2 6 0" stroke="#f6e3bc" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }} />
        <motion.path d="M9 21h22" stroke="#fffcf5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.4 }} />
        <motion.path d="M9 29h8" stroke="#fffcf5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.8, duration: 0.3 }} />
        <motion.path d="M22 29l3.5 3.5L32 26" stroke="#7fe0bd" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.1, duration: 0.4 }} />
      </g>
    </svg>
    <span>Brief<em className="font-medium text-violet">Ready</em></span>
  </span>
);

/* Cards fade in one after another, sit slightly tilted and straighten on hover. */
export const Reveal = ({ i = 0, className, children }: { i?: number; className?: string; children: ReactNode }) => (
  <motion.div className={className} initial={{ opacity: 0.25, x: 14 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, amount: 0.3 }} transition={{ delay: (i % 4) * 0.18, duration: 0.45 }}>
    <div className={cn('tilt h-full [&>*]:h-full', i % 2 && 'tilt-left')}>{children}</div>
  </motion.div>
);
