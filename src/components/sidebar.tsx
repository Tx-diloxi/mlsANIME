import { useState, type FormEvent } from "react";
import {
  CalendarDays,
  Heart,
  Home,
  LayoutGrid,
  Library,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useLibraryStore } from "@/lib/anime/library-store";
import { cn } from "@/lib/utils";

const NAV: { to: "/" | "/search" | "/planning" | "/library" | "/settings"; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "À découvrir", icon: Home },
  { to: "/search", label: "Explorer", icon: LayoutGrid },
  { to: "/planning", label: "Planning", icon: CalendarDays },
  { to: "/library", label: "Bibliothèque", icon: Library },
  { to: "/settings", label: "Réglages", icon: Settings },
];

function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="mlsANIME, à découvrir"
      className={cn("flex min-h-11 items-center gap-2 rounded-lg", className)}
    >
      <span className="logo-mark" aria-hidden="true" />
      <span className="font-display text-[20px] font-semibold">mlsANIME</span>
    </Link>
  );
}

/** Champ de recherche de la barre latérale : valider ouvre Explorer avec la requête. */
function SidebarSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/search", search: { q: value.trim() } });
  };
  return (
    <form onSubmit={submit} role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Rechercher"
        aria-label="Rechercher un anime"
        className="h-11 w-full rounded-lg bg-fill pr-3 pl-10 text-[14px] text-fg transition-[background-color,box-shadow] duration-[var(--motion-quick)] outline-none placeholder:text-muted hover:bg-fill-hover focus-visible:ring-2 focus-visible:ring-accent/70"
      />
    </form>
  );
}

/** Barre latérale de l'app : navigation, recherche et favoris. Disparaît sous 768 px. */
export function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);

  return (
    <aside className="hidden w-[var(--sidebar-w)] shrink-0 flex-col border-r border-border bg-sidebar px-4 pt-5 pb-4 backdrop-blur-xl md:flex">
      <Logo className="mb-4 px-2" />
      <SidebarSearch />
      <nav className="mt-3 flex flex-col gap-1" aria-label="Navigation principale">
        {NAV.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-fg transition-colors duration-[var(--motion-quick)] hover:bg-fill-soft active:bg-fill",
              pathname === to && "bg-fill",
            )}
          >
            <Icon className={cn("size-5", pathname === to ? "text-accent" : "text-muted")} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
        <Link
          to="/library"
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-[14px] text-muted transition-colors hover:bg-fill-soft hover:text-fg"
        >
          <Heart className="size-5" />
          Favoris
          <span className="ml-auto tabular-nums">{favoriteCount}</span>
        </Link>
        <p className="px-3 text-[12px] leading-snug text-subtle">
          Ce projet n’héberge aucun contenu vidéo. Il relaie des liens publiés par des sites tiers.
        </p>
      </div>
    </aside>
  );
}

/** En-tête compact pour petits écrans : le logo, la recherche et les favoris. */
export function MobileHeader() {
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);
  const button =
    "relative flex size-11 items-center justify-center rounded-full text-fg/80 transition-[color,background-color,transform] duration-[var(--motion-quick)] hover:bg-fill active:scale-[0.92]";
  return (
    <header className="glass sticky top-0 z-30 flex h-[calc(var(--nav-h)+env(safe-area-inset-top))] shrink-0 pt-[env(safe-area-inset-top)] items-center justify-between border-b border-border px-[var(--gutter)] md:hidden">
      <Logo />
      <div className="flex items-center">
        <Link to="/search" search={{ q: "" }} aria-label="Rechercher" className={button}>
          <Search className="size-5" />
        </Link>
        <Link to="/library" aria-label={`Favoris, ${favoriteCount} animes`} className={button}>
          <Heart className="size-5" />
        </Link>
      </div>
    </header>
  );
}

/** Barre d'onglets mobile. */
export function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="glass grid shrink-0 grid-cols-5 border-t border-border px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
      {NAV.map(({ to, label, icon: Icon }) => {
        const active = pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-subtle transition-colors duration-[var(--motion-quick)]",
              active && "text-accent",
            )}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
