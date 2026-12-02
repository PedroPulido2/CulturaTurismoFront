"use client"

import { useSyncExternalStore } from "react"

export type SiteLang = "es" | "en"

const STORAGE_KEY = "sogamoso_lang"

type Dict = { [k: string]: string | Dict }

const es: Dict = {
  a11y: {
    title: "Accesibilidad",
    subtitle: "Ajusta la página a tus necesidades",
    bigger: "Texto más grande",
    smaller: "Texto más pequeño",
    resetSize: "Restablecer tamaño de letra",
    contrast: "Cambio de contraste",
    language: "Idioma",
    toEnglish: "Traducir página al inglés",
    toSpanish: "Volver al español",
    open: "Abrir opciones de accesibilidad",
    close: "Cerrar opciones de accesibilidad",
  },
  nav: {
    home: "Inicio",
    attractions: "Atractivos",
    events: "Eventos",
    providers: "Prestadores",
    culture: "Servicios Culturales",
    documents: "Documentos del sector",
    openMenu: "Abrir menú",
    menuTitle: "Menú de navegación",
    menuDesc: "Navegación principal del sitio de turismo de Sogamoso",
    explore: "Explorar",
    youAreHere: "Estás aquí",
    cityOfSun: "Ciudad del Sol",
    goHome: "Ir al inicio",
    footerNote: "Alcaldía de Sogamoso · Turismo",
  },
  footer: {
    tagline: "Descubre la magia de la Ciudad del Sol. Patrimonio cultural, naturaleza exuberante y la calidez de la gente boyacense te esperan.",
    explore: "Explorar",
    services: "Servicios",
    info: "Información",
    linkHotels: "Hospedaje",
    linkRestaurants: "Restaurantes",
    linkGuides: "Guía Turismo",
    contact: "Contacto",
    rights: "Todos los derechos reservados.",
    privacy: "Política de privacidad",
    terms: "Términos de uso",
    contactTitle: "Contáctanos",
    name: "Nombre",
    namePh: "Tu nombre",
    email: "Tu correo",
    subject: "Asunto",
    subjectPh: "¿En qué podemos ayudarle?",
    message: "Mensaje",
    messagePh: "Escribe tu mensaje aquí...",
    cancel: "Cancelar",
    send: "Enviar mensaje",
    sending: "Enviando...",
    sentTitle: "¡Mensaje enviado!",
    sentDesc: "Recibimos tu mensaje. Te responderemos al correo indicado.",
    sendError: "No se pudo enviar el mensaje. Inténtalo de nuevo o escríbenos directamente a",
    retry: "Reintentar",
    close: "Cerrar",
    defaultSubject: "Contacto desde el sitio web",
  },
  home: {
    badge: "Boyacá, Colombia",
    eyebrow: "Bienvenidos a",
    titleA: "Sogamoso",
    titleB: "Ciudad del Sol",
    heroDesc: "Descubre el legado ancestral de la cultura Muisca, paisajes de ensueño y la calidez de nuestra gente en el corazón de los Andes colombianos.",
    exploreBtn: "Explorar destinos",
    eventsBtn: "Ver eventos",
    scrollHint: "Descubre lo que nos hace únicos",
    highlightsKicker: "La esencia de nuestro territorio",
    highlightsTitleA: "Sogamoso te espera",
    highlightsTitleB: "con los brazos abiertos.",
    highlightsDesc: "Una ciudad donde la historia milenaria se encuentra con la belleza natural y la tradición viva.",
    h1Title: "Herencia Muisca",
    h1Desc: "Sogamoso fue uno de los centros ceremoniales más importantes de la cultura Muisca, hogar del legendario Templo del Sol.",
    h2Title: "Naturaleza imponente",
    h2Desc: "Páramos, lagunas y montañas andinas crean escenarios ideales para conectar con la naturaleza.",
    h3Title: "Hospitalidad boyacense",
    h3Desc: "Descubre la calidez de nuestra gente, sus costumbres y las tradiciones que siguen vivas.",
    h4Title: "Cultura todo el año",
    h4Desc: "Ferias, encuentros, expresiones artísticas y celebraciones que reúnen a toda la comunidad.",
    collageKicker: "Postales de nuestra tierra",
    collageTitleA: "Descubre la belleza",
    collageTitleB: "de Sogamoso.",
    collageDesc: "Una ciudad de paisajes amplios, historias profundas y lugares que se quedan contigo.",
    collageLink: "Ver atractivos",
    collageCardDesc: "Conoce lugares que cuentan nuestra historia",
    c1Tag: "Naturaleza",
    c1Title: "Paisajes que inspiran",
    c2Tag: "Explora",
    c2Title: "Rincones por descubrir",
    c3Tag: "Patrimonio",
    c3Title: "Memoria que permanece",
    c4Tag: "Aventura",
    c4Title: "Montañas de Boyacá",
    eventsKicker: "Agenda viva",
    eventsTitleA: "Lo que pasa",
    eventsTitleB: "próximamente.",
    eventsDesc: "Planea tu visita alrededor de las experiencias que le dan vida a la ciudad.",
    allEvents: "Toda la agenda",
    loadingEvents: "Cargando próximos eventos…",
    defaultEventType: "Evento cultural",
    emptyEventsTitle: "Próximamente habrá nuevos eventos",
    emptyEventsDesc: "Consulta la agenda para conocer las actividades disponibles.",
    exploreAgenda: "Explorar agenda",
    eventFallbackDesc: "Descubre esta experiencia y conoce más detalles en la agenda de eventos.",
    dirKicker: "Experiencias y Anfitriones",
    dirTitleA: "Descubre el hogar",
    dirTitleB: "lejos de casa.",
    dirDesc: "Sumérgete en la auténtica hospitalidad de nuestra tierra, saborea cada rincón y encuentra alojamientos diseñados para hacer de tu estadía una memoria inolvidable en el corazón de Boyacá.",
    dirCta: "Explorar todo el directorio",
    dirCard1Tag: "Hospedaje",
    dirCard1TitleA: "Refugios de",
    dirCard1TitleB: "calidez andina.",
    dirCard1Desc: "Alojamientos llenos de encanto local, perfectos para descansar después de explorar las montañas.",
    dirCard1Link: "Ver alojamientos disponibles",
    dirCard2Tag: "Sabores de la Tierra",
    dirCard2TitleA: "Gastronomía con",
    dirCard2TitleB: "identidad viva.",
    dirCard2Desc: "Degusta los platos típicos y la cocina de autor que despiertan los sentidos en cada bocado.",
    dirCard2Link: "Descubrir experiencias culinarias",
    cultureKicker: "Aprender también es viajar",
    cultureTitleA: "Manos que crean,",
    cultureTitleB: "historias que viven.",
    cultureDesc: "Experiencias para acercarte a los conocimientos, expresiones y prácticas que mantienen viva la identidad local.",
    allCulture: "Ver todos los servicios",
    loadingCulture: "Explorando experiencias culturales…",
    cultureExpBadge: "Experiencia",
    cultureFallbackCat: "Cultura y tradición",
    cultureFallbackDesc: "Conoce esta experiencia cultural y descubre cómo participar.",
    cultureCta: "Conocer experiencia",
    emptyCultureTitle: "Estamos preparando nuevas experiencias",
    emptyCultureDesc: "Visita la sección de servicios culturales para consultar la oferta disponible.",
    exploreCulture: "Explorar cultura",
    storiesKicker: "Vive Sogamoso",
    storiesTitleA: "Cada rincón",
    storiesTitleB: "tiene una historia.",
    storiesLink: "Conoce más",
    s1Eyebrow: "Atractivos de Sogamoso",
    s1Title: "Un territorio para descubrir sin prisa",
    s1Text: "Camina entre la memoria Muisca del Museo Arqueológico, contempla los paisajes de la región y déjate llevar por los senderos que abrazan las montañas boyacenses.",
    s2Eyebrow: "Prestadores de servicios",
    s2Title: "Todo lo que necesitas para quedarte",
    s2Text: "Encuentra hospedajes con encanto, restaurantes de sabores boyacenses y experiencias locales para planear una visita memorable.",
    portalKicker: "Todo en un solo lugar",
    portalTitleA: "Elige tu próxima",
    portalTitleB: "experiencia.",
    portalDesc: "Encuentra inspiración, organiza tu visita y descubre todo lo que Sogamoso tiene para ofrecer.",
    portalCard1Title: "Atractivos",
    portalCard1Text: "Paisajes, patrimonio y rincones para descubrir.",
    portalCard2Title: "Eventos",
    portalCard2Text: "La agenda viva de nuestra ciudad y sus tradiciones.",
    portalCard3Title: "Prestadores",
    portalCard3Text: "Hospedajes, sabores y experiencias locales.",
    portalCard4Title: "Cultura",
    portalCard4Text: "Cursos y saberes para aprender haciendo.",
    portalExplore: "Explorar",
    footerKicker: "Boyacá, Colombia",
    footerTitleA: "Sogamoso,",
    footerTitleB: "Ciudad del Sol.",
    footerCta: "Empieza a descubrir",
    dateTBD: "Fecha por confirmar",
    dateTBDShort: "FECHA",
  },
}

