"use client";

import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { confirmImports, rejectImports } from "@/actions/import";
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
import { useMsg } from "@/i18n/hooks";
import type { ActionResult } from "@/lib/import/types";

interface Props {
  confirmIds: string[];
  /** Also includes imports that cannot be approved (corrupted data). */
  rejectIds: string[];
  confirmLabel: string;
  confirmDisabled?: boolean;
  /** Shown next to the buttons, for example which files to look at first. */
  note?: React.ReactNode;
}

/** Action bar at the bottom of the import preview. On success the server action redirects by itself. */
export function ImportActions({
  confirmIds,
  rejectIds,
  confirmLabel,
  confirmDisabled = false,
  note,
}: Props) {
  const t = useTranslations("import.actions");
  const translate = useMsg();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const result = await action();
      if (result?.error) toast.error(translate(result.error));
    });
  }

  return (
    <div className="sticky bottom-0 z-30 -mx-4 border-t bg-background/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-end gap-2">
        {note}
        <AlertDialog>
          <AlertDialogTrigger
            render={<Button variant="outline" disabled={pending} className="max-sm:flex-1" />}
          >
            {t("reject")}
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("rejectTitle", { count: rejectIds.length })}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("rejectDescription", { count: rejectIds.length })}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={pending}
                onClick={() => run(() => rejectImports(rejectIds))}
              >
                {t("rejectConfirm", { count: rejectIds.length })}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button
          className="max-sm:h-auto max-sm:min-h-8 max-sm:flex-[2] max-sm:py-1.5 max-sm:whitespace-normal"
          disabled={pending || confirmDisabled}
          onClick={() => run(() => confirmImports(confirmIds))}
        >
          {pending ? <Loader2Icon className="animate-spin" aria-hidden /> : null}
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
