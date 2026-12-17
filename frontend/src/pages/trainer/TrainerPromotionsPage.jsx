import { useMemo, useState } from "react";
import DaLayout from "../../components/DaLayout";
import { MOCK_PROMOTIONS, MOCK_USERS } from "../../services/mocks";

export default function TrainerPromotionsPage() {
  const [search, setSearch] = useState("");

  const promotionsWithStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return MOCK_PROMOTIONS.map((promo) => {
      const students = MOCK_USERS.filter(
        (u) => u.role === "student" && u.promotionId === promo.id
      );
      return { ...promo, students };
    }).filter((promo) => {
      if (!query) return true;
      const inPromoName = promo.name.toLowerCase().includes(query);
      const inStudents = promo.students.some((s) =>
        `${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(query)
      );
      return inPromoName || inStudents;
    });
  }, [search]);

  return (
    <DaLayout
      title="PROMOTIONS"
      subtitle="Consulte tes promotions et la liste des étudiants associés."
    >
      <div style={{ marginBottom: 24 }}>
        <label
          htmlFor="promo-search"
          style={{
            display: "block",
            fontSize: "0.9rem",
            marginBottom: 8,
            color: "#1e2e3a",
          }}
        >
          Rechercher une promotion ou un étudiant
        </label>
        <input
          id="promo-search"
          type="text"
          className="da-input"
          placeholder="Ex. B3 Informatique, Léa Martin"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div style={{ display: "grid", gap: 18 }}>
        {promotionsWithStudents.length === 0 ? (
          <p style={{ color: "#5c7a8e" }}>Aucune promotion trouvée.</p>
        ) : (
          promotionsWithStudents.map((promo) => (
            <section
              key={promo.id}
              style={{
                border: "1px solid #2e4352",
                borderRadius: 16,
                padding: "20px 24px",
                background: "#ffffff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                  flexWrap: "wrap",
                  gap: 8,
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: "1.15rem",
                    color: "#1e2e3a",
                  }}
                >
                  {promo.name}
                </h2>
                <span
                  className="da-btn"
                  style={{
                    fontSize: "0.8rem",
                    padding: "4px 14px",
                    cursor: "default",
                  }}
                >
                  {promo.students.length} étudiant
                  {promo.students.length > 1 ? "s" : ""}
                </span>
              </div>

              {promo.students.length === 0 ? (
                <p style={{ margin: 0, color: "#5c7a8e", fontSize: "0.9rem" }}>
                  Aucun étudiant dans cette promotion.
                </p>
              ) : (
                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    display: "grid",
                    gap: 8,
                  }}
                >
                  {promo.students.map((student) => (
                    <li
                      key={student.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: "#f4f7f9",
                        fontSize: "0.92rem",
                        color: "#1e2e3a",
                      }}
                    >
                      <span style={{ fontWeight: 500 }}>
                        {student.firstName} {student.lastName}
                      </span>
                      <span style={{ color: "#5c7a8e", fontSize: "0.85rem" }}>
                        {student.email}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))
        )}
      </div>
    </DaLayout>
  );
}