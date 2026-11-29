/**
 * Admin navigation. Plain labels, grouped by job. Routes are unchanged from the
 * original "ledger" names (bookmarks and printed sheets keep working).
 */
export type AdminNavItem = {
  label: string
  to: string
  /** One line on what the page is for. */
  line: string
  end?: boolean
}

export type AdminNavGroup = {
  label: string
  items: ReadonlyArray<AdminNavItem>
}

export const adminGroups: ReadonlyArray<AdminNavGroup> = [
  {
    label: 'Overview',
    items: [{ label: 'Today', to: '/admin', line: 'What needs doing now.', end: true }],
  },
  {
    label: 'Orders',
    items: [
      {
        label: 'Orders',
        to: '/admin/work',
        line: 'Paid orders, from making to sent. Print packing cards and labels.',
      },
      { label: 'Invoices', to: '/admin/invoices', line: 'A tax invoice for each paid order.' },
    ],
  },
  {
    label: 'Stock',
    items: [
      { label: 'Stock', to: '/admin/cuts', line: 'Places left in the run, by colour and size.' },
      { label: 'Prices', to: '/admin/prices', line: 'Prices, VAT included. Print the catalogue.' },
    ],
  },
  {
    label: 'Customers',
    items: [
      {
        label: 'Messages',
        to: '/admin/diary',
        line: 'Contact form, fitting and return requests.',
      },
      { label: 'Customers', to: '/admin/members', line: 'Account holders and their orders.' },
      { label: 'Mailing list', to: '/admin/list', line: 'Subscribers. Write to the list.' },
    ],
  },
  {
    label: 'Money',
    items: [
      { label: 'Sales', to: '/admin/figures', line: 'Sales by month and week, and by product.' },
      { label: 'Accounts', to: '/admin/accounts', line: 'Journal for the accountant.' },
    ],
  },
  {
    label: 'Marketing',
    items: [
      { label: 'Instagram plan', to: '/admin/plates', line: 'Posts, one a week, in order.' },
      { label: 'Competitors', to: '/admin/field', line: 'Other brands and their prices.' },
    ],
  },
  {
    label: 'Site',
    items: [{ label: 'Roadmap', to: '/admin/line', line: 'What is built and what is next.' }],
  },
]

/** Flat list, in menu order. */
export const ledgerNav: ReadonlyArray<AdminNavItem> = adminGroups.flatMap((group) => group.items)
