"use client"

import Link from "next/link"
import Image from "next/image"
import { Facebook, Instagram, Mail, MapPin } from "lucide-react"
import { useLang, translate } from "@/lib/i18n"

const socialLinks = [
  { icon: Facebook, href: "https://www.facebook.com/share/18Ts9CL5L1/?mibextid=wwXIfr", label: "Facebook" },
  { icon: Instagram, href: "https://www.instagram.com/alcaldiadesogamoso?gwpx=MWwwZ3dqZ2F2eHpubw==", label: "Instagram" },
]


export function Footer() {
  const lang = useLang()
  const t = (key: string): string => translate(lang, key)

  const footerLinks = {
    explore: [
      { label: t("nav.attractions"), href: "/atractivos" },
      { label: t("nav.events"), href: "/eventos" },
      { label: t("nav.culture"), href: "/servicios_culturales" },
      { label: t("nav.documents"), href: "/documentos" },
    ],
    services: [
      { label: t("footer.linkHotels"), href: "/prestadores_servicios?category=hoteles" },
      { label: t("footer.linkRestaurants"), href: "/prestadores_servicios?category=restaurantes" },
      { label: t("footer.linkGuides"), href: "/prestadores_servicios?category=guias" },
    ],
  }

  return (
    <footer id="contacto" className="bg-foreground text-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:py-16">
            {/* Brand Column */}
            <div className="lg:col-span-2">
              <div className="flex items-center gap-2.5">
              <Link
                href="https://www.sogamoso-boyaca.gov.co"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0"
                aria-label="Alcaldía de Sogamoso (sitio externo)"
              >
                <Image
                  src="/images/LogoEscudoAlcaldiaSogamoso.png"
                  alt="Escudo Alcaldía de Sogamoso"
                  width={1258}
                  height={980}
                  loading="lazy"
                  className="h-12 w-auto sm:h-14"
                />
              </Link>
              <span aria-hidden="true" className="h-12 w-px shrink-0 bg-white/60 sm:h-14" />
              <Link href="/" className="shrink-0" aria-label="Ir al inicio">
                <Image
                  src="/images/LogoSogamoso.png"
                  alt="Logo Sogamoso"
                  width={1928}
                  height={980}
                  loading="lazy"
                  className="h-12 w-auto sm:h-14"
                />
              </Link>
            </div>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-background/70">
                {t("footer.tagline")}
              </p>

              <div className="mt-6 space-y-2">
                <a href="mailto:culturaypatrimonio@sogamoso-boyaca.gov.co" className="flex items-center gap-2 text-sm text-background/70 transition-colors hover:text-gold">
                  <Mail className="h-4 w-4" />
                  culturaypatrimonio@sogamoso-boyaca.gov.co
                </a>
                <div className="flex items-start gap-2 text-sm text-background/70">
                  <MapPin className="h-4 w-4 shrink-0" />
                  Cra 11 No. 11-11, Sogamoso, Boyacá
                </div>
              </div>

              <div className="mt-6 flex items-center gap-4">
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-background/10 text-background transition-colors hover:bg-gold hover:text-foreground"
                    aria-label={social.label}
                  >
                    <social.icon className="h-5 w-5" />
                  </a>
                ))}
              </div>
            </div>

            {/* Explorar */}
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-background">
                {t("footer.explore")}
              </h3>
              <ul className="mt-4 space-y-3">
                {footerLinks.explore.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-background/70 transition-colors hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Servicios */}
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-background">
                {t("footer.services")}
              </h3>
              <ul className="mt-4 space-y-3">
                {footerLinks.services.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-background/70 transition-colors hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

          </div>

          {/* Bottom Bar */}
          <div className="border-t border-background/10 py-6">
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <p className="text-xs text-background/50">
                © {new Date().getFullYear()} Alcaldía de Sogamoso. {t("footer.rights")}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 text-xs text-background/50">
                <a
                  href="https://www.gov.co"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Ir al portal del Gobierno de Colombia (www.gov.co)"
                  title="Gobierno de Colombia - www.gov.co"
                  className="flex items-center gap-2 rounded-full border border-background/15 bg-background/10 py-1.5 pl-3 pr-4 transition-all hover:border-gold/50 hover:bg-background/15"
                >
                  <Image
                    src="/gov.co.png"
                    alt="Gov.co"
                    width={110}
                    height={30}
                    className="h-6 w-auto"
                  />
                  <span className="text-[11px] font-medium uppercase tracking-wider text-background/70">
                    Gobierno de Colombia
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
    </footer>
  )
}
