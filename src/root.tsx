import type { LinksFunction, MetaFunction } from "react-router";
import { Links, Meta, Outlet, Scripts } from "react-router";
import GithubLogo from "@/components/shared/GithubLogo/GithubLogo";
import GlitchroomLogo from "@/components/shared/GlitchroomLogo/GlitchroomLogo";
import OrlowLogo from "@/components/shared/OrlowLogo/OrlowLogo";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_OG_IMAGE_TYPE,
  SITE_THEME_COLOR,
  SITE_TITLE,
  SITE_URL,
} from "@/constants/site";

import "@gi/athena/athena.css";
import "./index.css";

export const meta: MetaFunction = () => [
  { title: SITE_TITLE },
  { name: "description", content: SITE_DESCRIPTION },
  { name: "theme-color", content: SITE_THEME_COLOR },
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: SITE_NAME },
  { property: "og:title", content: SITE_TITLE },
  { property: "og:description", content: SITE_DESCRIPTION },
  { property: "og:url", content: SITE_URL },
  { property: "og:image", content: SITE_OG_IMAGE },
  { property: "og:image:type", content: SITE_OG_IMAGE_TYPE },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  {
    property: "og:image:alt",
    content: "The glitchroom wordmark over a corrupted photograph",
  },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: SITE_TITLE },
  { name: "twitter:description", content: SITE_DESCRIPTION },
  { name: "twitter:image", content: SITE_OG_IMAGE },
];

export const links: LinksFunction = () => [
  { rel: "canonical", href: SITE_URL },
  { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
  { rel: "manifest", href: "/manifest.webmanifest" },
];

export default function App() {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <Meta />
        <Links />
      </head>
      <body className="min-h-screen bg-neutral-950 text-neutral-100 lg:flex lg:h-dvh lg:flex-col lg:overflow-hidden">
        <header className="flex shrink-0 flex-wrap items-center justify-center gap-3 border-b border-neutral-800 px-6 py-3">
          <a
            aria-label="Visit orlow.me"
            className="text-white transition-opacity hover:opacity-75 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
            href="https://orlow.me"
            rel="noreferrer"
            target="_blank"
          >
            <OrlowLogo />
          </a>
          <span aria-hidden="true" className="text-neutral-700">
            |
          </span>
          <h1>
            <GlitchroomLogo />
          </h1>
          <span aria-hidden="true" className="text-neutral-700">
            |
          </span>
          <a
            aria-label="View glitchroom on GitHub"
            title="View glitchroom on GitHub"
            className="text-neutral-400 transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-500"
            href="https://github.com/AdrianOrlow/glitchroom"
            rel="noreferrer"
            target="_blank"
          >
            <GithubLogo />
          </a>
        </header>

        <main className="min-h-0 flex-1">
          <Outlet />
        </main>
        <Scripts />
      </body>
    </html>
  );
}
