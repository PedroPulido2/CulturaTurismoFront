"use client"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Facebook, Instagram, Twitter, Youtube, Mail, Phone, MapPin, X, Send } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { useLang, translate } from "@/lib/i18n"

const CONTACT_EMAIL = "culturaypatrimonio@sogamoso-boyaca.gov.co"

const socialLinks = [
  { icon: Facebook, href: "https://www.facebook.com/share/18Ts9CL5L1/?mibextid=wwXIfr", label: "Facebook" },
  { icon: Instagram, href: "https://www.instagram.com/alcaldiadesogamoso?gwpx=MWwwZ3dqZ2F2eHpubw==", label: "Instagram" },
]

function ContactModal({ onClose, t }: { onClose: () => void; t: (k: string) => string }) {
  const [form, setForm] = useState({ nombre: "", correo: "", asunto: "", mensaje: "" })
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)

  const update = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSending(true)
    try {
      // Envío directo al correo de contacto (FormSubmit AJAX, sin backend).
      // NOTA: el primer envío exige activar la dirección desde el correo
      // de confirmación que FormSubmit manda a CONTACT_EMAIL.
      const response = await fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          nombre: form.nombre,
          email: form.correo,
          asunto: form.asunto || t("footer.defaultSubject"),
          mensaje: form.mensaje,
        }),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      setSent(true)
    } catch {
      // Respaldo: abrir el cliente de correo como antes.
      const subject = encodeURIComponent(form.asunto || t("footer.defaultSubject"))
      const body = encodeURIComponent(
        `Nombre: ${form.nombre}\nCorreo: ${form.correo}\n\n${form.mensaje}`
      )
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`
      setSent(true)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Form Header */}
        <div className="flex items-center justify-between bg-[#60150F] px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">{t("footer.contactTitle")}</h2>
            <p className="text-xs text-white/70">{CONTACT_EMAIL}</p>
          </div>
          <button
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Form */}
        {sent ? (
          <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-green-100">
              <Send className="size-6 text-green-600" />
            </div>
            <p className="text-base font-semibold text-gray-900">{t("footer.sentTitle")}</p>
            <p className="text-sm text-gray-500">
              {t("footer.sentDesc")}
            </p>
            <Button onClick={onClose} className="mt-2 bg-[#60150F] text-white hover:bg-[#7a1a12]">
              {t("footer.close")}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-nombre" className="text-xs">{t("footer.name")}</Label>
                <Input
                  id="c-nombre"
                  placeholder={t("footer.namePh")}
                  value={form.nombre}
                  onChange={(e) => update("nombre", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-correo" className="text-xs">{t("footer.email")}</Label>
                <Input
                  id="c-correo"
                  type="email"
                  placeholder="tu@correo.com"
                  value={form.correo}
                  onChange={(e) => update("correo", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-asunto" className="text-xs">{t("footer.subject")}</Label>
              <Input
                id="c-asunto"
                placeholder={t("footer.subjectPh")}
                value={form.asunto}
                onChange={(e) => update("asunto", e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-mensaje" className="text-xs">{t("footer.message")}</Label>
              <Textarea
                id="c-mensaje"
                placeholder={t("footer.messagePh")}
                rows={4}
                value={form.mensaje}
                onChange={(e) => update("mensaje", e.target.value)}
                required
                className="resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
                {t("footer.cancel")}
              </Button>
              <Button type="submit" disabled={sending} className="gap-2 bg-[#60150F] text-white hover:bg-[#7a1a12] disabled:opacity-60">
                <Send className="size-4" />
                {sending ? t("footer.sending") : t("footer.send")}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

export function Footer() {
  const [contactOpen, setContactOpen] = useState(false)
  const lang = useLang()
  const t = (key: string): string => translate(lang, key)

  const footerLinks = {
    explore: [
      { label: t("nav.attractions"), href: "/atractivos" },
      { label: t("nav.events"), href: "/eventos" },
      { label: t("nav.culture"), href: "/servicios_culturales" },
    ],
    services: [
      { label: t("footer.linkHotels"), href: "/prestadores_servicios?category=hoteles" },
      { label: t("footer.linkRestaurants"), href: "/prestadores_servicios?category=restaurantes" },
      { label: t("footer.linkGuides"), href: "/prestadores_servicios?category=guias" },
    ],
  }

  return (
    <>
      <footer id="contacto" className="bg-foreground text-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:py-16">
            {/* Brand Column */}
            <div className="lg:col-span-2">
              <Link href="/" className="flex items-center gap-3">
                <Image
                  src="/images/LogoEscudoSogamoso.png"
                  alt="Logo Sogamoso"
                  width={250}
                  height={250}
                  loading="lazy"
                  className="transition-transform duration-300 group-hover:rotate-8"
                />
              </Link>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-background/70">
                {t("footer.tagline")}
              </p>

              <div className="mt-6 space-y-2">
                <a href="tel:+5786780000" className="flex items-center gap-2 text-sm text-background/70 transition-colors hover:text-gold">
                  <Phone className="h-4 w-4" />
                  +57 (8) 678 0000
                </a>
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

            {/* Información */}
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-background">
                {t("footer.info")}
              </h3>
              <ul className="mt-4 space-y-3">
                <li>
                  <button
                    onClick={() => setContactOpen(true)}
                    className="text-sm text-background/70 transition-colors hover:text-gold"
                  >
                    {t("footer.contact")}
                  </button>
                </li>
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

      {contactOpen && <ContactModal onClose={() => setContactOpen(false)} t={t} />}
    </>
  )
}
