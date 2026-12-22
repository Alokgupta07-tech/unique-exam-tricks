import { day, plan } from "./core.js";
export function initial(demo) {
  const profile = {
    name: demo ? "Aarav" : "",
    exam: demo ? "JEE Main" : "",
    date: day(45),
    minutes: 90,
    subjects: demo ? "Physics, Chemistry, Mathematics" : "",
    weak: demo ? "Electrostatics" : "",
    language: "English",
  };
  if (!demo) return { profile, tasks: [], packs: [], history: [], scores: [] };
  const tasks = plan(profile).filter((t) => t.date !== day());
  ["Electrostatics", "Chemical bonding", "Integral calculus"].forEach(
    (topic, i) =>
      tasks.push({
        topic,
        minutes: [30, 35, 25][i],
        action: ["Review concepts", "Solve questions", "Quick revision"][i],
        date: day(),
        done: !i,
      }),
  );
  [45, 75, 60, 90, 50, 80].forEach((minutes, i) =>
    tasks.push({
      date: day(i - 6),
      minutes,
      topic: "Practice set",
      action: "Mixed review",
      done: true,
    }),
  );
  return {
    profile,
    tasks,
    history: [],
    scores: [],
    packs: [
      {
        title: "Electrostatics essentials",
        date: day(),
        coverage:
          "Sample lesson · two concepts. No external material was used.",
        patterns:
          "Practice applying the inverse-square law and distinguishing electric field from force.\n\n2 marks · What happens when the separation triples?\nForce drops to one ninth because F is proportional to 1/r².",
        sections: [
          {
            topic: "Coulomb’s law",
            source: "Example 01",
            detail:
              "The force between two stationary point charges in vacuum has magnitude F = k |q₁q₂| / r², where k ≈ 8.99 × 10⁹ N m²/C². It acts along the line joining the charges. Like signs repel and unlike signs attract.\n\nFor two 1 μC charges 0.1 m apart, F ≈ 0.899 N. Convert μC to C before squaring or multiplying.",
            revision:
              "F ∝ 1/r². Double r → one quarter of the force. Check signs for direction.",
          },
          {
            topic: "Electric field",
            source: "Example 02",
            detail:
              "The electric field is force per unit positive test charge. E = F/q in N/C. Fields add as vectors. At the midpoint between equal positive charges, their fields have equal magnitudes and opposite directions, so the net field is zero.",
            revision:
              "E = F/q. Add fields as vectors. A negative charge feels force opposite to E.",
          },
        ],
        quiz: [
          {
            question:
              "Separation doubles and both charges double. What happens to the force magnitude?",
            options: ["Halves", "Stays the same", "Doubles", "Quadruples"],
            answer: 1,
            explanation:
              "The numerator and denominator both increase by a factor of four.",
          },
          {
            question:
              "What is the net field halfway between identical positive charges?",
            options: ["Zero", "Infinite", "Twice one field", "Half one field"],
            answer: 0,
            explanation: "Equal and opposite fields cancel at the midpoint.",
          },
        ],
      },
    ],
  };
}
