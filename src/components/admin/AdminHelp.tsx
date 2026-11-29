import type { ReactNode } from 'react'

/** Page explanation, folded away so the work sits at the top. */
export function AdminHelp({ children }: { children: ReactNode }) {
  return (
    <details className="group mt-3 max-w-2xl print:hidden">
      <summary className="cursor-pointer list-none text-[12px] text-stone transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
        <span className="underline underline-offset-4">How this works</span>
        <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="mt-3 text-[14px] font-light leading-relaxed text-ink-soft">{children}</div>
    </details>
  )
}
