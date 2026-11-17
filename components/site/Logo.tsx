import Link from "next/link";

import { ROUTES, SITE_NAME } from "@/lib/site";

export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className={`${className} shrink-0`}>
      <rect width="36" height="36" rx="6" className="fill-chip" />
      <rect x="8" y="10" width="20" height="3.4" rx="1.7" className="fill-chip-ink" />
      <rect x="8" y="16.3" width="13" height="3.4" rx="1.7" className="fill-mark" />
      <rect x="8" y="22.6" width="17" height="3.4" rx="1.7" className="fill-brand" />
    </svg>
  );
}

/** Logo + product name, linking to the landing page. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href={ROUTES.home} className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="text-[15px] font-bold tracking-tight text-ink">{SITE_NAME}</span>
    </Link>
  );
}
