import { Card, CardContent } from "@/components/ui/card";

interface FigureCardProps {
  title: string;
  /** Next to the title, e.g. an <InfoHint>. */
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/** A card with one headline figure. */
export function FigureCard({ title, hint, className, children }: FigureCardProps) {
  return (
    <Card size="sm" className={className}>
      <CardContent className="space-y-1">
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          {title}
          {hint}
        </div>
        <div className="text-xl font-semibold tracking-tight sm:text-2xl">{children}</div>
      </CardContent>
    </Card>
  );
}
