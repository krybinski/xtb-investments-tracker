"use client";

import { Loader2Icon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { confirmImport, rejectImport } from "@/actions/import";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/import/types";

type Props = {
  importId: string;
  confirmLabel: string;
  confirmDisabled?: boolean;
};

/** Action bar at the bottom of the import preview. On success the server action redirects by itself. */
export function ImportActions({ importId, confirmLabel, confirmDisabled = false }: Props) {
  const [pending, startTransition] = useTransition();

  function run(action: (id: string) => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action(importId);
      if (result?.error) toast.error(result.error);
    });
  }

  return (
    <div className="sticky bottom-0 z-30 -mx-4 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center justify-end gap-2">
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="outline" disabled={pending} />}>
            Odrzuć
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Odrzucić ten import?</AlertDialogTitle>
              <AlertDialogDescription>
                Żadne dane nie zostaną dodane do bazy. Aby zaimportować ten plik, trzeba będzie
                wgrać go ponownie.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Anuluj</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={pending}
                onClick={() => run(rejectImport)}
              >
                Odrzuć import
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button disabled={pending || confirmDisabled} onClick={() => run(confirmImport)}>
          {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
