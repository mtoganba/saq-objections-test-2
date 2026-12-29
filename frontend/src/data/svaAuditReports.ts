import type { SubjectAuditReport } from "../types";

/**
 * Заглушка аудиторских отчётов модуля СВА.
 * В рабочей системе отчёты поступают из API модуля СВА.
 */
export const SVA_AUDIT_REPORTS: readonly SubjectAuditReport[] = [
  {
    sourceModule: "СВА",
    sourceCaseId: "sva-report-12-2026",
    number: "12-СВА",
    date: "2026-09-02",
    received: "2026-09-04",
    signedReportPresentedAt: "2026-09-04",
    org: "ГУ «Тестовый центр цифровых услуг»",
    orgTranslations: {
      ru: "ГУ «Тестовый центр цифровых услуг»",
      kk: "«Цифрлық қызметтердің тест орталығы» ММ",
    },
    bin: "000000000002",
    identifierType: "БИН",
    address: "г. Алматы, ул. Тестовая, 5",
    addressTranslations: {
      ru: "г. Алматы, ул. Тестовая, 5",
      kk: "Алматы қ., Тест к-сі, 5",
    },
    issuer: "ДВГА по г. Алматы",
    points: [
      {
        number: "1",
        ru: { name: "Использование бюджетных средств", answer: "Тестовое нарушение: расходы подтверждены не полностью." },
        kk: { name: "Бюджет қаражатын пайдалану", answer: "Тест бұзушылығы: шығыстар толық расталмаған." },
      },
      {
        number: "2",
        ru: { name: "Учёт активов", answer: "Тестовое нарушение: инвентаризация проведена с опозданием." },
        kk: { name: "Активтерді есепке алу", answer: "Тест бұзушылығы: түгендеу кешіктіріліп жүргізілген." },
      },
    ].map(({ number, ru, kk }) => ({
      id: `sva-test-question-${number}`,
      number,
      title: ru.name,
      titleRu: ru.name,
      titleKk: kk.name,
      finding: "",
      amount: 0,
      auditProgramResult: { number, ...ru, language: "ru" as const, translations: { kk } },
    })),
  },
];
