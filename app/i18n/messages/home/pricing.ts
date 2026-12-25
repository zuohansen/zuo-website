import type { ReactNode } from "react";
import type { Locale } from "../../locale";

// The home page's pricing section (app/home/Pricing.tsx): the fee list, the repair calculator, what we never charge
// and the questions. A message with a link, an amount or a date in it is a function that returns its parts in order,
// so each language puts them where its grammar wants them. The price guarantee and the 50/50 savings rule are contract
// terms: every language says exactly what the English says.

const en = {
  title: "One way we make money: saving you money.",
  lede: "We look after your tenants, rent and repairs for no monthly fee. When we get a repair done for less than its benchmark price, we split the saving with you 50/50. There are no other fees.",
  monthly: {
    label: "Monthly fee.",
    body: (homeGuide: ReactNode): ReactNode[] => [
      " Tenant messages at any hour, rent collection, repairs and vendors, and your monthly statement are all included. A typical property manager charges 10% to 12% of the rent for a single-family home, according to ",
      homeGuide,
      ".",
    ],
    rentLabel: "Your monthly rent",
    rentOut: (low: ReactNode, high: ReactNode, zero: ReactNode): ReactNode[] => [
      "A typical property manager: ",
      low,
      " to ",
      high,
      " a year. With us: ",
      zero,
      " a year.",
    ],
  },
  savings: {
    label: "Repair savings.",
    body: " For each repair, we look up the published benchmark price for that job in your area. It's published as a range, and we use the middle of it. If the price comes in below that, we split the difference with you 50/50. If it doesn't, we earn nothing on that repair.",
  },
  guarantee: {
    label: "Price guarantee.",
    body: " No repair will cost you more than the point 75% of the way up the published benchmark price for that job in your area.",
    example: "For a job priced at $882 to $1,826, you never pay more than $1,590.",
  },
  calc: {
    title: "See how a repair is priced",
    intro: "Enter the published benchmark price range for a job and the price paid. The example is the range for replacing a tank water heater.",
    low: "Low end of range",
    high: "High end of range",
    paid: "Price paid",
    errorRange: "Enter a high end that is more than the low end.",
    errorPaid: "Enter the price paid.",
    tickMid: "Benchmark",
    tickCeil: "Price guarantee",
    dotLabel: (amount: string) => `Paid ${amount}`,
    rowMid: "Benchmark: the middle of the range",
    rowCeil: "Price guarantee: never above",
    rowSaved: "Saving vs. benchmark",
    none: "None",
    rowShare: "Our share, 50%",
    rowKeep: "You keep",
    within: "Within the price guarantee",
    above: "Above the price guarantee",
    source: (link: ReactNode, date: string): ReactNode[] => [
      "The example range is from ",
      link,
      `, updated ${date}. The price paid is an example.`,
    ],
    sourceLink: "a published national cost guide for water heater replacement",
  },
  never: {
    title: "What we never charge",
    items: [
      "Monthly management fees",
      "Markups on repair bills",
      "Fees taken from vendors",
      "Setup fees",
      "Lease renewal fees",
      "Monthly admin fees",
      "Leasing fees. Our partner realtors find your tenants and bill you directly.",
    ],
  },
  faq: [
    [
      "How can you charge no monthly fee?",
      "We get paid from what we save you on repairs, not from your rent. When a repair costs less than its benchmark price, we keep half the saving. If we don't save you money, we don't earn anything.",
    ],
    [
      "What if a repair costs more than the benchmark?",
      "We earn nothing on it. The price guarantee still applies: no repair costs you more than the point 75% of the way up the published range.",
    ],
    [
      "What counts as a saving?",
      "Only finished repairs. The saving is the benchmark price minus the price you paid. A skipped or delayed repair never counts.",
    ],
    [
      "Which cost guide do you use?",
      "The published benchmark price for that job in your area, from free public cost guides, so you can check any price yourself. Every repair statement names the guide and shows the range.",
    ],
    [
      "Who handles leasing?",
      "We partner with licensed local realtors, who find tenants and bill you directly. A landlord can also use their own agent.",
    ],
    [
      "Where do you work?",
      "New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.",
    ],
  ] as [string, string][],
};

