"use client";

import { NextIntlClientProvider, useLocale, useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getFarmSettings, type AppLocale } from "@/features/farm-settings/api";
import { en, es, messageKeys } from "./messages";

const LanguageContext = createContext<{
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
} | null>(null);

export function LanguageProvider({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale: AppLocale;
}) {
  const { token, user } = useAuth();
  const [locale, updateLocale] = useState<AppLocale>(initialLocale);
  const setLocale = useCallback((next: AppLocale) => {
    updateLocale(next);
    document.cookie = `arreo-locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    const saved = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith("arreo-locale="))
      ?.split("=")[1];
    if (saved === "en" || saved === "es-419") setLocale(saved);
  }, [setLocale]);

  const userId = user?.id;
  useEffect(() => {
    if (!token || !userId) return;
    let cancelled = false;
    void getFarmSettings(token)
      .then((settings) => {
        if (!cancelled) setLocale(settings.defaultLocale);
      })
      .catch(() => {
        /* Retain the current language when settings cannot be loaded. */
      });
    return () => {
      cancelled = true;
    };
  }, [token, userId, setLocale]);

  return (
    <LanguageContext.Provider value={{ locale, setLocale }}>
      <NextIntlClientProvider
        locale={locale}
        messages={locale === "en" ? en : es}
        timeZone="America/La_Paz"
      >
        {children}
      </NextIntlClientProvider>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("LanguageProvider is required");
  return value;
}

const CLASS_VALIDATOR_MAP: Array<[RegExp, { es: string; en: string }]> = [
  [
    /^email must be an email$/i,
    {
      es: "El correo no tiene un formato válido.",
      en: "Enter a valid email address.",
    },
  ],
  [
    /^(?:password|newPassword|currentPassword) must be longer than or equal to 8 characters$/i,
    {
      es: "La contraseña debe tener al menos 8 caracteres.",
      en: "Password must contain at least 8 characters.",
    },
  ],
  [
    /^(?:password|newPassword|currentPassword) (?:should not be empty|must be a string)$/i,
    {
      es: "La contraseña es obligatoria.",
      en: "Password is required.",
    },
  ],
  [
    /^firstName must be longer than or equal to 2 characters$/i,
    {
      es: "El nombre debe tener al menos 2 caracteres.",
      en: "Name must contain at least 2 characters.",
    },
  ],
  [
    /^firstName (?:should not be empty|must be a string)$/i,
    {
      es: "El nombre es obligatorio.",
      en: "Name is required.",
    },
  ],
  [
    /^lastName must be longer than or equal to 2 characters$/i,
    {
      es: "El apellido debe tener al menos 2 caracteres.",
      en: "Last name must contain at least 2 characters.",
    },
  ],
  [
    /^lastName (?:should not be empty|must be a string)$/i,
    {
      es: "El apellido es obligatorio.",
      en: "Last name is required.",
    },
  ],
  [
    /^title (?:should not be empty|must be a string|must be longer than or equal to 1 characters)$/i,
    {
      es: "El título es obligatorio.",
      en: "Title is required.",
    },
  ],
  [
    /^name (?:should not be empty|must be a string|must be longer than or equal to 1 characters)$/i,
    {
      es: "El nombre es obligatorio.",
      en: "Name is required.",
    },
  ],
  [
    /^tag (?:should not be empty|must be a string|must be longer than or equal to 1 characters)$/i,
    {
      es: "La identificación es obligatoria.",
      en: "Identification is required.",
    },
  ],
  [
    /^capacity must not be less than 1$/i,
    {
      es: "La capacidad debe ser al menos 1.",
      en: "Capacity must be at least 1.",
    },
  ],
  [
    /^size must not be less than 0$/i,
    {
      es: "El tamaño no puede ser negativo.",
      en: "Size cannot be negative.",
    },
  ],
];

function translateDynamicPattern(
  text: string,
  locale: string,
  lookup: (s: string) => string,
): string | null {
  for (const [pattern, translations] of CLASS_VALIDATOR_MAP) {
    if (pattern.test(text)) {
      return locale === "en" ? translations.en : translations.es;
    }
  }

  if (locale !== "en") return null;

  let m: RegExpMatchArray | null;

  if (
    text.match(
      /^No se pudo conectar con el servidor\. Inicia el backend en (.+)\.$/,
    )
  ) {
    return "Could not reach the server. Please try again in a moment.";
  }
  if (
    (m = text.match(
      /^El corral ["“](.+)["”] está lleno \((\d+)\/(\d+) animales\)\.?$/,
    ))
  ) {
    return `Corral "${m[1]}" is full (${m[2]}/${m[3]} animals).`;
  }
  if ((m = text.match(/^El corral ["“](.+)["”] está lleno\.?$/))) {
    return `Corral "${m[1]}" is full`;
  }
  if ((m = text.match(/^Corral ["“](.+)["”] no existe\.?$/))) {
    return `Corral "${m[1]}" does not exist`;
  }
  if (
    (m = text.match(
      /^¿Dar de baja al animal (.+)\? El registro se conservará con estado inactivo\.$/,
    ))
  ) {
    return `Deactivate animal ${m[1]}? The record will be kept as inactive.`;
  }
  if ((m = text.match(/^¿Desactivar el corral [“"](.+)[”"]\?$/))) {
    return `Deactivate corral “${m[1]}”?`;
  }
  if ((m = text.match(/^¿Eliminar el reporte [“"](.+)[”"]\?$/))) {
    return `Delete report “${m[1]}”?`;
  }
  if (
    (m = text.match(
      /^La capacidad no puede ser menor a los (\d+) animales que ya están en el corral\. Mueve animales a otro corral antes de reducirla\.$/,
    ))
  ) {
    return `Capacity cannot be less than the ${m[1]} animals already in this corral. Move animals to another corral before reducing it.`;
  }
  if (
    (m = text.match(
      /^No puedes reducir la capacidad a (\d+): el corral tiene (\d+) animales asignados\. Muévelos antes\.$/,
    ))
  ) {
    return `Cannot reduce capacity to ${m[1]}: the corral has ${m[2]} assigned animals. Move them first.`;
  }
  if (
    (m = text.match(
      /^El corral de destino solo tiene (\d+) espacios libres\.?$/,
    ))
  ) {
    return `The destination corral only has ${m[1]} available spaces.`;
  }
  if (
    (m = text.match(
      /^(\d+) (?:animal trasladado|animales trasladados) a (.+)\.$/,
    ))
  ) {
    return `${m[1]} ${m[1] === "1" ? "animal moved" : "animals moved"} to ${lookup(m[2])}.`;
  }
  if ((m = text.match(/^Confirmar traslado \((\d+)\)$/))) {
    return `Confirm transfer (${m[1]})`;
  }
  if ((m = text.match(/^(\d+) animales · (\d+) libres$/))) {
    return `${m[1]} animals · ${m[2]} available`;
  }
  if ((m = text.match(/^(\d+) animales · Lleno$/))) {
    return `${m[1]} animals · Full`;
  }
  if ((m = text.match(/^Opciones de (.+)$/))) {
    return `Options for ${m[1]}`;
  }
  if ((m = text.match(/^Activar (.+)$/))) {
    return `Enable ${lookup(m[1])}`;
  }
  if ((m = text.match(/^Completar: (.+)$/))) {
    return `Complete: ${m[1]}`;
  }
  if ((m = text.match(/^Peso de (.+) en kilogramos$/))) {
    return `Weight of ${m[1]} in kilograms`;
  }
  if ((m = text.match(/^Mis tareas: (\d+) pendientes$/))) {
    return `My tasks: ${m[1]} pending`;
  }
  if ((m = text.match(/^(\d+) mensajes restantes este mes$/))) {
    return `${m[1]} messages remaining this month`;
  }
  if ((m = text.match(/^Hasta ([\d.,]+) (animales|usuarios|corrales)$/))) {
    return `Up to ${m[1]} ${lookup(m[2])}`;
  }
  if ((m = text.match(/^1 (animal|usuario|corral)$/))) {
    return `1 ${lookup(m[1])}`;
  }
  if ((m = text.match(/^Asistente IA: ([\d.,]+) mensajes\/mes$/))) {
    return `AI Assistant: ${m[1]} messages/month`;
  }
  if ((m = text.match(/^Elegir (.+)$/))) {
    return `Choose ${lookup(m[1])}`;
  }
  if ((m = text.match(/^Cambiar a (.+)$/))) {
    return `Switch to ${lookup(m[1])}`;
  }
  if ((m = text.match(/^¡Listo! Tu plan (.+) está activo\.$/))) {
    return `All set! Your ${lookup(m[1].trim())} plan is active.`;
  }
  if (
    (m = text.match(
      /^Tu suscripción (mensual|anual) se cancelará el (.+)\. Después pasarás al plan Esencial\.$/,
    ))
  ) {
    return `Your ${lookup(m[1])} subscription will be cancelled on ${m[2]}. After that, you will switch to the Essential plan.`;
  }
  if (
    (m = text.match(
      /^Suscripción (mensual|anual)(?:, se renueva el (.+))?\.$/,
    ))
  ) {
    const period = lookup(m[1]);
    const cap = period.charAt(0).toUpperCase() + period.slice(1);
    return `${cap} subscription${m[2] ? `, renews on ${m[2]}` : ""}.`;
  }
  if (
    (m = text.match(
      /^Tu plan (.+) permite (.+)\. Mejora tu plan en Suscripción para agregar más\.$/,
    ))
  ) {
    return `Your ${lookup(m[1])} plan allows ${lookup(m[2])}. Upgrade your plan in Subscription to add more.`;
  }
  if ((m = text.match(/^Tu plan (.+) no incluye (.+?)\.(.*)$/))) {
    const tail = m[3]?.trim() ? ` ${lookup(m[3].trim())}` : "";
    return `Your ${lookup(m[1])} plan does not include ${lookup(m[2])}.${tail}`;
  }
  if (
    (m = text.match(
      /^Alcanzaste el límite de (\d+) mensajes del asistente IA de tu plan (.+) este mes\.$/,
    ))
  ) {
    return `You reached the limit of ${m[1]} AI assistant messages for your ${lookup(m[2])} plan this month.`;
  }
  if ((m = text.match(/^Disponible desde el plan (.+)\.$/))) {
    return `Available starting on the ${lookup(m[1])} plan.`;
  }
  if ((m = text.match(/^Ya existe un animal con la identificación (.+)$/))) {
    return `An animal with identification ${m[1]} already exists`;
  }
  if (
    (m = text.match(
      /^La caravana debe tener entre 1 y (\d+) caracteres y un formato válido$/,
    ))
  ) {
    return `Ear tag must be between 1 and ${m[1]} characters and have a valid format`;
  }
  if (
    (m = text.match(
      /^(Sexo inválido|Categoría inválida|Raza inválida|Color inválido|Estado inválido): "(.+)"$/,
    ))
  ) {
    const map: Record<string, string> = {
      "Sexo inválido": "Invalid sex",
      "Categoría inválida": "Invalid category",
      "Raza inválida": "Invalid breed",
      "Color inválido": "Invalid color",
      "Estado inválido": "Invalid status",
    };
    return `${map[m[1]] ?? m[1]}: "${m[2]}"`;
  }
  if ((m = text.match(/^Padre: (.+)$/))) {
    return `Sire: ${m[1]}`;
  }
  if ((m = text.match(/^(Tacto rectal|Ecografía): (Preñada|Vacía)$/))) {
    return `${lookup(m[1])}: ${lookup(m[2])}`;
  }
  if ((m = text.match(/^(\d+) ternero\(s\) registrado\(s\)$/))) {
    return `${m[1]} ${m[1] === "1" ? "recorded calf" : "recorded calves"}`;
  }
  if ((m = text.match(/^Consultando datos \((.+)\)…$/))) {
    return `Querying data (${m[1]})…`;
  }
  if ((m = text.match(/^Se generaron (\d+) animales correctamente\.$/))) {
    return `${m[1]} ${m[1] === "1" ? "animal generated" : "animals generated"} successfully.`;
  }
  if ((m = text.match(/^Se importaron (\d+) animales correctamente\.$/))) {
    return `${m[1]} ${m[1] === "1" ? "animal imported" : "animals imported"} successfully.`;
  }
  if ((m = text.match(/^No existe el precio (.+) en Stripe$/))) {
    return `Price ${m[1]} does not exist in Stripe`;
  }
  if ((m = text.match(/^Caravana repetida en las filas (.+)$/))) {
    return `Duplicate ear tag in rows ${m[1]}`;
  }
  if (
    (m = text.match(
      /^Mantendrás tu plan (.+) activo hasta el (.+)\. Después pasarás automáticamente al plan gratuito Esencial y no se realizarán nuevos cobros\.$/,
    ))
  ) {
    return `You will keep your ${lookup(m[1])} plan active until ${m[2]}. After that, you will automatically switch to the free Essential plan and no further charges will be made.`;
  }

  return null;
}

export function useT() {
  const translate = useTranslations();
  const locale = useLocale();

  return useCallback(
    (value: string | null | undefined): string => {
      const text = value ?? "";
      if (!text) return "";

      const translateSingle = (segment: string): string => {
        const key = Object.hasOwn(messageKeys, segment)
          ? messageKeys[segment]
          : undefined;
        if (key) return translate(key);

        const dynamic = translateDynamicPattern(
          segment,
          locale,
          translateSingle,
        );
        if (dynamic !== null) return dynamic;

        return segment;
      };

      const directKey = Object.hasOwn(messageKeys, text)
        ? messageKeys[text]
        : undefined;
      if (directKey) return translate(directKey);

      const dynamicWhole = translateDynamicPattern(
        text,
        locale,
        translateSingle,
      );
      if (dynamicWhole !== null) return dynamicWhole;

      if (text.includes(", ")) {
        const parts = text.split(", ");
        const translatedParts = parts.map(translateSingle);
        if (translatedParts.some((p, i) => p !== parts[i])) {
          return translatedParts.join(", ");
        }
      }

      return text;
    },
    [translate, locale],
  );
}

export function T({ text }: { text: string }) {
  const translate = useT();
  return translate(text);
}
