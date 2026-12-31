import { useRef, useState } from "react";
import { Button, Modal, Notice } from "../../../components/ui";
import type {
  CaseDocument,
  CaseRecommendation,
  ObjectionCase,
} from "../../../types";
import { EXECUTION_RESULT_OPTIONS } from "../recommendationPresentation";
import { subjectExecutionLetter } from "../services/recommendationLetters";
import {
  checkSubjectExecution,
  initialSubjectExecution,
  subjectCabinetRequisites,
  type SubjectExecution,
} from "../services/subjectExecution";
import { readAttachment } from "./RecommendationPanel";
import { LetterPreview } from "./RecommendationPrint";
import { SaqAttachment } from "./SaqAttachment";

const requisites = [
  ["position", "Должность подписанта"],
  ["signer", "Ф.И.О. подписанта"],
] as const;

export function SubjectExecutionForm({
  item: r,
  caseItem,
  documents,
  submit,
  close,
}: {
  item: CaseRecommendation;
  caseItem?: ObjectionCase;
  documents: CaseDocument[];
  submit: (data: SubjectExecution) => void | Promise<void>;
  close: () => void;
}) {
  const [draft, setDraft] = useState(() =>
    initialSubjectExecution(r, caseItem, documents),
  );
  const [print, setPrint] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cabinet = subjectCabinetRequisites(r, caseItem);
  const input = useRef<HTMLInputElement>(null);
  const patch = (change: Partial<SubjectExecution>) => {
    setError("");
    setDraft((prev) => ({ ...prev, ...change }));
  };
  async function attach(files: File[]) {
    setBusy(true);
    try {
      const added = await Promise.all(files.map(readAttachment));
      patch({ files: [...draft.files, ...added] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось добавить файл.");
    } finally {
      setBusy(false);
    }
  }
  function prepare() {
    try {
      checkSubjectExecution(draft, cabinet.org);
      setError("");
      setPrint(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Проверьте данные ответа.");
    }
  }
  async function sign() {
    setBusy(true);
    setError("");
    try {
      await submit(draft);
      close();
    } catch (e) {
      setPrint(false);
      setError(e instanceof Error ? e.message : "Не удалось направить ответ.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      wide
      title="Исполнение рекомендации"
      onClose={() => !busy && close()}
    >
      <div className="request-modal-tabs" role="tablist">
        {["Электронная форма", "Печатная форма"].map((label, i) => (
          <button
            role="tab"
            type="button"
            key={label}
            aria-selected={print === !!i}
            className={print === !!i ? "active" : ""}
            onClick={() => setPrint(!!i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="saq-reply">
        {r.status === "returned" && r.returnReason && (
          <Notice tone="amber">{r.returnReason}</Notice>
        )}
        {print ? (
          <>
            <LetterPreview letter={subjectExecutionLetter(draft, cabinet)} />
            <Notice>
              Подписание ЭЦП имитируется. Подписанный ответ с приложениями
              поступит в ДАВГА.
            </Notice>
          </>
        ) : (
          <fieldset disabled={busy}>
            <label className="field">
              <span>
                Результат исполнения <span className="required">*</span>
              </span>
              <select
                value={draft.result}
                onChange={(e) => patch({ result: e.target.value })}
              >
                <option value="">Выберите результат</option>
                {EXECUTION_RESULT_OPTIONS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>
                Ответ <span className="required">*</span>
              </span>
              <textarea
                rows={6}
                value={draft.text}
                onChange={(e) => patch({ text: e.target.value })}
              />
            </label>
            <div>
              <input
                type="file"
                multiple
                hidden
                ref={input}
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.txt"
                onChange={(e) => {
                  const files = Array.from(e.currentTarget.files || []);
                  e.currentTarget.value = "";
                  void attach(files);
                }}
              />
              <Button onClick={() => input.current?.click()}>
                Прикрепить файлы
              </Button>{" "}
              <small className="muted">До 2 МБ каждый</small>
              {draft.files.map((file, i) => (
                <SaqAttachment
                  key={i}
                  name={file.name}
                  source={file.dataUrl}
                  remove={() =>
                    patch({ files: draft.files.filter((_, j) => i !== j) })
                  }
                />
              ))}
            </div>
            <div className="form-grid">
              {requisites.map(([key, label]) => (
                <label className="field" key={key}>
                  <span>
                    {label} <span className="required">*</span>
                  </span>
                  <input
                    type="text"
                    value={draft[key]}
                    onChange={(e) => patch({ [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
      </div>
      <div className="dialog-actions">
        <Button disabled={busy} onClick={close}>
          Отмена
        </Button>
        <Button primary disabled={busy} onClick={print ? sign : prepare}>
          {print ? "Подписать и направить" : "Перейти к подписанию"}
        </Button>
      </div>
    </Modal>
  );
}
