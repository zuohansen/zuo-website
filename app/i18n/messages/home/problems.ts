// What we fix: four problems, what landlords see, and what we do instead (app/home/Problems.tsx).
import type { Locale } from "../../locale";

const en = {
  head: { problem: "The problem", seen: "What landlords see", does: "What we do instead" },
  title: "Four things no landlord should put up with",
  intro:
    "Landlords say the same things about their property managers, again and again. Here's what they put up with, and what we do instead.",
  rows: [
    {
      problem: "Repair bills padded 10% to 20%",
      seen: "Many property managers add 10% to 20% to every repair bill, then won't show you the vendor's invoice.",
      lead: "No markups. Ever.",
      does: "We never add to a bill, take a fee from a vendor or send our own crew. You get the vendor's own invoice, with before and after photos.",
    },
    {
      problem: "Quotes nobody checks. Spending nobody asked you about.",
      seen: "A $375 gutter cleaning that a local cleaner does for $100. A repair approved before you heard about it.",
      lead: "Every quote itemized, checked and traced. You decide.",
      does: "Above the amount you set, we get 3 to 5 itemized quotes and check each one against the benchmark price: the published price range for that job in your area. Hansen recommends one, and you approve by text or in your owner portal. Every dollar is traced from quote to invoice to your statement.",
    },
    {
      problem: "Calls that go unanswered",
      seen: "No reply for days. A typical repair takes about two weeks to finish.",
      lead: "Answers at any hour.",
      does: "Your tenant gets an answer in minutes, day or night. Emergencies go straight to Hansen. You get updates until the job is done.",
    },
    {
      problem: "8% on paper, 11% in practice",
      seen: "The agreement says 8%. Add the leasing, renewal and admin fees, and you pay closer to 11%. Every month, even when nothing happens.",
      lead: "No fee creep.",
      does: "No monthly fee, and no other fees. We keep half of what we save you on a repair. If we don't save you money, we don't earn.",
    },
  ],
  sources:
    "Sources: NARPM, the property managers' trade association, via Tellus (fees); BiggerPockets and iPropertyManagement (markups); landlords' posts on BiggerPockets and Reddit (approvals); Hemlane (repair times).",
  partnersTitle: "Our partners",
  partnersText: "Licensed local realtors find your tenants and bill you directly, or you can use your own agent.",
};

export const problemsMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    head: { problem: "问题", seen: "房东遇到的情况", does: "我们的做法" },
    title: "房东不该忍受的四件事",
    intro: "说起物业经理，房东的抱怨总是那几样。下面是他们一直在忍受的问题，以及我们的做法。",
    rows: [
      {
        problem: "维修账单虚高 10% 到 20%",
        seen: "很多物业经理在每张维修账单上加价 10% 到 20%，还不给您看维修团队开的发票。",
        lead: "绝不加价。",
        does: "我们从不在账单上加钱，不向维修团队收任何费用，也不派自己的施工队。您拿到的是维修团队开的原始发票，附带施工前后的照片。",
      },
      {
        problem: "报价没人核对，花钱也没人问过您。",
        seen: "清理排水槽收 $375，本地师傅 $100 就能做。维修还没告诉您，就已经批了。",
        lead: "每份报价都有明细、经过核对、全程可查。由您决定。",
        does: "超过您设定的金额，我们会拿 3 到 5 份明细报价，逐一对照参考价，也就是您所在地区这项工作公开发布的价格区间。Hansen 推荐其中一份，您发短信或在业主账户里批准。每一块钱都能从报价追到发票，再追到您的月结单。",
      },
      {
        problem: "电话没人接",
        seen: "好几天都没人回。一次普通维修大约要两周才能完工。",
        lead: "随时有人回复。",
        does: "无论白天黑夜，租客几分钟内就能得到回复。紧急情况直接交给 Hansen。活儿干完之前，您会一直收到进展。",
      },
      {
        problem: "合同写 8%，实际付 11%",
        seen: "合同上写的是 8%。加上招租费、续租费和行政费，您实际付的接近 11%。每个月都这样，哪怕什么事都没发生。",
        lead: "费用不会越收越多。",
        does: "不收月费，也没有其他费用。维修帮您省下的钱，我们留一半。没帮您省钱，我们就不赚钱。",
      },
    ],
    sources:
      "来源：NARPM（美国物业经理人协会），经 Tellus 引用（费用）；BiggerPockets 和 iPropertyManagement（加价）；房东在 BiggerPockets 和 Reddit 上的帖子（维修审批）；Hemlane（维修时长）。",
    partnersTitle: "我们的合作伙伴",
    partnersText: "持牌的本地房产经纪帮您找租客，直接向您收费；您也可以用自己的经纪。",
  },
  es: {
    head: { problem: "El problema", seen: "Lo que ven los dueños", does: "Lo que hacemos nosotros" },
    title: "Cuatro cosas que ningún dueño debería aguantar",
    intro:
      "Los dueños dicen lo mismo de sus administradores de propiedades, una y otra vez. Esto es lo que aguantan, y lo que hacemos nosotros.",
    rows: [
      {
        problem: "Facturas de reparación infladas entre 10% y 20%",
        seen: "Muchos administradores de propiedades le suman entre 10% y 20% a cada factura de reparación, y luego no te enseñan la factura del contratista.",
        lead: "Sin recargos. Nunca.",
        does: "Nunca le sumamos nada a una factura, no le cobramos comisión a ningún contratista ni mandamos a nuestra propia cuadrilla. Recibes la factura original del contratista, con fotos de antes y después.",
      },
      {
        problem: "Estimados que nadie revisa. Gastos que nadie te consultó.",
        seen: "Una limpieza de canaletas de $375 que un trabajador local hace por $100. Una reparación aprobada antes de que te enteraras.",
        lead: "Cada estimado detallado, revisado y rastreado. Tú decides.",
        does: "Cuando el monto pasa del límite que tú fijas, conseguimos de 3 a 5 estimados detallados y revisamos cada uno contra el precio de referencia: el rango de precios publicado para ese trabajo en tu zona. Hansen te recomienda uno, y tú lo apruebas por mensaje de texto o en tu portal de dueño. Cada dólar se rastrea del estimado a la factura y a tu estado de cuenta.",
      },
      {
        problem: "Llamadas que nadie contesta",
        seen: "Días sin respuesta. Una reparación típica tarda unas dos semanas en terminarse.",
        lead: "Respuestas a cualquier hora.",
        does: "Tu inquilino recibe respuesta en minutos, de día o de noche. Las emergencias van directo a Hansen. Te mantenemos al tanto hasta que el trabajo quede terminado.",
      },
      {
        problem: "8% en el papel, 11% en la práctica",
        seen: "El contrato dice 8%. Súmale la comisión por rentar, la cuota de renovación y los cargos administrativos, y terminas pagando casi 11%. Cada mes, aunque no pase nada.",
        lead: "Sin cobros que se van sumando.",
        does: "Sin cuota mensual y sin otros cobros. Nos quedamos con la mitad de lo que te ahorramos en una reparación. Si no te ahorramos dinero, no ganamos nada.",
      },
    ],
    sources:
      "Fuentes: NARPM, la asociación gremial de administradores de propiedades, vía Tellus (cuotas); BiggerPockets e iPropertyManagement (recargos); publicaciones de dueños en BiggerPockets y Reddit (aprobaciones); Hemlane (tiempos de reparación).",
    partnersTitle: "Nuestros aliados",
    partnersText:
      "Agentes de bienes raíces locales con licencia te consiguen inquilinos y te cobran directamente, o puedes usar a tu propio agente.",
  },
};
