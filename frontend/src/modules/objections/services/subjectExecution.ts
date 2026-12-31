import { ROLES } from "../../../data/constants";
import { SUBJECT_EXECUTORS } from "../../../data/subjectProfiles";
import type {
  CaseDocument,
  CaseRecommendation,
  DemoState,
  ObjectionCase,
  Role,
} from "../../../types";
import { recommendationRecipientRole } from "../recommendationPresentation";
import {
  recommendationAddressee,
  recommendationNumber,
  subjectExecutionLetter,
} from "./recommendationLetters";
import { notifyDavgaRecommendationResponse } from "./recommendationRoute";
import { isSubjectRole } from "./saqCabinets";

export type SubjectExecution = {
  result: string;
  text: string;
  position: string;
  signer: string;
  files: { name: string; dataUrl: string }[];
};

export function isSubjectRecommendation(r: CaseRecommendation) {
  const role = recommendationRecipientRole(r);
  return r.channel !== "external" && !!role && isSubjectRole(role);
}

/** Реквизиты, которые объект не вводит: они известны из его кабинета. */
export function subjectCabinetRequisites(
  r: CaseRecommendation,
  c: ObjectionCase | undefined,
) {
  const { fullName, phone } =
    SUBJECT_EXECUTORS[
      recommendationRecipientRole(r) === "subject2" ? "subject2" : "subject"
    ];
  return {
    org: c ? recommendationAddressee(c, "subject") : "",
    executor: fullName,
    phone,
  };
}

/** Организация подставляется в письмо сама, поэтому в поле остаётся только должность. */
function positionOnly(position: string, org: string) {
  const value = position.trim();
  return org && value.endsWith(org)
    ? value.slice(0, -org.length).replace(/[\s,]+$/, "")
    : value;
}

/** При доработке форма открывается с прошлым ответом, как в кабинете ДВГА. */
export function initialSubjectExecution(
  r: CaseRecommendation,
  c: ObjectionCase | undefined,
  documents: CaseDocument[],
): SubjectExecution {
  const previous = r.activity?.filter((e) => e.type === "response").at(-1);
  if (previous)
    return {
      result: previous.executionResult || r.executionResult || "",
      text: previous.text,
      position: positionOnly(
        previous.letter?.position || "",
        subjectCabinetRequisites(r, c).org,
      ),
      signer: previous.letter?.signer || "",
      files: documents
        .filter(
          (d) =>
            d.recommendationId === r.id &&
            d.recommendationActivityId === previous.id &&
            d.kind === "recommendation-response-attachment" &&
            d.dataUrl,
        )
        .map((d) => ({ name: d.filename || d.name, dataUrl: d.dataUrl! })),
    };
  // Подписант обращения известен, только если его подавал сам объект аудита.
  const objectBin = c?.agendaDetails?.auditObjectBin?.replace(/\D/g, "");
  const appeal =
    c && (!objectBin || objectBin === c.bin.replace(/\D/g, ""))
      ? c.subjectAppeal?.draft
      : undefined;
  return {
    result: "",
    text: "",
    position: appeal?.signerPosition || "",
    signer: appeal?.signerName || "",
    files: [],
  };
}

/** Подписывается только полностью заполненная печатная форма. */
export function checkSubjectExecution(data: SubjectExecution, org: string) {
  if (!data.result.trim() || !data.text.trim())
    throw Error("Укажите результат исполнения и заполните ответ.");
  if (!positionOnly(data.position, org) || !data.signer.trim())
    throw Error("Укажите должность и Ф.И.О. подписанта.");
}

/** Объект подписывает печатную форму ЭЦП, и она сразу поступает в ДАВГА. */
export function submitSubjectExecution(
  state: DemoState,
  id: string,
  role: Role,
  data: SubjectExecution,
) {
  const s = structuredClone(state);
  const r = s.recommendations.find((item) => item.id === id);
  if (!r || !isSubjectRecommendation(r)) throw Error("Рекомендация не найдена");
  const recipientRole = recommendationRecipientRole(r)!;
  if (role !== "demo-superuser" && role !== recipientRole)
    throw Error("Ответ может направить только адресат рекомендации");
  if (!["sent", "returned"].includes(r.status))
    throw Error("Ответ по этой рекомендации уже направлен");
  const c = s.cases.find((item) => item.id === r.caseId);
  if (!c) throw Error("Обращение не найдено");
  const cabinet = subjectCabinetRequisites(r, c);
  checkSubjectExecution(data, cabinet.org);
  const position = positionOnly(data.position, cabinet.org);

  r.answer = data.text.trim();
  r.executionResult = data.result;
  r.status = "answered";
  r.answeredAt = s.date;
  r.revisionDueDate = undefined;
  r.responseVersion = (r.responseVersion || 0) + 1;
  const letter = {
    ...subjectExecutionLetter({ ...data, position }, cabinet),
    date: s.date,
    signedAt: s.date,
    number:
      recommendationNumber(r) +
      "-О" +
      (r.responseVersion > 1 ? "-" + r.responseVersion : ""),
  };
  const activityId = `${r.id}-response-${r.responseVersion}`;
  (r.activity ??= []).push({
    id: activityId,
    date: s.date,
    actor: ROLES[recipientRole],
    type: "response",
    title:
      r.responseVersion > 1
        ? `Повторное исполнение № ${r.responseVersion}`
        : "Исполнение рекомендации направлено",
    text: r.answer,
    executionResult: r.executionResult,
    letter,
  });
  const link = {
    author: ROLES[recipientRole],
    date: s.date,
    recommendationId: r.id,
    recommendationActivityId: activityId,
  };
  c.documents.push(
    {
      ...link,
      kind: "recommendation-response",
      name: "Ответ об исполнении № " + letter.number,
      text: r.answer,
    },
    ...data.files.map((file) => ({
      ...link,
      kind: "recommendation-response-attachment",
      name: file.name,
      filename: file.name,
      text: "Вложение к ответу на рекомендацию",
      dataUrl: file.dataUrl,
    })),
  );
  c.history.push({
    date: s.date,
    actor: ROLES[recipientRole],
    title: "Направлен ответ на рекомендацию",
    text: r.executionResult.replace(/\.$/, "") + ". Подписано ЭЦП: " + letter.signer,
  });
  notifyDavgaRecommendationResponse(s, r);
  return s;
}
