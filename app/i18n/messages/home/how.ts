// How it works: from a tenant's text to a finished job, in six steps (app/home/How.tsx).
import type { Locale } from "../../locale";

const en = {
  title: "From a tenant's text to a finished job",
  lead: "You never have to be there. Your tenant books the visits, Hansen checks every recommendation, and you see every step.",
  steps: [
    { title: "Your tenant reports the problem", text: "By text, phone call or photo, at any hour." },
    {
      title: "We work out what's wrong, and what's been done before",
      text: "Our AI Property Manager asks the right questions and walks the tenant through simple fixes. It reads the home's repair history, from before you owned it and since, so nothing is fixed twice. Real emergencies go straight to Hansen.",
    },
    {
      title: "We line up 3 to 5 vendors",
      text: "We ask local vendors for itemized quotes and book their on-site inspections at times that suit your tenant.",
    },
    {
      title: "We check every quote",
      text: "Each one is checked line by line against the benchmark price and the home's history. Hansen recommends one.",
    },
    {
      title: "You approve, by text or in your owner portal",
      text: "You see the quotes side by side, with Hansen's recommendation. Small jobs under an amount you set go ahead without asking you.",
    },
    {
      title: "The job is done and checked",
      text: "Your tenant confirms the fix. We match the vendor's own invoice and the before and after photos against the quote, and you get all three.",
    },
  ],
};

export const howMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    title: "租客发短信，我们修到完工",
    lead: "您完全不用到场。租客自己约上门时间，Hansen 把关每一条推荐，每一步您都看得到。",
    steps: [
      { title: "租客报修", text: "发短信、打电话、拍照片都行，随时都可以。" },
      {
        title: "查清哪里坏了，以前修过什么",
        text: "我们的 AI 物业管家会问对问题，简单的小毛病直接教租客自己处理。它会翻看这套房子的维修记录，您买房之前的和之后的都看，同一个问题不会修两次。真正的紧急情况直接转给 Hansen。",
      },
      {
        title: "找来 3 到 5 家维修团队",
        text: "我们请本地维修团队出明细报价，并按租客方便的时间安排他们上门查看。",
      },
      {
        title: "每份报价都逐项核对",
        text: "每份报价都会逐项对照参考价和这套房子的维修记录。Hansen 推荐其中一家。",
      },
      {
        title: "您来批准，发短信或在业主账户里都行",
        text: "几份报价并排给您看，附上 Hansen 的推荐。低于您设定金额的小活儿直接开工，不用再问您。",
      },
      {
        title: "完工，并且验收",
        text: "租客确认修好了。我们拿维修团队自己开的发票和维修前后的照片，跟报价逐一核对，三样都发给您。",
      },
    ],
  },
  es: {
    title: "Del mensaje de tu inquilino al trabajo terminado",
    lead: "Nunca tienes que estar ahí. Tu inquilino agenda las visitas, Hansen revisa cada recomendación y tú ves cada paso.",
    steps: [
      { title: "Tu inquilino reporta el problema", text: "Por mensaje, llamada o foto, a cualquier hora." },
      {
        title: "Averiguamos qué falla y qué se ha hecho antes",
        text: "Nuestro administrador de propiedades con IA hace las preguntas correctas y guía al inquilino en los arreglos sencillos. Lee el historial de reparaciones de la casa, de antes de que fuera tuya y desde entonces, así que nada se arregla dos veces. Las emergencias de verdad van directo a Hansen.",
      },
      {
        title: "Conseguimos de 3 a 5 contratistas",
        text: "Pedimos estimados detallados a contratistas locales y agendamos sus visitas a la propiedad en horarios que le queden bien a tu inquilino.",
      },
      {
        title: "Revisamos cada estimado",
        text: "Revisamos cada uno, línea por línea, contra el precio de referencia y el historial de la casa. Hansen te recomienda uno.",
      },
      {
        title: "Tú apruebas, por mensaje o en tu portal de dueño",
        text: "Ves los estimados lado a lado, con la recomendación de Hansen. Los trabajos pequeños, por debajo del monto que tú fijes, se hacen sin preguntarte.",
      },
      {
        title: "El trabajo se termina y se revisa",
        text: "Tu inquilino confirma el arreglo. Comparamos la factura del propio contratista y las fotos de antes y después con el estimado, y te mandamos las tres cosas.",
      },
    ],
  },
};
