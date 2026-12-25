// The about section's words (app/home/About.tsx): Hansen as a landlord, and what he brings.
import type { Locale } from "../../locale";

const en = {
  title: "Run by a landlord who builds AI systems",
  lede: "Prospect Horizon Properties is run by me, Hansen Zuo. I own rental homes in Toronto and Atlanta and manage them from New York. I've spent my career building software that makes fast, careful decisions at scale.",
  storyTitle: "I'm a landlord too",
  story: [
    "I've used property managers for my rentals since 2017. They kept problems away from me, and I valued that.",
    "Repairs were the problem. Quotes were passed along with little checking. Three vendors got three-quarters of my repair spending. When a tenant moved out, the house sat empty for 40 days. Once every fee was added up, I paid almost 11% of the rent. The agreement said 8%.",
    "I started Prospect Horizon Properties to run repairs the way I want them run for my own home: every quote checked, every dollar shown, no markup on any bill, and no fee for the months when nothing needs doing.",
  ],
  bringTitle: "What I bring",
  bring: [
    [
      "AI agents for complex investigations",
      "At Meta, I built AI agents for complex investigative workflows. They cut review volume by 60% and the time to a decision from 23 hours to 2 hours.",
    ],
    [
      "Delightful experiences for homeowners",
      "At Realtor.com, I built tools for homeowners, such as a feature that shows what their home is worth without listing it.",
    ],
    [
      "A remote landlord since 2017",
      "I've been a remote landlord since 2017, managing properties in Toronto and Atlanta from New York.",
    ],
  ] as [string, string][],
};

export const aboutMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    title: "由一位做 AI 系统的房东亲自运营",
    lede: "Prospect Horizon Properties 由我本人 Hansen Zuo 运营。我在多伦多和亚特兰大有出租房，人在纽约远程管理。我的职业生涯一直在开发软件，让系统在大规模场景下做出又快又稳的决定。",
    storyTitle: "我自己也是房东",
    story: [
      "从 2017 年起，我的出租房一直交给物业经理打理。麻烦事他们都替我挡了，这一点我很看重。",
      "问题出在维修上。报价几乎没人核查，就直接转给我。我四分之三的维修费都流向了三家维修团队。租客一搬走，房子空了 40 天。各种费用加起来，我实际付了将近租金的 11%，而合同上写的是 8%。",
      "我创办 Prospect Horizon Properties，就是要像对待自己家一样来管维修：每份报价都核查，每一分钱都写清楚，任何账单都不加价，没有活儿的月份一分钱不收。",
    ],
    bringTitle: "我能带来什么",
    bring: [
      [
        "用 AI 智能体处理复杂调查",
        "在 Meta，我为复杂的调查流程开发了 AI 智能体，让审核量减少了 60%，做出决定的时间从 23 小时缩短到 2 小时。",
      ],
      [
        "让房主用得舒心的产品",
        "在 Realtor.com，我为房主开发过工具，比如一个不用挂牌出售、就能看到自家房子值多少钱的功能。",
      ],
      [
        "2017 年起做远程房东",
        "我从 2017 年开始做远程房东，人在纽约，管理多伦多和亚特兰大的房产。",
      ],
    ],
  },
  es: {
    title: "Lo dirige un dueño que crea sistemas de IA",
    lede: "Prospect Horizon Properties lo dirijo yo, Hansen Zuo. Tengo casas en renta en Toronto y Atlanta, y las administro desde Nueva York. He pasado mi carrera creando software que toma decisiones rápidas y cuidadosas a gran escala.",
    storyTitle: "Yo también soy dueño",
    story: [
      "Desde 2017 he usado administradores de propiedades para mis rentas. Me quitaban los problemas de encima, y eso lo valoraba.",
      "El problema eran las reparaciones. Me pasaban los estimados casi sin revisarlos. Tres contratistas se llevaban tres cuartas partes de lo que gastaba en reparaciones. Cuando un inquilino se iba, la casa se quedaba vacía 40 días. Al sumar todos los cobros, pagaba casi el 11% de la renta. El contrato decía 8%.",
      "Fundé Prospect Horizon Properties para manejar las reparaciones como las quiero para mi propia casa: cada estimado revisado, cada dólar a la vista, sin recargo en ninguna factura y sin cobro en los meses en que no hay nada que hacer.",
    ],
    bringTitle: "Lo que aporto",
    bring: [
      [
        "Agentes de IA para investigaciones complejas",
        "En Meta, creé agentes de IA para procesos de investigación complejos. Redujeron el volumen de revisiones un 60% y el tiempo para tomar una decisión de 23 horas a 2 horas.",
      ],
      [
        "Experiencias que les encantan a los dueños de casa",
        "En Realtor.com, creé herramientas para dueños de casa, como una función que muestra cuánto vale su casa sin tener que ponerla a la venta.",
      ],
      [
        "Dueño a distancia desde 2017",
        "Soy dueño a distancia desde 2017: administro propiedades en Toronto y Atlanta desde Nueva York.",
      ],
    ],
  },
};
