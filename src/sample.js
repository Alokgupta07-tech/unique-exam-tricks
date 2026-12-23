import { day, plan } from "./core.js";
export function initial(demo) {
  const profile = {
    name: demo ? "Alok" : "",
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

export function hindiSample(date) {
  return {
    language: "Hindi",
    date,
    title: "स्थिर वैद्युतिकी के मूल सिद्धांत",
    coverage:
      "नमूना पाठ · दो अवधारणाएँ। किसी बाहरी सामग्री का उपयोग नहीं किया गया है।",
    patterns:
      "अभ्यास के लिए कूलॉम का नियम और विद्युत क्षेत्र व बल में अंतर समझें।\n\n2 अंक · आवेशों के बीच की दूरी तीन गुनी करने पर बल कितना होगा?\nबल पहले का नौवाँ भाग होगा क्योंकि F ∝ 1/r²।",
    sections: [
      {
        topic: "कूलॉम का नियम",
        source: "उदाहरण 1",
        detail:
          "निर्वात में दो स्थिर बिंदु आवेशों के बीच बल का परिमाण F = k |q₁q₂| / r² है। यहाँ k ≈ 8.99 × 10⁹ N m²/C² है। बल दोनों आवेशों को जोड़ने वाली रेखा के अनुदिश लगता है। समान चिह्न वाले आवेश एक दूसरे को प्रतिकर्षित करते हैं और विपरीत चिह्न वाले आकर्षित करते हैं।\n\nयदि दोनों आवेश 1 μC के हैं और दूरी 0.1 m है, तो F ≈ 0.899 N होगा। गणना से पहले μC को C में बदलें।",
        revision:
          "F ∝ 1/r²। दूरी दोगुनी करने पर बल एक चौथाई रह जाता है। दिशा के लिए आवेशों के चिह्न देखें।",
      },
      {
        topic: "विद्युत क्षेत्र",
        source: "उदाहरण 2",
        detail:
          "प्रति इकाई धनात्मक परीक्षण आवेश पर लगने वाला बल विद्युत क्षेत्र कहलाता है। E = F/q की इकाई N/C है। विद्युत क्षेत्रों को सदिशों की तरह जोड़ते हैं। दो समान धनात्मक आवेशों के मध्यबिंदु पर दोनों क्षेत्रों के परिमाण बराबर और दिशाएँ विपरीत होती हैं। इसलिए कुल क्षेत्र शून्य होता है।",
        revision:
          "E = F/q। ऋणात्मक आवेश पर बल की दिशा विद्युत क्षेत्र के विपरीत होती है।",
      },
    ],
    quiz: [
      {
        question:
          "दोनों आवेश और उनके बीच की दूरी दोगुनी कर दें तो बल का परिमाण कैसे बदलेगा?",
        options: ["आधा होगा", "समान रहेगा", "दोगुना होगा", "चार गुना होगा"],
        answer: 1,
        explanation: "सूत्र के अंश और हर दोनों चार गुने हो जाते हैं।",
      },
      {
        question: "दो समान धनात्मक आवेशों के मध्यबिंदु पर कुल विद्युत क्षेत्र कितना है?",
        options: ["शून्य", "अनंत", "एक क्षेत्र का दोगुना", "एक क्षेत्र का आधा"],
        answer: 0,
        explanation: "दोनों क्षेत्रों के परिमाण बराबर हैं और दिशाएँ विपरीत हैं।",
      },
    ],
  };
}
