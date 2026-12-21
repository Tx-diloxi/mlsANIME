import { createRouter } from "@tanstack/react-router";
import { AppErrorComponent } from "@/lib/error-component";
import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/empty-state";
import { routeTree } from "./routeTree.gen";

/** Les cinq onglets sont au même niveau ; tout le reste (fiche, lecteur…) s'empile par-dessus. */
const TABS = ["/", "/search", "/planning", "/library", "/settings"];
const depth = (path: string) => (TABS.includes(path.replace(/\/$/, "") || "/") ? 0 : 1);

export function getRouter() {
  return createRouter({
    routeTree,
    defaultErrorComponent: AppErrorComponent,
    defaultNotFoundComponent: () => (
      <EmptyState label="Lampion, triste, a perdu la page" title="Page introuvable">
        <Link to="/" className="underline">
          Retour à l’accueil
        </Link>
      </EmptyState>
    ),
    // Comme iOS : on avance en poussant la page par la droite, on recule en la renvoyant vers la droite,
    // et on passe d'un onglet à l'autre en fondu.
    defaultViewTransition: {
      types: ({ fromLocation, toLocation, pathChanged }) => {
        if (!pathChanged) return false;
        const from = depth(fromLocation?.pathname ?? "/");
        const to = depth(toLocation.pathname);
        return [to > from ? "push" : to < from ? "pop" : "tab"];
      },
    },
  });
}
