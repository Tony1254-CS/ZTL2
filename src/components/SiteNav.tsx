'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

const PRIMARY_LINKS = [
  { href: '/app', label: 'Workbench' },
  { href: '/features', label: '18 Claims' },
  { href: '/judge', label: 'Judge & Eval' },
  { href: '/audit', label: 'Audit Chain' },
  { href: '/admin', label: 'Admin' },
];

const MORE_LINKS = [
  { href: '/data', label: 'Data & Egress', group: 'Governance' },
  { href: '/security', label: 'Security & RLS', group: 'Governance' },
  { href: '/architecture', label: 'Architecture', group: 'Governance' },
  { href: '/docs', label: 'Docs & Decisions', group: 'Governance' },
  { href: '/presentation', label: 'Product Slides', group: 'Decks & Spec' },
  { href: '/pitchdeck', label: 'Pitch & ROI', group: 'Decks & Spec' },
  { href: '/prompt', label: 'Master Prompt', group: 'Decks & Spec' },
];

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MORE_LINKS.some((m) => m.href === pathname);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 hover:text-teal-800"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-teal-800 bg-teal-700 text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-bold tracking-tight text-slate-900">COUNTERSIGN</span>
              <span className="text-[11px] font-medium text-slate-500">Meridian Delta Bank · Dhaka</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            {PRIMARY_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-200'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isMoreActive
                    ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>Governance &amp; Docs</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {moreOpen && (
                <div
                  onMouseLeave={() => setMoreOpen(false)}
                  className="absolute left-0 mt-1.5 w-52 rounded-md border border-slate-200 bg-white p-1.5 shadow-md"
                >
                  {MORE_LINKS.map((m) => (
                    <Link
                      key={m.href}
                      href={m.href}
                      onClick={() => setMoreOpen(false)}
                      className={`block rounded px-2.5 py-1.5 text-xs font-medium ${
                        pathname === m.href
                          ? 'bg-teal-50 font-semibold text-teal-900'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px] font-medium text-slate-600 xl:inline-block">
            SG · sin1 / ap-southeast-1
          </span>
          <Link
            href="/app?case=90s"
            className="hidden rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 sm:inline-flex"
          >
            Run 90s Case
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {[...PRIMARY_LINKS, ...MORE_LINKS].map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded px-2.5 py-2 text-xs font-medium ${
                    active ? 'bg-teal-50 text-teal-900' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <Link
            href="/app?case=90s"
            onClick={() => setOpen(false)}
            className="mt-3 block w-full rounded bg-teal-700 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-teal-800"
          >
            Run the 90-second case
          </Link>
        </nav>
      )}
    </header>
  );
}
