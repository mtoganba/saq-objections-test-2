import { Button, Notice, PageHeading } from "../../../components/ui";
import { formatDate } from "../../../utils/dateFormat";
import type { CaseRecommendation, Role } from "../../../types";
import {
  AuthorityRecommendationCells,
  AuthorityRecommendationHead,
} from "../components/AuthorityRecommendationColumns";
import type { assignmentsFor } from "../services/kvga";

export default function AuthorityAssignments({
  rows,
  date,
  open,
  openRecommendation,
  recommendations,
  role,
  actor,
}: {
  rows: (ReturnType<typeof assignmentsFor>[number] & {
    recommendationId?: string;
  })[];
  openRecommendation: (id: string) => void;
  recommendations: CaseRecommendation[];
  role: Role;
  actor?: string;
  date: string;
  open: (caseId: string, requestId: string) => void;
}) {
  const requestRows = rows.filter((row) => !row.recommendationId);
  const recommendationRows = rows.flatMap((row) => {
    const recommendation = recommendations.find(
      (item) => item.id === row.recommendationId,
    );
    return recommendation ? [{ row, recommendation }] : [];
  });
  const overdue = (due?: string) =>
    due && date > due ? <span className="badge red">Просрочено</span> : null;
  return (
    <>
      <PageHeading
        title="Поручения"
        subtitle="Запросы и рекомендации, по которым требуется ваше действие"
      />
      {!rows.length ? (
        <Notice>Нет поручений, ожидающих исполнения.</Notice>
      ) : (
        <>
          {recommendationRows.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>Рекомендации</h2>
              </div>
              <div className="table-wrap">
                <table className="registry-table recommendations-registry-table rec-table-authority rec-table-assignments">
                  <thead>
                    <AuthorityRecommendationHead>
                      <th aria-label="Действия" />
                    </AuthorityRecommendationHead>
                  </thead>
                  <tbody>
                    {recommendationRows.map(({ row, recommendation }) => (
                      <tr key={JSON.stringify([recommendation.id, row.label])}>
                        <AuthorityRecommendationCells
                          recommendation={recommendation}
                          role={role}
                          actor={actor}
                          numberNote={
                            <>
                              <small className="subline">{row.label}</small>
                              {row.reason && (
                                <small className="subline">{row.reason}</small>
                              )}
                            </>
                          }
                          dueNote={overdue(row.due)}
                        />
                        <td>
                          <Button
                            primary
                            onClick={() => openRecommendation(recommendation.id)}
                          >
                            Открыть
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {requestRows.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>Запросы</h2>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>№ обращения</th>
                      <th>№ документа</th>
                      <th>Поручение</th>
                      <th>Исполнить до</th>
                      <th aria-label="Действия" />
                    </tr>
                  </thead>
                  <tbody>
                    {requestRows.map((row) => (
                      <tr key={JSON.stringify([row.caseId, row.requestId])}>
                        <td>{row.appeal}</td>
                        <td>
                          {row.number}
                          <div className="muted">{row.requestType}</div>
                        </td>
                        <td>
                          <strong>{row.label}</strong>
                          {row.reason && <div className="muted">{row.reason}</div>}
                        </td>
                        <td>
                          {row.due ? formatDate(row.due) : "—"} {overdue(row.due)}
                        </td>
                        <td>
                          <Button
                            primary
                            onClick={() => open(row.caseId, row.requestId)}
                          >
                            Открыть
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
