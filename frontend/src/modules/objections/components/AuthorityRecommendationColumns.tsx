import type { ReactNode } from "react";
import type { CaseRecommendation, Role } from "../../../types";
import { formatDate } from "../../../utils/dateFormat";
import { recommendationStatusTone } from "../recommendationPresentation";
import { executorName } from "../services/recommendationHistory";
import { recommendationStatuses } from "../services/recommendationStatuses";

/** Столбцы рекомендаций КВГА и ДВГА: одинаковы в реестре и в поручениях. */
export function AuthorityRecommendationHead({ children }: { children?: ReactNode }) {
  return (
    <tr>
      <th>Регистрационный номер</th>
      <th>Регистрационная дата направления</th>
      <th>Исполнитель</th>
      <th>Срок исполнения</th>
      <th>Внутренний статус</th>
      <th>Статус рекомендации</th>
      {children}
    </tr>
  );
}

export function AuthorityRecommendationCells({
  recommendation,
  role,
  actor,
  numberNote,
  dueNote,
}: {
  recommendation: CaseRecommendation;
  role: Role;
  actor?: string;
  numberNote?: ReactNode;
  dueNote?: ReactNode;
}) {
  const statuses = recommendationStatuses(recommendation, role, actor);
  const tone = recommendationStatusTone(recommendation.status);
  return (
    <>
      <td>
        {recommendation.letter?.number || recommendation.registrationNumber || "—"}
        {numberNote}
      </td>
      <td>{recommendation.sentAt ? formatDate(recommendation.sentAt) : "—"}</td>
      <td>{executorName(recommendation) || "Не назначен"}</td>
      <td>
        {formatDate(recommendation.revisionDueDate || recommendation.dueDate)}
        {dueNote}
      </td>
      <td>
        <span className={`badge ${tone}`}>{statuses.internal}</span>
      </td>
      <td>
        <span className={`badge ${tone}`}>{statuses.recommendation}</span>
      </td>
    </>
  );
}
