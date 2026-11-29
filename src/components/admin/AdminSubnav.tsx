import { NavLink } from 'react-router-dom'
import { AdminIcon } from '@/components/admin/AdminIcon'
import { adminGroups, ledgerNav } from '@/data/admin-nav'
import { cn } from '@/lib/cn'

type Props = {
  collapsed: boolean
  onToggle: () => void
}

export function AdminSubnav({ collapsed, onToggle }: Props) {
  return (
    <>
      {/* Phones: one scrolling row of icon + label. */}
      <nav
        className="sticky top-14 z-30 overflow-x-auto border-b border-rule bg-ivory px-3 print:hidden md:hidden"
        aria-label="Admin"
      >
        <ul className="flex min-w-max gap-1 py-2">
          {ledgerNav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end ?? false}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-[13px] font-light transition-colors',
                    isActive ? 'bg-ink text-ivory' : 'text-ink-soft hover:bg-ivory-deep hover:text-ink',
                  )
                }
              >
                <AdminIcon name={item.icon} className="size-4 shrink-0" />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Tablet and up: grouped sidebar, collapsible to an icon rail. */}
      <nav
        className="sticky top-14 hidden h-[calc(100svh-3.5rem)] flex-col border-r border-rule print:hidden md:flex"
        aria-label="Admin"
      >
        <div
          className={cn(
            'flex-1 py-4',
            // Collapsed, the rail is short and must not clip the hover labels.
            collapsed ? 'overflow-visible px-2' : 'overflow-y-auto overflow-x-hidden px-3',
          )}
        >
          {adminGroups.map((group, index) => (
            <div key={group.label} className={cn(collapsed ? 'mb-1' : 'mb-4')}>
              {collapsed ? (
                index > 0 ? <hr className="mx-2 my-2 border-rule" /> : null
              ) : (
                <p className="mb-1 px-2.5 text-[10px] uppercase tracking-[0.24em] text-stone">
                  {group.label}
                </p>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end ?? false}
                      title={collapsed ? item.label : item.line}
                      aria-label={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group/link relative flex items-center rounded-sm text-[14px] font-light transition-colors',
                          collapsed ? 'size-10 justify-center' : 'gap-2.5 px-2.5 py-1.5',
                          isActive
                            ? 'bg-ink text-ivory'
                            : 'text-ink-soft hover:bg-ivory-deep hover:text-ink',
                        )
                      }
                    >
                      <AdminIcon name={item.icon} />
                      {collapsed ? (
                        // Instant label on hover/focus; `title` is the slow fallback.
                        <span className="pointer-events-none absolute left-full z-50 ml-2 hidden whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-[12px] text-ivory shadow-sm group-hover/link:block group-focus-visible/link:block">
                          {item.label}
                        </span>
                      ) : (
                        <span className="truncate">{item.label}</span>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand menu' : 'Collapse menu'}
          title={`${collapsed ? 'Expand' : 'Collapse'} menu  [`}
          className={cn(
            'flex items-center border-t border-rule py-3 text-[12px] text-stone transition-colors hover:text-ink',
            collapsed ? 'justify-center' : 'gap-2.5 px-5',
          )}
        >
          <AdminIcon name={collapsed ? 'expand' : 'collapse'} className="size-4 shrink-0" />
          {collapsed ? null : <span>Collapse</span>}
        </button>
      </nav>
    </>
  )
}
