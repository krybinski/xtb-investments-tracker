import { cn } from "@/lib/utils";

export function PageTitle({ className, children }: React.ComponentProps<"h1">) {
  return <h1 className={cn("text-2xl font-semibold tracking-tight", className)}>{children}</h1>;
}

/** Heading of a section of a page; `id` labels the section. */
export function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-semibold tracking-tight">
      {children}
    </h2>
  );
}
