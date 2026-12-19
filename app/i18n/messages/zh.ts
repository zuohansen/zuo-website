// The site's shared chrome in Simplified Chinese, for landlords in North America who come from Mainland China.
// Everyday Mandarin, addressing the reader as 您; terms from the Translation Glossary (维修团队 for vendors, 业主 and
// 租客 for the sign-ins). Typed as Messages (the same shape as en.ts), so a key missing here fails
// `npm run typecheck`. Names in ../keep-english.ts stay as they are.
//
// This file imports nothing at run time, so scripts/check-i18n.mjs can read it with plain Node.
import type { Messages } from "./en";

export const zh: Messages = {
  common: {
    homeLink: "回到首页",
  },

  header: {
    homeLabel: "Prospect Horizon Properties 首页",
    backToTopLabel: "Prospect Horizon Properties，回到顶部",
    sectionsLabel: "页面栏目",
    sections: {
      problems: "我们解决的问题",
      how: "运作方式",
      pricing: "收费",
      about: "关于我们",
    },
    signIn: "登录",
    ownerSignIn: "业主登录",
    tenantSignIn: "租客登录",
    forVendors: "维修团队",
    getStarted: "立即开始",
    menu: "菜单",
  },

  footer: {
    navLabel: "页脚",
    pitch:
      "不收月费的物业管理。现已覆盖纽约市、纽约三州地区、大亚特兰大地区和大多伦多地区。美国和加拿大其他地区即将开通。",
    links: {
      problems: "我们解决的问题",
      how: "运作方式",
      pricing: "收费",
      about: "关于我们",
      contact: "联系我们",
      vendors: "维修团队",
      home: "首页",
    },
    copyright: "© 2026 Prospect Horizon Properties。",
    analytics: "我们使用分析类 Cookie 了解访客如何使用本页面，以便不断改进。",
  },

  language: {
    /** The group in the phone menu, the menu's own label, and the footer's row of choices. */
    label: "语言",
    /** The header trigger's spoken name, which must contain its visible label: "语言：中文（中文）". */
    current: (short: string, name: string) => `语言：${short}（${name}）`,
  },

  notFound: {
    title: "找不到页面 · Prospect Horizon Properties",
    heading: "找不到这个页面",
  },

  error: {
    heading: "出了点问题",
  },

  seo: {
    shareDescription: "不收月费，不加价。帮您省了钱，我们才赚钱。",
    shareImageAlt: "夜色中一条小型出租房林立的街道，配文：Prospect Horizon Properties",
    /** The home page's title (the same as the page's own <title>). The vendor and portal pages are English only, so
     *  their link previews are in app/lib/seo.ts. */
    pages: {
      "/": { title: "Prospect Horizon Properties · 不收月费的物业管理" },
    },
  },
};
