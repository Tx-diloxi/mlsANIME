import type { ErrorComponentProps } from "@tanstack/react-router";
import { LampionDefs } from "@/components/lampion";
import { EmptyState } from "@/components/empty-state";

const FALLBACK_MESSAGE = "Une erreur est survenue. Recharge la page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <LampionDefs />
      <EmptyState
        label="Lampion, triste, quelque chose a cassé"
        title="Quelque chose s’est mal passé"
      >
        <span className="break-words">{errorMessage(error)}</span>
      </EmptyState>
    </main>
  );
}
