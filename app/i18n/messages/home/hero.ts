// The hero: the promise, two calls to action, where we work, and the owner's example texts (app/home/Hero.tsx).
// The texts are written the way a real text exchange reads in each language, times included.
import type { Locale } from "../../locale";
import type { ThreadItem } from "../../../home/hero-scene";

const enThread: ThreadItem[] = [
  { day: "Monday" },
  {
    text: "Your gutters are due for cleaning before the winter rain. We got 3 quotes, and I checked each one against the published benchmark price for that job in your area, $102 to $174.",
    quotes: [
      { label: "Quote A", price: "$100", best: true },
      { label: "Quote B", price: "$150" },
      { label: "Quote C", price: "$375" },
    ],
    time: "10:02 AM",
  },
  { text: "I recommend quote A: $100, which is $38 under the benchmark. Reply YES to approve.", time: "10:03 AM" },
  { text: "YES", time: "10:15 AM", out: true },
  { day: "Thursday" },
  {
    text: "Done. The gutters and downspouts are clear, and the cleaner sent before-and-after photos, plus photos of the roof. You saved $38 against the benchmark, and you keep $19.",
    time: "2:30 PM",
  },
  { day: "Saturday" },
  {
    text: "Your tenant reported a leak in the living-room ceiling after tonight's storm. We walked them through putting a bucket under it and clearing the area. Nothing is needed from you tonight.",
    time: "11:40 PM",
  },
  { day: "Tuesday" },
  {
    text: "3 roofers inspected the roof and the attic. All 3 traced the leak to a cracked pipe boot, the seal around a vent pipe. The published benchmark price for replacing one is $150 to $450.",
    quotes: [
      { label: "Quote A", price: "$200", best: true },
      { label: "Quote B", price: "$325" },
      { label: "Quote C", price: "$425" },
    ],
    time: "4:05 PM",
  },
  {
    text: "I recommend quote A: $200 to replace the pipe boot, which is $100 under the benchmark. Reply YES to approve.",
    time: "4:06 PM",
  },
  { text: "YES", time: "4:20 PM", out: true },
  { day: "Friday" },
  {
    text: "Fixed. The roofer sent photos from the roof and the attic, and your tenant confirmed the ceiling stayed dry in the next rain. You saved $100 against the benchmark, and you keep $50.",
    time: "5:45 PM",
  },
];

const en = {
  kicker: "For landlords tired of expensive, subpar vendors, unanswered calls and padded repair bills",
  headline: "No monthly fee. No markups. We get paid only when we save you money.",
  lede: "Many property managers take 10% to 12% of your rent, then add 10% to 20% to every repair bill. We take neither. We get paid only when a repair comes in under its benchmark price, and we split that saving with you 50/50.",
  ctaContact: "Tell us about your property",
  ctaPricing: "See pricing",
  where:
    "Available in New York City, the Tri-State area, Greater Atlanta and Greater Toronto. Coming soon across the U.S. and Canada.",
  phoneLabel:
    "Example: the text messages an owner gets from Hansen at Prospect Horizon Properties about a gutter cleaning and a roof leak",
  phoneExample: "Example",
  phoneInput: "Text message",
  thread: enThread,
};

const zhThread: ThreadItem[] = [
  { day: "星期一" },
  {
    text: "入冬下雨前，您房子的排水槽该清理了。我们拿到了 3 份报价，我逐一对照了您所在地区这项工作的公开参考价：$102 到 $174。",
    quotes: [
      { label: "报价 A", price: "$100", best: true },
      { label: "报价 B", price: "$150" },
      { label: "报价 C", price: "$375" },
    ],
    time: "上午 10:02",
  },
  { text: "我推荐报价 A：$100，比参考价低 $38。回复“同意”即可批准。", time: "上午 10:03" },
  { text: "同意", time: "上午 10:15", out: true },
  { day: "星期四" },
  {
    text: "完工了。排水槽和落水管都清理干净了，师傅发来了清理前后的照片，还拍了屋顶。比参考价省了 $38，其中 $19 归您。",
    time: "下午 2:30",
  },
  { day: "星期六" },
  {
    text: "今晚暴雨过后，租客反映客厅天花板漏水。我们已经指导租客在下面放了桶，把周围的东西挪开。今晚您什么都不用做。",
    time: "晚上 11:40",
  },
  { day: "星期二" },
  {
    text: "3 位屋顶师傅检查了屋顶和阁楼，都说漏水是因为管道防水套裂了，也就是通风管周围那圈密封件。更换一个的公开参考价是 $150 到 $450。",
    quotes: [
      { label: "报价 A", price: "$200", best: true },
      { label: "报价 B", price: "$325" },
      { label: "报价 C", price: "$425" },
    ],
    time: "下午 4:05",
  },
  {
    text: "我推荐报价 A：$200 更换管道防水套，比参考价低 $100。回复“同意”即可批准。",
    time: "下午 4:06",
  },
  { text: "同意", time: "下午 4:20", out: true },
  { day: "星期五" },
  {
    text: "修好了。屋顶师傅发来了屋顶和阁楼的照片，租客也确认后来下雨时天花板没再漏。比参考价省了 $100，其中 $50 归您。",
    time: "下午 5:45",
  },
];