const zh: typeof en = {
  title: "我们只靠一种方式赚钱：帮您省钱。",
  lede: "租客、房租和维修，我们全包，不收月费。维修价格低于参考价时，省下的钱和您五五分成。除此之外，没有任何其他费用。",
  monthly: {
    label: "月费。",
    body: (homeGuide) => [
      "随时回复租客消息、收租、安排维修和对接维修团队，还有每月的月结单，全部包含在内。据",
      homeGuide,
      "统计，一般物业经理管理一栋独栋房屋，要收房租的 10% 到 12%。",
    ],
    rentLabel: "您的月租金",
    rentOut: (low, high, zero) => ["一般物业经理：每年", low, "到", high, "。用我们：每年", zero, "。"],
  },
  savings: {
    label: "维修省钱分成。",
    body: "每次维修，我们都会查这项工程在您所在地区公开的参考价。参考价是一个价格区间，我们取中间值。实际价格低于中间值，差额和您五五分成；如果没有低于中间值，这次维修我们一分钱也不赚。",
  },
  guarantee: {
    label: "价格封顶保证。",
    body: "任何维修，您付的钱都不会超过这项工程在您所在地区公开参考价区间从低到高 75% 处的价格。",
    example: "比如一项工程的参考价是 $882 到 $1,826，您付的钱绝不会超过 $1,590。",
  },
  calc: {
    title: "看看一次维修怎么定价",
    intro: "输入一项工程公开的参考价区间和实付价格。示例是更换储水式热水器的价格区间。",
    low: "区间最低价",
    high: "区间最高价",
    paid: "实付价格",
    errorRange: "请输入比最低价更高的最高价。",
    errorPaid: "请输入实付价格。",
    tickMid: "参考价",
    tickCeil: "价格封顶保证",
    dotLabel: (amount) => `实付 ${amount}`,
    rowMid: "参考价：区间的中间值",
    rowCeil: "价格封顶保证：绝不超过",
    rowSaved: "比参考价省下",
    none: "无",
    rowShare: "我们分得 50%",
    rowKeep: "归您",
    within: "在价格封顶保证之内",
    above: "超出价格封顶保证",
    source: (link, date) => ["示例区间来自", link, `，更新于 ${date}。实付价格只是举例。`],
    sourceLink: "一份公开的全美热水器更换费用指南",
  },
  never: {
    title: "我们绝不收的费用",
    items: [
      "每月管理费",
      "维修账单加价",
      "向维修团队抽成",
      "开户费",
      "续租费",
      "每月行政费",
      "招租费。由我们合作的房产经纪帮您找租客，直接向您收费。",
    ],
  },
  faq: [
    [
      "不收月费，你们怎么赚钱？",
      "我们的收入来自帮您在维修上省下的钱，而不是您的房租。维修价格低于参考价时，省下的钱我们拿一半。没帮您省钱，我们就一分钱也不赚。",
    ],
    [
      "如果维修价格高于参考价呢？",
      "这次维修我们一分钱也不赚。价格封顶保证照样有效：任何维修，您付的钱都不会超过公开区间从低到高 75% 处的价格。",
    ],
    [
      "什么才算省下的钱？",
      "只算已经完工的维修。省下的钱就是参考价减去您实付的价格。没做或推迟的维修，一律不算。",
    ],
    [
      "你们用哪份费用指南？",
      "我们从免费公开的费用指南里，查这项工程在您所在地区公开的参考价，所以任何价格您都可以自己核对。每份维修结算单都会写明用的是哪份指南，并列出价格区间。",
    ],
    [
      "谁负责招租？",
      "我们和当地持牌房产经纪合作，由他们帮您找租客，并直接向您收费。您也可以用自己的经纪。",
    ],
    [
      "你们在哪些地区服务？",
      "纽约市、纽约三州地区、大亚特兰大地区和大多伦多地区。即将覆盖美国和加拿大全境。",
    ],
  ],
};

