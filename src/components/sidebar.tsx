import { useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Compass,
  Heart,
  Home,
  Bookmark,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Wordmark } from "@/components/lampion";
import { useScrolled } from "@/lib/use-scrolled";
import { useLibraryStore } from "@/lib/anime/library-store";
import { useTodayFollowed } from "@/lib/use-today";
import { cn } from "@/lib/utils";

const NAV: {
  to: "/" | "/search" | "/planning" | "/library" | "/settings";
  label: string;
  icon: LucideIcon;
}[] = [
  { to: "/", label: "Accueil", icon: Home },
  { to: "/search", label: "Explorer", icon: Compass },
  { to: "/planning", label: "Calendrier", icon: CalendarDays },
  { to: "/library", label: "Suivi", icon: Bookmark },
  { to: "/settings", label: "Réglages", icon: Settings },
];

/** « Accueil » ne doit s'allumer que sur « / » ; les autres onglets couvrent leurs sous-pages. */
const isActive = (pathname: string, to: string) =>
  to === "/" ? pathname === "/" : pathname.startsWith(to);

function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="mlsANIME, accueil"
      className={cn("wordmark flex min-h-11 items-center rounded-full", className)}
    >
      <Wordmark className="h-6 w-auto" />
    </Link>
  );
}

/** Champ de recherche de la barre du haut : valider ouvre Explorer avec la requête. */
function HeaderSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘ K");
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void navigate({ to: "/search", search: { q: value.trim() } });
  };
  return (
    <form onSubmit={submit} role="search" className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Rechercher…"
        aria-label="Rechercher un anime"
        className="h-11 w-full rounded-full bg-fill pr-16 pl-11 text-[15px] text-fg shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] transition-[background-color,box-shadow] duration-[var(--motion-quick)] outline-none placeholder:text-muted hover:bg-fill-hover focus-visible:ring-2 focus-visible:ring-accent/70"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rounded-xs bg-fill px-1.5 py-0.5 font-mono text-[12px] text-muted">
        {shortcut}
      </kbd>
    </form>
  );
}

/** Bureau : wordmark et recherche en haut, navigation dans un dock centré en bas. Plus de colonne latérale. */
export function DesktopChrome() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);
  const todayCount = useTodayFollowed().length;
  const scrolled = useScrolled(40);
  const overMedia = !scrolled && (pathname === "/" || pathname.startsWith("/anime/"));

  return (
    <>
      <header
        data-chrome
        className={cn(
          "fixed inset-x-0 top-0 z-40 hidden h-20 items-center justify-between gap-6 px-[var(--gutter)] transition-colors duration-[var(--motion-fast)] md:flex",
          scrolled ? "bg-bg shadow-[var(--shadow-border)]" : "",
          overMedia && "text-white [&_.wordmark]:text-white",
        )}
      >
        <Logo />
        <div className="flex items-center gap-3">
          <div className="w-[min(340px,32vw)]">
            <HeaderSearch />
          </div>
          <Link
            to="/library"
            aria-label={`Favoris, ${favoriteCount} animes`}
            className="flex h-11 items-center gap-2 rounded-full bg-fill px-4 text-[15px] font-medium transition-colors hover:bg-fill-hover"
          >
            <Heart className="size-[18px] fill-accent text-accent" />
            <span className="tabular-nums">{favoriteCount}</span>
          </Link>
        </div>
      </header>

      <nav
        data-chrome
        aria-label="Navigation principale"
        className="fixed bottom-6 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-1 rounded-full bg-elevated p-1.5 shadow-[var(--shadow-border),0_12px_32px_rgba(0,0,0,0.45)] md:flex"
      >
        {NAV.map(({ to, label, icon: Icon }) => {
          const active = isActive(pathname, to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors duration-[var(--motion-quick)]",
                active ? "bg-accent text-accent-fg" : "text-fg/80 hover:bg-fill-soft hover:text-fg",
              )}
            >
              <Icon className="size-5" strokeWidth={1.9} />
              <span className="max-lg:sr-only">{label}</span>
              {to === "/planning" && todayCount > 0 ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[12px] font-semibold tabular-nums",
                    active ? "bg-accent-fg text-accent" : "bg-accent text-accent-fg",
                  )}
                >
                  {todayCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

/** En-tête compact pour petits écrans : le wordmark, la recherche et les favoris. */
export function MobileHeader() {
  const favoriteCount = useLibraryStore((s) => Object.keys(s.favorites).length);
  const scrolled = useScrolled(24);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Sur une grande image (accueil, fiche), l'en-tête reste blanc tant qu'on n'a pas défilé.
  const overMedia = !scrolled && (pathname === "/" || pathname.startsWith("/anime/"));
  const button = cn(
    overMedia ? "scrim" : "surface-soft text-fg",
    "sticky top-0 flex size-11 items-center justify-center rounded-full transition-[transform] duration-[var(--motion-quick)] active:scale-[0.92]",
  );
  return (
    <header
      data-chrome
      className={cn(
        "sticky top-0 z-30 flex h-[calc(var(--nav-h)+env(safe-area-inset-top))] shrink-0 items-center justify-between px-[var(--gutter)] pt-[env(safe-area-inset-top)] transition-[background-color] duration-[var(--motion-fast)] md:hidden",
        scrolled && "bg-bg/90",
        overMedia && "text-white [&_.wordmark]:text-white",
      )}
    >
      <Logo />
      <div className="flex items-center gap-2">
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

/** Barre d'onglets mobile : cinq entrées, l'onglet actif en accent. */
export function MobileNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const todayCount = useTodayFollowed().length;
  const active = NAV.findIndex(({ to }) => isActive(pathname, to));

  return (
    <nav
      data-chrome
      aria-label="Navigation principale"
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 grid h-16 grid-cols-[repeat(5,minmax(0,1fr))] rounded-full bg-elevated p-1 shadow-[var(--shadow-border)] md:hidden"
    >
      {NAV.map(({ to, label, icon: Icon }, i) => (
        <Link
          key={to}
          to={to}
          aria-current={i === active ? "page" : undefined}
          className={cn(
            "flex flex-col items-center justify-center gap-1 rounded-full text-[12px] font-medium transition-colors duration-[var(--motion-quick)]",
            i === active ? "bg-fill text-accent" : "text-muted",
          )}
        >
          <span className="relative">
            <Icon className="size-6" strokeWidth={1.8} />
            {to === "/planning" && todayCount > 0 ? (
              <span
                className="absolute -top-0.5 -right-1 size-2 rounded-full bg-accent"
                aria-label={`${todayCount} sorties aujourd’hui`}
              />
            ) : null}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
