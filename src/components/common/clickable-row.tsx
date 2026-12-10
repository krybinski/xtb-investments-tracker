"use client";

import { useRouter } from "next/navigation";
import { TableRow } from "@/components/ui/table";

/**
 * A table row that opens `href` when clicked anywhere. It is a convenience for the mouse: the row must also
 * contain a link to the same address, which serves the keyboard.
 */
export function ClickableRow({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();

  const open = (event: React.MouseEvent) => {
    // The link handles its own clicks.
    if (event.target instanceof Element && event.target.closest("a")) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };

  return (
    <TableRow className="cursor-pointer" onClick={open}>
      {children}
    </TableRow>
  );
}