const en: Dict = {
  a11y: {
    title: "Accessibility",
    subtitle: "Adjust the page to your needs",
    bigger: "Larger text",
    smaller: "Smaller text",
    resetSize: "Reset text size",
    contrast: "High contrast",
    language: "Language",
    toEnglish: "Translate page to English",
    toSpanish: "Back to Spanish",
    open: "Open accessibility options",
    close: "Close accessibility options",
  },
  nav: {
    home: "Home",
    attractions: "Attractions",
    events: "Events",
    providers: "Providers",
    culture: "Cultural Services",
    documents: "Sector Documents",
    openMenu: "Open menu",
    menuTitle: "Navigation menu",
    menuDesc: "Main navigation of the Sogamoso tourism site",
    explore: "Explore",
    youAreHere: "You are here",
    cityOfSun: "City of the Sun",
    goHome: "Go to homepage",
    footerNote: "Sogamoso City Hall · Tourism",
  },
  footer: {
    tagline: "Discover the magic of the City of the Sun. Cultural heritage, lush nature and the warmth of the Boyacá people await you.",
    explore: "Explore",
    services: "Services",
    info: "Information",
    linkHotels: "Lodging",
    linkRestaurants: "Restaurants",
    linkGuides: "Tourism Guide",
    contact: "Contact",
    rights: "All rights reserved.",
    privacy: "Privacy policy",
    terms: "Terms of use",
    contactTitle: "Contact us",
    name: "Name",
    namePh: "Your name",
    email: "Your email",
    subject: "Subject",
    subjectPh: "How can we help you?",
    message: "Message",
    messagePh: "Write your message here...",
    cancel: "Cancel",
    send: "Send message",
    sending: "Sending...",
    sentTitle: "Message sent!",
    sentDesc: "We received your message. We'll reply to the email you provided.",
    sendError: "The message could not be sent. Try again or write to us directly at",
    retry: "Retry",
    close: "Close",
    defaultSubject: "Contact from the website",
  },
  home: {
    badge: "Boyacá, Colombia",
    eyebrow: "Welcome to",
    titleA: "Sogamoso",
    titleB: "City of the Sun",
    heroDesc: "Discover the ancestral legacy of the Muisca culture, dreamlike landscapes and the warmth of our people in the heart of the Colombian Andes.",
    exploreBtn: "Explore destinations",
    eventsBtn: "See events",
    scrollHint: "Discover what makes us unique",
    highlightsKicker: "The essence of our land",
    highlightsTitleA: "Sogamoso awaits you",
    highlightsTitleB: "with open arms.",
    highlightsDesc: "A city where ancient history meets natural beauty and living tradition.",
    h1Title: "Muisca Heritage",
    h1Desc: "Sogamoso was one of the most important ceremonial centers of the Muisca culture, home of the legendary Temple of the Sun.",
    h2Title: "Stunning nature",
    h2Desc: "Paramos, lagoons and Andean mountains create ideal settings to connect with nature.",
    h3Title: "Boyacá hospitality",
    h3Desc: "Discover the warmth of our people, their customs and traditions that remain alive.",
    h4Title: "Culture all year round",
    h4Desc: "Fairs, gatherings, artistic expressions and celebrations that bring the whole community together.",
    collageKicker: "Postcards from our land",
    collageTitleA: "Discover the beauty",
    collageTitleB: "of Sogamoso.",
    collageDesc: "A city of wide landscapes, deep stories and places that stay with you.",
    collageLink: "See attractions",
    collageCardDesc: "Discover places that tell our story",
    c1Tag: "Nature",
    c1Title: "Landscapes that inspire",
    c2Tag: "Explore",
    c2Title: "Corners to discover",
    c3Tag: "Heritage",
    c3Title: "Memory that remains",
    c4Tag: "Adventure",
    c4Title: "Mountains of Boyacá",
    eventsKicker: "Living agenda",
    eventsTitleA: "What's coming",
    eventsTitleB: "up next.",
    eventsDesc: "Plan your visit around the experiences that bring the city to life.",
    allEvents: "Full agenda",
    loadingEvents: "Loading upcoming events…",
    defaultEventType: "Cultural event",
    emptyEventsTitle: "New events coming soon",
    emptyEventsDesc: "Check the agenda for available activities.",
    exploreAgenda: "Explore agenda",
    eventFallbackDesc: "Discover this experience and learn more in the events agenda.",
    dirKicker: "Experiences and Hosts",
    dirTitleA: "Discover a home",
    dirTitleB: "away from home.",
    dirDesc: "Immerse yourself in the authentic hospitality of our land, savor every corner and find lodging designed to make your stay an unforgettable memory in the heart of Boyacá.",
    dirCta: "Explore the full directory",
    dirCard1Tag: "Lodging",
    dirCard1TitleA: "Shelters of",
    dirCard1TitleB: "Andean warmth.",
    dirCard1Desc: "Lodging full of local charm, perfect for resting after exploring the mountains.",
    dirCard1Link: "See available lodging",
    dirCard2Tag: "Flavors of the Land",
    dirCard2TitleA: "Cuisine with",
    dirCard2TitleB: "living identity.",
    dirCard2Desc: "Taste the traditional dishes and signature cuisine that awaken the senses in every bite.",
    dirCard2Link: "Discover culinary experiences",
    cultureKicker: "To travel is also to learn",
    cultureTitleA: "Hands that create,",
    cultureTitleB: "stories that live.",
    cultureDesc: "Experiences to bring you closer to the knowledge, expressions and practices that keep local identity alive.",
    allCulture: "See all services",
    loadingCulture: "Exploring cultural experiences…",
    cultureExpBadge: "Experience",
    cultureFallbackCat: "Culture and tradition",
    cultureFallbackDesc: "Discover this cultural experience and learn how to take part.",
    cultureCta: "Discover experience",
    emptyCultureTitle: "We are preparing new experiences",
    emptyCultureDesc: "Visit the cultural services section to see the available offer.",
    exploreCulture: "Explore culture",
    storiesKicker: "Live Sogamoso",
    storiesTitleA: "Every corner",
    storiesTitleB: "has a story.",
    storiesLink: "Learn more",
    s1Eyebrow: "Sogamoso attractions",
    s1Title: "A land to discover unhurriedly",
    s1Text: "Walk among the Muisca memory of the Archaeological Museum, gaze at the region's landscapes and let yourself be carried along trails embraced by Boyacá's mountains.",
    s2Eyebrow: "Service providers",
    s2Title: "Everything you need to stay",
    s2Text: "Find charming lodging, Boyacá-flavored restaurants and local experiences to plan a memorable visit.",
    portalKicker: "Everything in one place",
    portalTitleA: "Choose your next",
    portalTitleB: "experience.",
    portalDesc: "Find inspiration, organize your visit and discover everything Sogamoso has to offer.",
    portalCard1Title: "Attractions",
    portalCard1Text: "Landscapes, heritage and corners to discover.",
    portalCard2Title: "Events",
    portalCard2Text: "The living agenda of our city and its traditions.",
    portalCard3Title: "Providers",
    portalCard3Text: "Lodging, flavors and local experiences.",
    portalCard4Title: "Culture",
    portalCard4Text: "Courses and knowledge for hands-on learning.",
    portalExplore: "Explore",
    footerKicker: "Boyacá, Colombia",
    footerTitleA: "Sogamoso,",
    footerTitleB: "City of the Sun.",
    footerCta: "Start discovering",
    dateTBD: "Date to be confirmed",
    dateTBDShort: "DATE",
  },
}