const esThread: ThreadItem[] = [
  { day: "lunes" },
  {
    text: "Ya toca limpiar tus canaletas antes de las lluvias de invierno. Conseguimos 3 estimados y revisé cada uno contra el precio de referencia publicado para ese trabajo en tu zona: de $102 a $174.",
    quotes: [
      { label: "Estimado A", price: "$100", best: true },
      { label: "Estimado B", price: "$150" },
      { label: "Estimado C", price: "$375" },
    ],
    time: "10:02 a. m.",
  },
  {
    text: "Te recomiendo el estimado A: $100, que son $38 menos que el precio de referencia. Responde SÍ para aprobarlo.",
    time: "10:03 a. m.",
  },
  { text: "SÍ", time: "10:15 a. m.", out: true },
  { day: "jueves" },
  {
    text: "Listo. Las canaletas y los bajantes quedaron limpios, y el técnico mandó fotos de antes y después, y también del techo. Te ahorraste $38 frente al precio de referencia, y $19 son para ti.",
    time: "2:30 p. m.",
  },
  { day: "sábado" },
  {
    text: "Tu inquilino reportó una gotera en el techo de la sala después de la tormenta de esta noche. Le explicamos cómo poner una cubeta debajo y despejar el área. No tienes que hacer nada esta noche.",
    time: "11:40 p. m.",
  },
  { day: "martes" },
  {
    text: "3 techeros revisaron el techo y el ático. Los 3 encontraron que la gotera viene de un sello cuarteado, el que rodea un tubo de ventilación. El precio de referencia publicado para cambiarlo es de $150 a $450.",
    quotes: [
      { label: "Estimado A", price: "$200", best: true },
      { label: "Estimado B", price: "$325" },
      { label: "Estimado C", price: "$425" },
    ],
    time: "4:05 p. m.",
  },
  {
    text: "Te recomiendo el estimado A: $200 por cambiar el sello, que son $100 menos que el precio de referencia. Responde SÍ para aprobarlo.",
    time: "4:06 p. m.",
  },
  { text: "SÍ", time: "4:20 p. m.", out: true },
  { day: "viernes" },
  {
    text: "Arreglado. El techero mandó fotos del techo y del ático, y tu inquilino confirmó que el techo de la sala siguió seco en la siguiente lluvia. Te ahorraste $100 frente al precio de referencia, y $50 son para ti.",
    time: "5:45 p. m.",
  },
];

export const heroMessages: Record<Locale, typeof en> = {
  en,
  zh: {
    kicker: "专为受够了维修团队又贵又差、电话没人接、维修账单虚高的房东打造",
    headline: "不收月费，不加价。帮您省了钱，我们才赚钱。",
    lede: "很多物业经理要拿走您 10% 到 12% 的租金，还要在每张维修账单上再加 10% 到 20%。这两样我们都不收。只有维修费低于这项维修的参考价，我们才赚钱，省下的钱和您五五分成。",
    ctaContact: "告诉我们您的房产情况",
    ctaPricing: "查看价格",
    where: "现已覆盖纽约市、纽约三州地区、大亚特兰大地区和大多伦多地区。即将扩展到美国和加拿大全境。",
    phoneLabel: "示例：Prospect Horizon Properties 的 Hansen 发给业主的短信，内容是清理排水槽和修屋顶漏水",
    phoneExample: "示例",
    phoneInput: "短信",
    thread: zhThread,
  },
  es: {
    kicker: "Para dueños cansados de contratistas caros y mediocres, llamadas sin respuesta y facturas de reparación infladas",
    headline: "Sin cuota mensual. Sin recargos. Solo cobramos cuando te ahorramos dinero.",
    lede: "Muchos administradores de propiedades se quedan con el 10% al 12% de tu renta y luego le suman entre 10% y 20% a cada factura de reparación. Nosotros no cobramos ninguna de las dos cosas. Solo cobramos cuando una reparación sale por debajo de su precio de referencia, y ese ahorro lo dividimos contigo mitad y mitad.",
    ctaContact: "Cuéntanos de tu propiedad",
    ctaPricing: "Ver precios",
    where:
      "Disponible en la ciudad de Nueva York, el área triestatal, el área de Atlanta y el área de Toronto. Muy pronto en todo Estados Unidos y Canadá.",
    phoneLabel:
      "Ejemplo: los mensajes de texto que un dueño recibe de Hansen, de Prospect Horizon Properties, sobre una limpieza de canaletas y una gotera en el techo",
    phoneExample: "Ejemplo",
    phoneInput: "Mensaje de texto",
    thread: esThread,
  },
};
