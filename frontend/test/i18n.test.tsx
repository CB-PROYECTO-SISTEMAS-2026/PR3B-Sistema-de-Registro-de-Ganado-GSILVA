import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import { T } from "../src/i18n/LanguageProvider";
import { en, es, messageKeys } from "../src/i18n/messages";
import { saveFarmSettings } from "../src/features/farm-settings/api";

function render(locale: "en" | "es-419", text: string) {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : es}
      timeZone="America/La_Paz"
    >
      <T text={text} />
    </NextIntlClientProvider>,
  );
}

test("saving settings loaded from the server strips read-only metadata", async () => {
  const previousFetch = globalThis.fetch;
  let sent: unknown;
  globalThis.fetch = async (_input, options) => {
    sent = JSON.parse(options?.body as string);
    return new Response(JSON.stringify(sent), { status: 200 });
  };
  try {
    const loaded = { farmName: "Farm", defaultLocale: "en" as const, version: 3, id: "settings-id", ownerId: "owner", updatedAt: "2026-10-27" };
    await saveFarmSettings("session", loaded);
    assert.deepEqual(sent, { farmName: "Farm", defaultLocale: "en", version: 3 });
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("settings, navigation and farm catalog render in English", () => {
  for (const [source, translated] of [
    ["Configuración", "Settings"],
    ["Mi granja", "My farm"],
    ["Idioma predeterminado", "Default language"],
    ["Catálogo de vacunas", "Vaccine catalog"],
    ["Vacuna obligatoria", "Required vaccine"],
    ["Guardar vacuna", "Save vaccine"],
    ["Animales", "Animals"],
    ["Mi cuenta", "My account"],
  ])
    assert.equal(render("en", source), translated);
});

test("Latin American Spanish retains accents and source labels", () => {
  assert.equal(render("es-419", "Configuración"), "Configuración");
  assert.equal(render("es-419", "Vacuna obligatoria"), "Vacuna obligatoria");
});

test("unknown farm data is preserved and object prototype keys are safe", () => {
  assert.equal(render("en", "Finca Las Palmeras"), "Finca Las Palmeras");
  assert.equal(render("en", "constructor"), "constructor");
});

test("every catalog entry exists and is a valid ICU message in both languages", () => {
  assert.ok(Object.keys(messageKeys).length > 800);
  assert.deepEqual(Object.keys(en), Object.keys(es));
  for (const [locale, messages] of [
    ["en", en],
    ["es-419", es],
  ] as const) {
    const errors: unknown[] = [];
    const translate = createTranslator({
      locale,
      messages,
      onError: (error) => errors.push(error),
    });
    for (const key of Object.values(messageKeys)) {
      assert.ok(messages[key]);
      translate(key);
    }
    assert.equal(errors.length, 0);
  }
});
