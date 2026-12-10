import { LineChartIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

/** Header placeholder with the same layout as <AppHeader>; the brand is language-neutral, so it stays. */
export function AppHeaderSkeleton() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur" aria-busy="true">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <span className="flex items-center gap-2 font-semibold">
          <LineChartIcon className="size-5" aria-hidden />
          <span className="max-sm:sr-only">XTB Tracker</span>
        </span>
        <div className="flex items-center gap-1">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-16" />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <Skeleton className="h-7 w-24 sm:w-28" />
          <Skeleton className="size-8" />
        </div>
      </div>
    </header>
  );
}