const DICTS: Record<SiteLang, Dict> = { es, en }

function lookup(dict: Dict, path: string): string | undefined {
  const parts = path.split(".")
  let node: string | Dict | undefined = dict
  for (const part of parts) {
    if (typeof node !== "object" || node === null) return undefined
    node = (node as Dict)[part]
  }
  return typeof node === "string" ? node : undefined
}

/** Traduce una clave tipo "nav.home". Si falta, devuelve la clave. */
export function translate(lang: SiteLang, key: string): string {
  return lookup(DICTS[lang], key) ?? lookup(DICTS.es, key) ?? key
}

let currentLang: SiteLang = "es"
let initialized = false
const listeners = new Set<() => void>()

function readStored(): SiteLang | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY)
    return v === "en" || v === "es" ? v : null
  } catch {
    return null
  }
}

function ensureInit(): void {
  if (initialized || typeof window === "undefined") return
  initialized = true
  const stored = readStored()
  if (stored) currentLang = stored
  try {
    document.documentElement.lang = currentLang
  } catch {
    /* ignorar */
  }
}

function notify(): void {
  listeners.forEach((fn) => fn())
}

export function getLang(): SiteLang {
  ensureInit()
  return currentLang
}

export function setLang(next: SiteLang): void {
  currentLang = next
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* ignorar */
  }
  if (typeof document !== "undefined") {
    try {
      document.documentElement.lang = next
    } catch {
      /* ignorar */
    }
  }
  notify()
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function getSnapshot(): SiteLang {
  return getLang()
}

function getServerSnapshot(): SiteLang {
  return "es"
}

/** Idioma actual del sitio; re-renderiza al cambiar. */
export function useLang(): SiteLang {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/** Atajo: traduce con el idioma actual y re-renderiza al cambiar. */
export function useT(): (key: string) => string {
  const lang = useLang()
  return (key: string) => translate(lang, key)
}

/** Locale para Intl según el idioma actual. */
export function dateLocale(): string {
  return getLang() === "en" ? "en-US" : "es-CO"
}