const es: typeof en = {
  title: "Solo ganamos dinero de una forma: ahorrándote dinero.",
  lede: "Nos encargamos de tus inquilinos, la renta y las reparaciones sin cuota mensual. Cuando conseguimos una reparación por menos de su precio de referencia, dividimos el ahorro contigo mitad y mitad. No hay ningún otro cargo.",
  monthly: {
    label: "Cuota mensual.",
    body: (homeGuide) => [
      " Mensajes de inquilinos a cualquier hora, cobro de renta, reparaciones y contratistas, y tu estado de cuenta mensual: todo está incluido. Según ",
      homeGuide,
      ", un administrador de propiedades típico cobra del 10% al 12% de la renta por una casa unifamiliar.",
    ],
    rentLabel: "Tu renta mensual",
    rentOut: (low, high, zero) => [
      "Un administrador de propiedades típico: de ",
      low,
      " a ",
      high,
      " al año. Con nosotros: ",
      zero,
      " al año.",
    ],
  },
  savings: {
    label: "Ahorro en reparaciones.",
    body: " Para cada reparación, buscamos el precio de referencia publicado para ese trabajo en tu zona. Se publica como un rango, y usamos el punto medio. Si el precio queda por debajo, dividimos la diferencia contigo mitad y mitad. Si no, no ganamos nada en esa reparación.",
  },
  guarantee: {
    label: "Garantía de precio máximo.",
    body: " Ninguna reparación te va a costar más que el punto al 75% del rango del precio de referencia publicado para ese trabajo en tu zona, contando de abajo hacia arriba.",
    example: "Para un trabajo con un rango de $882 a $1,826, nunca pagas más de $1,590.",
  },
  calc: {
    title: "Mira cómo se calcula el precio de una reparación",
    intro: "Escribe el rango del precio de referencia publicado para un trabajo y el precio pagado. El ejemplo es el rango para cambiar un calentador de agua de tanque.",
    low: "Mínimo del rango",
    high: "Máximo del rango",
    paid: "Precio pagado",
    errorRange: "Escribe un máximo que sea mayor que el mínimo.",
    errorPaid: "Escribe el precio pagado.",
    tickMid: "Referencia",
    tickCeil: "Precio máximo",
    dotLabel: (amount) => `Pagado ${amount}`,
    rowMid: "Precio de referencia: el punto medio del rango",
    rowCeil: "Garantía de precio máximo: nunca más de",
    rowSaved: "Ahorro frente al precio de referencia",
    none: "Ninguno",
    rowShare: "Nuestra parte, 50%",
    rowKeep: "Te quedas con",
    within: "Dentro de la garantía de precio máximo",
    above: "Por encima de la garantía de precio máximo",
    source: (link, date) => [
      "El rango del ejemplo viene de ",
      link,
      `, actualizada el ${date}. El precio pagado es un ejemplo.`,
    ],
    sourceLink: "una guía nacional de costos publicada para cambiar calentadores de agua",
  },
  never: {
    title: "Lo que nunca cobramos",
    items: [
      "Cuotas mensuales de administración",
      "Recargos en las facturas de reparación",
      "Comisiones cobradas a los contratistas",
      "Cuotas de alta",
      "Cuotas de renovación de contrato",
      "Cargos administrativos mensuales",
      "Comisiones por rentar. Nuestros agentes de bienes raíces asociados encuentran a tus inquilinos y te cobran directamente.",
    ],
  },
  faq: [
    [
      "¿Cómo le hacen para no cobrar cuota mensual?",
      "Ganamos de lo que te ahorramos en reparaciones, no de tu renta. Cuando una reparación cuesta menos que su precio de referencia, nos quedamos con la mitad del ahorro. Si no te ahorramos dinero, no ganamos nada.",
    ],
    [
      "¿Y si una reparación cuesta más que el precio de referencia?",
      "No ganamos nada en esa reparación. La garantía de precio máximo sigue aplicando: ninguna reparación te cuesta más que el punto al 75% del rango publicado, contando de abajo hacia arriba.",
    ],
    [
      "¿Qué cuenta como ahorro?",
      "Solo las reparaciones terminadas. El ahorro es el precio de referencia menos lo que pagaste. Una reparación que se salta o se pospone nunca cuenta.",
    ],
    [
      "¿Qué guía de costos usan?",
      "El precio de referencia publicado para ese trabajo en tu zona, de guías de costos públicas y gratuitas, para que puedas revisar cualquier precio tú mismo. Cada resumen de reparación nombra la guía y muestra el rango.",
    ],
    [
      "¿Quién se encarga de rentar la propiedad?",
      "Trabajamos con agentes de bienes raíces locales con licencia, que encuentran inquilinos y te cobran directamente. También puedes usar tu propio agente.",
    ],
    [
      "¿Dónde trabajan?",
      "La ciudad de Nueva York, el área triestatal, el área de Atlanta y el área de Toronto. Muy pronto en todo Estados Unidos y Canadá.",
    ],
  ],
};

export const pricingMessages: Record<Locale, typeof en> = { en, zh, es };
