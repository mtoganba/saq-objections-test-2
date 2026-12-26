import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { initialState } from "../../../api/objectionsRepository";
import { addRecommendationExample } from "../services/kvgaExamples";
import { registeredRecommendationDocumentNumber } from "../services/registeredRecommendationDocuments";
import { recommendationHistory } from "../services/recommendationHistory";
import {
  recommendationNumber,
  signatureMark,
  subjectExecutionLetter,
} from "../services/recommendationLetters";
import { readTemplate } from "../services/recommendationWord";
import {
  initialSubjectExecution,
  subjectCabinetRequisites,
  submitSubjectExecution,
} from "../services/subjectExecution";

const data = {
  result: "Другое",
  text: "Рекомендация исполнена.\nПодтверждение приложено.",
  position: "Директор",
  signer: "Ахметов А. Е.",
  files: [{ name: "акт.txt", dataUrl: "data:text/plain;base64,YQ==" }],
};

function example() {
  const state = addRecommendationExample(initialState(), "dvga");
  const r = state.recommendations.at(-1)!;
  r.recipientRole = "subject";
  r.recipient = "Объект";
  r.status = "sent";
  delete r.routing;
  return { state, id: r.id };
}
const find = (s: ReturnType<typeof example>["state"], id: string) => {
  const r = s.recommendations.find((x) => x.id === id)!;
  return { r, c: s.cases.find((x) => x.id === r.caseId)! };
};

test("Ответ объекта регистрируется и виден с печатной формой обеим сторонам", () => {
  const { state, id } = example();
  const next = submitSubjectExecution(state, id, "subject", data);
  const { r, c } = find(next, id);
  const number = recommendationNumber(r) + "-О";
  assert.equal(r.status, "answered");
  for (const role of ["subject", "work"] as const) {
    const row = recommendationHistory(
      r,
      role,
      r.activity!,
      c.documents,
      r.letter,
    ).find((e) => e.type === "response")!;
    assert.equal(row.letter?.kind, "execution");
    assert.equal(row.letter?.signer, data.signer);
    assert.equal(row.letter?.signedAt, next.date);
    const cabinet = subjectCabinetRequisites(r, c);
    assert.ok(cabinet.org && cabinet.executor && cabinet.phone);
    assert.equal(row.letter?.position, `${data.position}, ${cabinet.org}`);
    assert.equal(row.letter?.executor, cabinet.executor);
    assert.equal(row.letter?.phone, cabinet.phone);
    assert.equal(row.files?.length, 1);
    assert.equal(registeredRecommendationDocumentNumber(r, row), number);
  }
  assert.equal(
    c.documents.filter((d) => d.kind === "recommendation-response").length,
    1,
  );
});

test("Доработка открывается с прошлым ответом, номер получает версию", () => {
  const { state, id } = example();
  const next = submitSubjectExecution(state, id, "subject", data);
  const { r, c } = find(next, id);
  r.status = "returned";
  assert.deepEqual(initialSubjectExecution(r, c, c.documents), data);
  const again = find(
    submitSubjectExecution(next, id, "subject", { ...data, text: "Доработано" }),
    id,
  ).r;
  assert.deepEqual(
    again.activity!.filter((e) => e.type === "response").map((e) => e.letter!.number),
    [recommendationNumber(r) + "-О", recommendationNumber(r) + "-О-2"],
  );
});

test("Чужой кабинет, повторная отправка и пустые реквизиты отклоняются", () => {
  const { state, id } = example();
  assert.throws(() => submitSubjectExecution(state, id, "subject2", data), /адресат/);
  for (const key of ["text", "result", "position", "signer"])
    assert.throws(() => submitSubjectExecution(state, id, "subject", { ...data, [key]: " " }));
  const next = submitSubjectExecution(state, id, "subject", data);
  assert.throws(() => submitSubjectExecution(next, id, "subject", data), /уже направлен/);
});

test("Реквизиты объекта попадают в бланк Word, общий с ДВГА", () => {
  const file = readFileSync(
    new URL("../../../../public/templates/execution.docx", import.meta.url),
  );
  const bytes = file.buffer.slice(
    file.byteOffset,
    file.byteOffset + file.byteLength,
  ) as ArrayBuffer;
  const { state, id } = example();
  const { r, c } = find(state, id);
  const cabinet = subjectCabinetRequisites(r, c);
  const xml = new TextDecoder().decode(
    readTemplate(bytes).render(subjectExecutionLetter(data, cabinet)),
  );
  for (const value of [data.position, data.signer, cabinet.org, cabinet.executor, cabinet.phone])
    assert.ok(xml.includes(value));
  assert.ok(!xml.includes("{{"));
  assert.ok(!xml.includes("Подписано ЭЦП"));

  const signed = find(submitSubjectExecution(state, id, "subject", data), id)
    .r.activity!.at(-1)!.letter!;
  const signedXml = new TextDecoder().decode(readTemplate(bytes).render(signed));
  assert.ok(signedXml.includes(signatureMark(signed)!));
});
