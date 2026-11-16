import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { ChatButton, SiteHeader, SiteFooter } from "@/components/site-shell";

function NotFoundComponent() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-background px-4 py-16">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page introuvable</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page n’existe pas ou a été déplacée.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Retour à l’accueil
          </Link>
        </div>
        <nav className="mt-6 flex flex-wrap justify-center gap-4 text-sm underline" aria-label="Pages utiles">
          <Link to="/soins">Les soins</Link>
          <Link to="/rendez-vous">Prendre rendez-vous</Link>
          <Link to="/tarifs">Tarifs</Link>
          <Link to="/contact">Contact</Link>
          <a href="tel:+32476794309">0476 79 43 09</a>
        </nav>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Cette page n’a pas pu être affichée
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Vous pouvez réessayer ou revenir à l’accueil.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Réessayer
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Retour à l’accueil
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ô Cœur du Pied — Pédicure médicale spécialisée" },
      {
        name: "description",
        content:
          "Ô Cœur du Pied, une attention personnalisée à la santé et au confort de vos pieds.",
      },
      { property: "og:title", content: "Ô Cœur du Pied" },
      { property: "og:description", content: "Pédicure médicale spécialisée et soins des pieds." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/team-icon-192.png" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;450;500;550;600;650;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){function r(){try{var k="ocdp-chunk-reload",t=Number(sessionStorage.getItem(k)||0);if(Date.now()-t<10000)return;sessionStorage.setItem(k,String(Date.now()));}catch(e){}location.reload();}window.addEventListener("vite:preloadError",function(e){e.preventDefault();r();});window.addEventListener("unhandledrejection",function(e){var m=String(e.reason&&e.reason.message||e.reason||"");if(/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(m))r();});})();`,
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const path = useRouterState({ select: s => s.location.pathname });
  const privateWorkspace = path === '/admin' || path === '/outils' || path.startsWith('/anamnese/');

  const router=useRouter();
  useEffect(()=>{
    if(!privateWorkspace)return;
    const state=window.history.state;
    if(!state?.ocdpTeamBoundary)window.history.pushState({...state,ocdpTeamBoundary:true},'',window.location.href);
    const back=()=>{
      if(window.location.pathname!==path)return;
      if(path.startsWith('/anamnese/')){void router.navigate({to:'/outils',replace:true});return;}
      window.dispatchEvent(new Event('ocdp-team-back'));
      window.history.pushState({...window.history.state,ocdpTeamBoundary:true},'',window.location.href);
    };
    window.addEventListener('popstate',back);return()=>window.removeEventListener('popstate',back);
  },[privateWorkspace,path,router]);
  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {!privateWorkspace && <SiteHeader />}
      <Outlet />
      {!privateWorkspace && <SiteFooter />}
      {!privateWorkspace && <ChatButton />}
    </QueryClientProvider>
  );
}
