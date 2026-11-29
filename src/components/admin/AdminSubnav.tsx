import { NavLink } from 'react-router-dom'
import { adminGroups, ledgerNav } from '@/data/admin-nav'
import { cn } from '@/lib/cn'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'block rounded-sm px-3 py-1.5 text-[14px] font-light transition-colors',
    isActive ? 'bg-ink text-ivory' : 'text-ink-soft hover:bg-ivory-deep hover:text-ink',
  )

export function AdminSubnav() {
  return (
    <>
      {/* Phones: one scrolling row. */}
      <nav
        className="sticky top-14 z-30 overflow-x-auto border-b border-rule bg-ivory px-3 print:hidden md:hidden"
        aria-label="Admin"
      >
        <ul className="flex min-w-max gap-1 py-2">
          {ledgerNav.map((item) => (
            <li key={item.to}>
              <NavLink to={item.to} end={item.end ?? false} className={linkClass}>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Tablet and up: grouped sidebar. */}
      <nav
        className="sticky top-14 hidden h-[calc(100svh-3.5rem)] overflow-y-auto border-r border-rule px-3 py-6 print:hidden md:block"
        aria-label="Admin"
      >
        {adminGroups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-1.5 px-3 text-[10px] uppercase tracking-[0.24em] text-stone">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end ?? false}
                    className={linkClass}
                    title={item.line}
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </>
  )
}
