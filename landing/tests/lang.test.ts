import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LANG,
  LANG_STORAGE_KEY,
  applyLanguage,
  chooseLang,
  hasKey,
  isLang,
  otherLang,
  pickLang,
  protectThai,
  readStoredLang,
  storeLang,
  translate,
} from "../src/lib/lang";
import type { Lang } from "../src/strings";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("language selection", () => {
  it("defaults to English", () => {
    expect(DEFAULT_LANG).toBe("en");
    expect(pickLang(null, null)).toBe("en");
    expect(pickLang(undefined, undefined)).toBe("en");
    expect(pickLang("", "")).toBe("en");
  });

  it("accepts only th and en", () => {
    expect(isLang("th")).toBe(true);
    expect(isLang("en")).toBe(true);
    expect(isLang("EN")).toBe(false);
    expect(isLang("fr")).toBe(false);
    expect(isLang(null)).toBe(false);
  });

  it("prefers a valid query parameter, then the stored choice", () => {
    expect(pickLang("en", "th")).toBe("en");
    expect(pickLang("th", "en")).toBe("th");
    expect(pickLang("de", "en")).toBe("en");
    expect(pickLang(null, "en")).toBe("en");
    expect(pickLang("de", "fr")).toBe("en");
  });

  it("toggles between the two languages", () => {
    expect(otherLang("th")).toBe("en");
    expect(otherLang("en")).toBe("th");
  });

  it("stores the choice under one key and tolerates missing or throwing storage", () => {
    const storage = fakeStorage();
    storeLang(storage, "en");
    expect(storage.data.get(LANG_STORAGE_KEY)).toBe("en");
    expect(readStoredLang(storage)).toBe("en");
    expect(readStoredLang(null)).toBeNull();

    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredLang(broken)).toBeNull();
    expect(() => storeLang(broken, "th")).not.toThrow();
  });

  it("chooses and persists a language in one transition", () => {
    const storage = fakeStorage({ [LANG_STORAGE_KEY]: "th" });
    const next = chooseLang({ lang: "th", storage }, "en");
    expect(next.lang).toBe("en");
    expect(readStoredLang(storage)).toBe("en");
    const back = chooseLang(next, "th");
    expect(back.lang).toBe("th");
    expect(readStoredLang(storage)).toBe("th");
  });

  it("handles a missing storage object without losing the in-memory choice", () => {
    const next = chooseLang({ lang: "th", storage: null }, "en");
    expect(next.lang).toBe("en");
  });
});

describe("translating", () => {
  it("returns the value for the active language and guards unknown keys", () => {
    expect(hasKey("cta.app")).toBe(true);
    expect(hasKey("nope")).toBe(false);
    expect(translate("th", "cta.app")).toBe("เข้าใช้งานโปรแกรม");
    expect(translate("en", "cta.app")).toBe("Open app");
  });
});

describe("applyLanguage", () => {
  function fakeDoc() {
    const textEl = { dataset: { i18n: "cta.app" }, textContent: "" };
    const ariaAttrs: Record<string, string> = {};
    const ariaEl = {
      dataset: { i18nAria: "lang.group" },
      setAttribute(key: string, value: string) {
        ariaAttrs[key] = value;
      },
    };
    const descAttrs: Record<string, string> = {};
    const desc = {
      setAttribute(key: string, value: string) {
        descAttrs[key] = value;
      },
    };
    const doc = {
      documentElement: { lang: "th" },
      body: { dataset: { page: "landing" } },
      title: "",
      querySelector: (sel: string) => (sel === 'meta[name="description"]' ? desc : null),
      querySelectorAll: (sel: string) => (sel === "[data-i18n]" ? [textEl] : sel === "[data-i18n-aria]" ? [ariaEl] : []),
    };
    return { doc: doc as unknown as Document, textEl, ariaAttrs, descAttrs };
  }

  it("sets html lang, page metadata, tagged text and tagged aria labels in English", () => {
    const landing = fakeDoc();
    applyLanguage("en" as Lang, landing.doc);
    expect(landing.doc.documentElement.lang).toBe("en");
    expect(landing.doc.title).toBe("Market Window | From public records to a dated forecast window");
    expect(landing.descAttrs.content).toContain("drug usage trends, competitors and patent records from official sources");
    expect(landing.textEl.textContent).toBe("Open app");
    expect(landing.ariaAttrs["aria-label"]).toBe("Language");
  });

  it("restores the Thai metadata and entry label", () => {
    const landing = fakeDoc();
    applyLanguage("th", landing.doc);
    expect(landing.doc.documentElement.lang).toBe("th");
    expect(landing.doc.title).toBe("Market Window | จากข้อมูลสาธารณะ สู่ช่วงพยากรณ์ที่ระบุวันที่");
    expect(landing.textEl.textContent).toBe("เข้าใช้งานโปรแกรม");
    expect(landing.ariaAttrs["aria-label"]).toBe("ภาษา");
  });

  it("ignores elements whose key is not in the catalogue", () => {
    const spy = vi.fn();
    const doc = {
      documentElement: { lang: "th" },
      body: { dataset: { page: "landing" } },
      title: "",
      querySelector: () => null,
      querySelectorAll: (sel: string) =>
        sel === "[data-i18n]" ? [{ dataset: { i18n: "missing.key" }, set textContent(v: string) { spy(v); } }] : [],
    } as unknown as Document;
    expect(() => applyLanguage("en", doc)).not.toThrow();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("protectThai", () => {
  const visible = (text: string) => text.replace(/[⁠​]/g, "").replace(/ /g, " ");

  it("keeps a break between neighbouring compounds and none inside them", () => {
    const out = protectThai("สามคำถามที่ต้องตอบก่อนลงทุน");
    expect(out.split("​").map(visible)).toEqual(["สามคำถาม", "ที่ต้องตอบ", "ก่อนลงทุน"]);
    expect(visible(out)).toBe("สามคำถามที่ต้องตอบก่อนลงทุน");
  });

  it("adds no break next to punctuation and keeps the product name on one line", () => {
    expect(protectThai("(สิทธิบัตร)")).not.toContain("​");
    expect(protectThai("Market Window")).toBe("Market Window");
  });
});
