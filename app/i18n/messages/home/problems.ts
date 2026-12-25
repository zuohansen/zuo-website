// What we fix: three problems, in landlords' own words from BiggerPockets with examples from Hansen's own rental, and what we do instead (app/home/Problems.tsx).
import type { Locale } from "../../locale";

const en = {
  head: { problem: "The problem", seen: "What landlords see", does: "What we do instead" },
  title: "Three things no landlord should put up with",
  intro:
    "Landlords say the same things about their property managers, again and again. Here's what they put up with, and what we do instead.",
  rows: [
    {
      problem: "Expensive vendors who don't know what they're doing",
      seen: "Nobody gets multiple estimates. A $375 gutter cleaning that a local cleaner does for $100.",
      lead: "Every quote itemized and checked. You decide.",
      does: "Above the amount you set, we get 3 to 5 itemized quotes and check each one against the benchmark price: the published price range for that job in your area. Hansen recommends one, and you approve by text or in your owner portal.",
    },
    {
      problem: "Calls, emails and texts nobody returns",
      seen: "Five days with no response. Nobody tells you about ongoing issues at the property.",
      lead: "Answers at any hour.",
      does: "Your tenant gets an answer in minutes, day or night. Emergencies go straight to Hansen. You get updates until the job is done.",
    },
    {
      problem: "Constantly overcharged, never knowing what's going on",
      seen: "15% on top of any maintenance request. No original invoices from the vendor. The agreement says 8%. Add the leasing, renewal and admin fees, and you pay closer to 11%.",
      lead: "No markups. No monthly fee.",
      does: "We never add to a bill, take a fee from a vendor or send our own crew, and there are no other fees. You get the vendor's own invoice, with before and after photos. Every dollar is traced from quote to invoice to your statement.",
    },
  ],
  sources: "Sources: landlords' posts on BiggerPockets, and Hansen's own rental.",
  partnersTitle: "Our partners",
  partnersText: "Licensed local realtors find your tenants and bill you directly, or you can use your own agent.",
};

export const problemsMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    head: { problem: "问题", seen: "房东遇到的情况", does: "我们的做法" },
    title: "房东不该忍受的三件事",
    intro: "说起物业经理，房东的抱怨总是那几样。下面是他们一直在忍受的问题，以及我们的做法。",
    rows: [
      {
        problem: "又贵又不懂行的维修团队",
        seen: "没人去要多份报价。清理排水槽收 $375，本地师傅 $100 就能做。",
        lead: "每份报价都有明细，都经过核对。由您决定。",
        does: "超过您设定的金额，我们会拿 3 到 5 份明细报价，逐一对照参考价，也就是您所在地区这项工作公开发布的价格区间。Hansen 推荐其中一份，您发短信或在业主账户里批准。",
      },
      {
        problem: "电话、邮件、短信都没人回",
        seen: "五天没有回复。没人告诉您房子目前的问题。",
        lead: "随时有人回复。",
        does: "无论白天黑夜，租客几分钟内就能得到回复。紧急情况直接交给 Hansen。活儿干完之前，您会一直收到进展。",
      },
      {
        problem: "总是被多收钱，却从来不知道是怎么回事",
        seen: "每项维修请求都另加 15%。拿不到维修团队的原始发票。合同上写的是 8%。加上招租费、续租费和行政费，您实际付的接近 11%。",
        lead: "不加价。不收月费。",
        does: "我们从不在账单上加钱，不向维修团队收任何费用，也不派自己的施工队，而且没有其他费用。您拿到的是维修团队开的原始发票，附带施工前后的照片。每一块钱都能从报价追到发票，再追到您的月结单。",
      },
    ],
    sources: "来源：房东在 BiggerPockets 上的帖子，以及 Hansen 自己的出租房。",
    partnersTitle: "我们的合作伙伴",
    partnersText: "持牌的本地房产经纪帮您找租客，直接向您收费；您也可以用自己的经纪。",
  },
  es: {
    head: { problem: "El problema", seen: "Lo que ven los dueños", does: "Lo que hacemos nosotros" },
    title: "Tres cosas que ningún dueño debería aguantar",
    intro:
      "Los dueños dicen lo mismo de sus administradores de propiedades, una y otra vez. Esto es lo que aguantan, y lo que hacemos nosotros.",
    rows: [
      {
        problem: "Contratistas caros que no saben lo que hacen",
        seen: "Nadie pide varios estimados. Una limpieza de canaletas de $375 que un trabajador local hace por $100.",
        lead: "Cada estimado, detallado y revisado. Tú decides.",
        does: "Cuando el monto pasa del límite que tú fijas, conseguimos de 3 a 5 estimados detallados y revisamos cada uno contra el precio de referencia: el rango de precios publicado para ese trabajo en tu zona. Hansen te recomienda uno, y tú lo apruebas por mensaje de texto o en tu portal de dueño.",
      },
      {
        problem: "Llamadas, correos y mensajes que nadie contesta",
        seen: "Cinco días sin respuesta. Nadie te avisa de los problemas que hay en la propiedad.",
        lead: "Respuestas a cualquier hora.",
        does: "Tu inquilino recibe respuesta en minutos, de día o de noche. Las emergencias van directo a Hansen. Te mantenemos al tanto hasta que el trabajo quede terminado.",
      },
      {
        problem: "Siempre te cobran de más, y nunca sabes qué está pasando",
        seen: "Un 15% extra en cada solicitud de mantenimiento. Sin facturas originales del contratista. El contrato dice 8%. Súmale la comisión por rentar, la cuota de renovación y los cargos administrativos, y terminas pagando casi 11%.",
        lead: "Sin recargos. Sin cuota mensual.",
        does: "Nunca le sumamos nada a una factura, no le cobramos comisión a ningún contratista ni mandamos a nuestra propia cuadrilla, y no hay otros cobros. Recibes la factura original del contratista, con fotos de antes y después. Cada dólar se rastrea del estimado a la factura y a tu estado de cuenta.",
      },
    ],
    sources: "Fuentes: publicaciones de dueños en BiggerPockets y la propiedad en renta del propio Hansen.",
    partnersTitle: "Nuestros aliados",
    partnersText:
      "Agentes de bienes raíces locales con licencia te consiguen inquilinos y te cobran directamente, o puedes usar a tu propio agente.",
  },
};
