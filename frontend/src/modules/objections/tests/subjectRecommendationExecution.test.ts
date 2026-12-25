import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { initialState } from "../../../api/objectionsRepository";
import { addRecommendationExample } from "../services/kvgaExamples";
import { registeredRecommendationDocumentNumber } from "../services/registeredRecommendationDocuments";
import { recommendationHistory } from "../services/recommendationHistory";
import {
  recommendationNumber,
  subjectExecutionLetter,
} from "../services/recommendationLetters";
import { readTemplate } from "../services/recommendationWord";
import {
  initialSubjectExecution,
  submitSubjectExecution,
} from "../services/subjectExecution";

const data = {
  result: "Другое",
  text: "Рекомендация исполнена.\nПодтверждение приложено.",
  position: "Директор, ТОО «Тест»",
  signer: "Ахметов А. Е.",
  executor: "Серикова Д. М.",
  phone: "+7 700 000 00 00",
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
  for (const key of ["text", "result", "position", "signer", "executor"])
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
  const xml = new TextDecoder().decode(
    readTemplate(bytes).render(subjectExecutionLetter(data)),
  );
  for (const value of [data.position, data.signer, data.executor, data.phone])
    assert.ok(xml.includes(value));
  assert.ok(!xml.includes("{{"));
});
