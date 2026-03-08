import { AcademicMemory, DisplayOnlyData } from "./types";

export const DISPLAY_ONLY_DATA: DisplayOnlyData = {
  "Ohm's Law": {
    "explanation": "Ohm's Law states that V = I × R.",
    "example": "If I = 2A and R = 5Ω, then V = 10V."
  },
  "Trigonometry Identity": {
    "explanation": "sin²θ + cos²θ = 1",
    "example": "If sinθ = 3/5, then cosθ = 4/5."
  },
  "Chemical Reaction": {
    "explanation": "Chemical reactions convert reactants into products.",
    "example": "2H₂ + O₂ → 2H₂O"
  }
};

export const ACADEMIC_MEMORY: AcademicMemory = {
  "Maths": {
    "Real Numbers": {
      "Subtopics": [
        "Euclid Division Lemma",
        "HCF and LCM",
        "Fundamental Theorem of Arithmetic"
      ],
      "LBA": [
        "State Euclid Division Lemma.",
        "Find HCF using Euclid algorithm.",
        "Explain Fundamental Theorem of Arithmetic."
      ]
    },
    "Polynomials": {
      "Subtopics": [
        "Degree of Polynomial",
        "Zeros of Polynomial",
        "Relationship between Zeros and Coefficients",
        "Graphical Representation"
      ],
      "LBA": [
        "Find zeros of a quadratic polynomial.",
        "Explain relation between zeros and coefficients."
      ]
    },
    "Linear Equations in Two Variables": {
      "Subtopics": [
        "Graphical Method",
        "Solution of Linear Equation",
        "Consistent and Inconsistent Systems"
      ],
      "LBA": [
        "Solve linear equations graphically.",
        "Define consistent system."
      ]
    },
    "Quadratic Equations": {
      "Subtopics": [
        "Standard Form",
        "Factorisation Method",
        "Quadratic Formula",
        "Nature of Roots"
      ],
      "LBA": [
        "Solve quadratic equation using formula.",
        "Find nature of roots."
      ]
    },
    "Trigonometry": {
      "Subtopics": [
        "Trigonometric Ratios",
        "Trigonometric Identities",
        "Heights and Distances"
      ],
      "LBA": [
        "Prove sin²A + cos²A = 1.",
        "Solve a heights and distances problem."
      ]
    },
    "Statistics": {
      "Subtopics": [
        "Mean",
        "Median",
        "Mode",
        "Grouped Data"
      ],
      "LBA": [
        "Find mean of grouped data.",
        "Define median."
      ]
    }
  },
  "Science": {
    "Physics": {
      "Light – Reflection and Refraction": {
        "Subtopics": [
          "Reflection Laws",
          "Refraction",
          "Mirror Formula",
          "Lens Formula"
        ],
        "LBA": [
          "State laws of reflection.",
          "Derive mirror formula."
        ]
      },
      "Human Eye and Colourful World": {
        "Subtopics": [
          "Structure of Eye",
          "Defects of Vision",
          "Dispersion of Light"
        ],
        "LBA": [
          "Explain myopia and hypermetropia.",
          "What is dispersion?"
        ]
      },
      "Electricity": {
        "Subtopics": [
          "Ohm's Law",
          "Resistance",
          "Electric Power",
          "Heating Effect"
        ],
        "LBA": [
          "State Ohm's Law.",
          "Derive electric power formula."
        ]
      }
    },
    "Chemistry": {
      "Chemical Reactions and Equations": {
        "Subtopics": [
          "Balancing Equations",
          "Types of Reactions",
          "Oxidation and Reduction",
          "Corrosion"
        ],
        "LBA": [
          "Balance chemical equation.",
          "Define oxidation."
        ]
      },
      "Acids, Bases and Salts": {
        "Subtopics": [
          "Properties",
          "pH Scale",
          "Common Salts"
        ],
        "LBA": [
          "Define pH.",
          "Explain properties of acids."
        ]
      }
    },
    "Biology": {
      "Life Processes": {
        "Subtopics": [
          "Nutrition",
          "Respiration",
          "Transportation",
          "Excretion"
        ],
        "LBA": [
          "Explain respiration.",
          "Draw labelled heart diagram."
        ]
      },
      "Control and Coordination": {
        "Subtopics": [
          "Nervous System",
          "Hormones",
          "Reflex Action"
        ],
        "LBA": [
          "Define reflex action.",
          "Explain endocrine system."
        ]
      }
    }
  },
  "Science_Exam_Booster": {
    "Daily Strategy": [
      "Revise definitions daily.",
      "Practice diagrams with labelling.",
      "Memorize formulas.",
      "Focus on 2-mark and 3-mark questions.",
      "Solve previous year questions."
    ],
    "High Priority Concepts": [
      "Ohm's Law",
      "Mirror Formula",
      "Chemical Equation Balancing",
      "Life Processes Diagram",
      "Human Eye Defects"
    ],
    "Quick Revision Questions": [
      "Define resistance.",
      "State laws of reflection.",
      "What is respiration?",
      "Define oxidation.",
      "Explain myopia."
    ]
  }
};
