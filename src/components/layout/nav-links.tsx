"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

interface NavLinksProps {
  label: string;
  links: { href: string; label: string }[];
}

export function NavLinks({ label, links }: NavLinksProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="order-last flex w-full items-center gap-0.5 overflow-x-auto sm:order-none sm:w-auto sm:gap-1"
    >
      {links.map((link) => {
        const active =
          link.href === ROUTES.dashboard ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              buttonVariants({ variant: active ? "secondary" : "ghost" }),
              // Narrower on phones, so that all the items fit next to each other.
              "max-sm:px-2",
              !active && "text-muted-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
