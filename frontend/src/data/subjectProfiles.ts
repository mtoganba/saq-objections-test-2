export const SUBJECT_2_PROFILE = {
  bin: "001002003004",
  identifierType: "БИН",
  orgTranslations: {
    ru: 'Товарищество с ограниченной ответственностью "Audit plus #1"',
    kk: "«Audit plus #1» жауапкершілігі шектеулі серіктестігі",
  },
} as const;

/**
 * Тестовые исполнители кабинетов объекта аудита.
 * В промышленной версии Ф.И.О. и телефон поступают из учётной записи SAQ.
 */
export const SUBJECT_EXECUTORS = {
  subject: { fullName: "Серикова Динара Маратовна", phone: "+7 700 000 00 01" },
  subject2: { fullName: "Омаров Ерлан Болатович", phone: "+7 700 000 00 02" },
} as const;
