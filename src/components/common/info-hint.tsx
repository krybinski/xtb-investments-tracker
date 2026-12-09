import { InfoIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Mała ikona „i” z tooltipem. Jest przyciskiem, więc działa też z klawiatury (Tab, a tooltip otwiera się na fokus). */
export function InfoHint({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" aria-label={label} />}
        className="rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <InfoIcon className="size-3.5" aria-hidden />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs flex-col items-start gap-1 text-left">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}
