// The site's shared chrome in Mexican and U.S. Spanish, for Mexican-heritage landlords in the U.S. Addresses the
// reader as tú; terms from the Translation Glossary ("dueño", "inquilino", "contratista"). Typed as Messages (the
// same shape as en.ts), so a key missing here fails `npm run typecheck`. Names in ../keep-english.ts stay as they are.
//
// This file imports nothing at run time, so scripts/check-i18n.mjs can read it with plain Node.
import type { Messages } from "./en";

export const es: Messages = {
  common: {
    homeLink: "Ir al inicio",
  },

  header: {
    homeLabel: "Inicio de Prospect Horizon Properties",
    backToTopLabel: "Prospect Horizon Properties, volver arriba",
    sectionsLabel: "Secciones",
    sections: {
      problems: "Lo que resolvemos",
      how: "Cómo funciona",
      pricing: "Precios",
      about: "Nosotros",
    },
    signIn: "Iniciar sesión",
    ownerSignIn: "Acceso para dueños",
    tenantSignIn: "Acceso para inquilinos",
    forVendors: "Para contratistas",
    getStarted: "Empieza ya",
    menu: "Menú",
  },

  footer: {
    navLabel: "Pie de página",
    pitch:
      "Administración de propiedades sin cuota mensual. Disponible en la ciudad de Nueva York, el área triestatal, el área de Atlanta y el área de Toronto. Muy pronto en todo Estados Unidos y Canadá.",
    links: {
      problems: "Lo que resolvemos",
      how: "Cómo funciona",
      pricing: "Precios",
      about: "Nosotros",
      contact: "Contacto",
      vendors: "Para contratistas",
      home: "Inicio",
    },
    copyright: "© 2026 Prospect Horizon Properties.",
    analytics: "Usamos cookies de análisis para ver cómo se usa esta página y así poder mejorarla.",
  },

  language: {
    /** The group in the phone menu, the menu's own label, and the footer's row of choices. */
    label: "Idioma",
    /** The header trigger's spoken name, which must contain its visible label: "Idioma: ES (Español)". */
    current: (short: string, name: string) => `Idioma: ${short} (${name})`,
  },

  notFound: {
    title: "Página no encontrada · Prospect Horizon Properties",
    heading: "No encontramos esa página",
  },

  error: {
    heading: "Algo salió mal",
  },

  seo: {
    shareDescription: "Sin cuota mensual. Sin recargos. Solo cobramos cuando te ahorramos dinero.",
    shareImageAlt: "Una calle de pequeñas casas en renta de noche, con las palabras: Prospect Horizon Properties",
    /** The home page's title (the same as the page's own <title>). The vendor and portal pages are English only, so
     *  their link previews are in app/lib/seo.ts. */
    pages: {
      "/": { title: "Prospect Horizon Properties · Administración de propiedades sin cuota mensual" },
    },
  },
};
