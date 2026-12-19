// For tenants: what a looked-after home means, as a ticked list (app/home/Tenants.tsx).
import type { Locale } from "../../locale";

const en = {
  title: "Tenants who get answers stay longer",
  lead: "Good repairs keep good tenants. Yours get:",
  ticks: [
    "A way to report any problem at any hour, by text, call or photo",
    "An answer right away, and a visit at a time that suits them",
    "The right vendor with the right parts, so the fix works the first time",
    "Upkeep before things break, like servicing the heating before winter",
    "A check-in after every repair to make sure it's fixed",
  ],
  source: "Renters who are happy with repairs are 81% more likely to say they'll renew (AppFolio renter survey, 2026).",
};

export const tenantsMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    title: "有求必应，租客住得更久",
    lead: "维修做得好，好租客才留得住。您的租客能得到：",
    ticks: [
      "随时报修，发短信、打电话、拍照片都行",
      "马上有人回复，上门时间按他们方便来定",
      "对口的维修师傅带齐零件，一次修好",
      "东西坏之前先保养，比如入冬前检修暖气",
      "每次维修后回访，确认真的修好了",
    ],
    source: "对维修满意的租客，表示会续租的可能性高出 81%（AppFolio 租客调查，2026 年）。",
  },
  es: {
    title: "Los inquilinos que reciben respuesta se quedan más tiempo",
    lead: "Las buenas reparaciones retienen a los buenos inquilinos. Los tuyos reciben:",
    ticks: [
      "Una forma de reportar cualquier problema a cualquier hora, por mensaje, llamada o foto",
      "Una respuesta inmediata y una visita en un horario que les quede bien",
      "El técnico indicado con las piezas correctas, para que el arreglo quede bien a la primera",
      "Mantenimiento antes de que algo se descomponga, como darle servicio a la calefacción antes del invierno",
      "Un seguimiento después de cada reparación para confirmar que quedó arreglado",
    ],
    source:
      "Los inquilinos contentos con las reparaciones tienen 81% más probabilidad de decir que van a renovar (encuesta de inquilinos de AppFolio, 2026).",
  },
};
