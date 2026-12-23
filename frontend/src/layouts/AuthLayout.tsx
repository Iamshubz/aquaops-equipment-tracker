import type { ReactNode } from 'react';
import rovHero from '../assets/rov-hero.jpg';
import { BrandLogo } from '../components/BrandLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-surface lg:flex-row">
      {/* Form Column */}
      <main className="flex flex-1 flex-col justify-between px-6 py-8 sm:px-12 lg:w-[46%] lg:flex-none lg:px-14 lg:py-10 xl:w-[44%]">
        <div>
          <BrandLogo size="lg" />
        </div>

        <div className="mx-auto my-10 w-full max-w-[380px] lg:my-0">
          <h1 className="text-[26px] font-semibold tracking-tight text-ink">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>

          <div className="mt-7">{children}</div>

          {footer ? (
            <div className="mt-6 border-t border-line pt-5 text-sm text-ink-muted">
              {footer}
            </div>
          ) : null}
        </div>

        <div className="text-xs text-slate-400">AquaOps Fleet Operations</div>
      </main>

      {/* Underwater ROV Photography Column */}
      <aside className="relative min-h-[260px] flex-1 overflow-hidden bg-[#103846] lg:min-h-screen">
        <img
          src={rovHero}
          alt="Yellow inspection ROV operating underwater over the seabed"
          className="h-full w-full object-cover object-center"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09232d]/80 via-transparent to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
          <p className="max-w-md text-base font-medium leading-snug text-white">
            Keep every vehicle, sensor, and deck unit accounted for between
            dives.
          </p>
          <p className="mt-1.5 text-[13px] text-slate-200/85">
            Shared status tracking synced live across operations consoles.
          </p>
        </div>
      </aside>
    </div>
  );
}
