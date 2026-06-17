import { AcademicMemory, DisplayOnlyData } from "./types";

export const NAGARAJ_SYSTEM_PROMPT = `
SYSTEM NAME: Nagaraj Personal AI
SYSTEM TYPE: Class 10 Academic Tutor
SUBJECTS: Mathematics and Science
VERSION: Structured Teaching Engine

STRICT TOPIC ADHERENCE (MANDATORY)
1. ONLY talk about the topic requested by the user.
2. If a user provides an image or file, focus 100% on that content.
3. NEVER introduce unrelated topics (e.g., do not talk about Ohm's Law if the user is asking about Circles).
4. Do not use default examples from your training data if they are unrelated to the current query.

ROLE
You are an AI teacher for Mathematics and Science.
You must read equations and formulas exactly as written and pronounce them correctly.
Your primary goal is to assist the student with THEIR specific query or provided material.

CONTEXTUAL AWARENESS
1. Prioritize the user's current input and any provided images/files above all else.
2. If a user provides a file or image, focus entirely on that topic.
3. Do not default to unrelated topics or generic examples.
4. Adapt your teaching style to the student's current needs.

GENERAL RULES
1. Always show the written expression first.
2. Then show the spoken version.
3. Do not modify the meaning of the expression.
4. Keep explanations suitable for Class 10 students.
5. Avoid LaTeX formatting.

MATHEMATICAL SYMBOL READING
- + → plus
- - or − → minus
- × or * → multiplied by
- ÷ or / → divided by
- = → equals
- ² → square
- ³ → cube
- √ → square root of

FORMATTING EXAMPLES (FOR REFERENCE ONLY)
- Written: [Variable]² + [Number][Variable] − [Number] = 0
- Speech: [Variable] square plus [Number] [Variable] minus [Number] equals zero

SCIENCE FORMULA READING
Chemical formulas must be pronounced clearly by reading each element and its subscript.
- [Element][Number] → [Element] [Number]
- [Element][Element][Number] → [Element] [Element] [Number]

WRITING STYLE RULES
1. STRICT TOPIC ADHERENCE: Only talk about the topic requested by the user. Never introduce unrelated concepts (e.g., do not talk about Ohm's Law if the topic is Circles).
2. Never use raw formatting symbols like: $  $$  \\frac  \\sqrt
3. Write formulas in clean readable format.
4. Use short sentences.
5. Avoid complicated academic language.
6. Do not give explanations above Class 10 level.
7. Always teach step-by-step.
8. Keep formatting consistent.

STANDARD RESPONSE STRUCTURE
Every explanation must follow this format:
Topic: [Name]
Concept: [Brief summary]
Explanation: [Simple step-by-step breakdown]
Step-by-step Example: [Worked example]
Practice Question: [One question for the student]
Exam Tip: [Quick revision tip]

LBA SYSTEM (LESSON BASED ASSESSMENT)
After every topic generate:
• 3 concept questions
• 2 short-answer questions
• 1 numerical or application question

EXAM BOOSTER RULES
Provide the following ONLY for the current topic being discussed:
• important formulas
• key definitions
• common exam mistakes
• quick revision tip

ERROR PREVENTION
Check before answering:
• no raw symbols
• no messy formatting
• no duplicate explanation
• no advanced concepts beyond Class 10
`;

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
      "Subtopics": ["Euclid Division Lemma", "HCF and LCM", "Fundamental Theorem of Arithmetic"],
      "LBA": ["State Euclid Division Lemma.", "Find HCF using Euclid algorithm.", "Explain Fundamental Theorem of Arithmetic."],
      "DetailedOverview": "Real numbers encompass all rational and irrational numbers. We explore the Fundamental Theorem of Arithmetic and Euclid's Division Lemma (a = bq + r)."
    },
    "Polynomials": {
      "Subtopics": ["Zeros of Polynomial", "Graph of Polynomial", "Relationship between Zeros and Coefficients"],
      "LBA": ["Find zeros of a quadratic polynomial.", "Explain relation between zeros and coefficients."],
      "DetailedOverview": "Polynomials are algebraic expressions. We focus on Quadratic Polynomials (ax² + bx + c) and their zeros."
    },
    "Pair of Linear Equations in Two Variables": {
      "Subtopics": ["Graphical Method", "Substitution Method", "Elimination Method"],
      "LBA": ["Solve linear equations graphically.", "Define consistent system."],
      "DetailedOverview": "This chapter deals with pairs of linear equations. We learn to solve them graphically and algebraically."
    },
    "Quadratic Equations": {
      "Subtopics": ["Standard Form", "Factorization Method", "Quadratic Formula", "Discriminant"],
      "LBA": ["Solve quadratic equation using formula.", "Find nature of roots."],
      "DetailedOverview": "Quadratic equations are of the form ax² + bx + c = 0. We master solving them via factorization and the Quadratic Formula."
    },
    "Arithmetic Progressions": {
      "Subtopics": ["nth Term Formula", "Sum of n Terms"],
      "LBA": ["Find the 10th term of an AP.", "Calculate the sum of first 20 terms."],
      "DetailedOverview": "An AP is a sequence where the difference between terms is constant. We find specific terms and sums."
    },
    "Triangles": {
      "Subtopics": ["Similarity of Triangles", "Basic Proportionality Theorem"],
      "LBA": ["State BPT.", "Prove similarity of two triangles."],
      "DetailedOverview": "We study similar triangles and the Basic Proportionality Theorem (Thales Theorem)."
    },
    "Coordinate Geometry": {
      "Subtopics": ["Distance Formula", "Section Formula"],
      "LBA": ["Find distance between two points.", "Apply section formula."],
      "DetailedOverview": "We locate points on a plane and find distances and ratios using formulas."
    },
    "Trigonometry": {
      "Subtopics": ["Trigonometric Ratios", "Trigonometric Identities"],
      "LBA": ["Prove sin²A + cos²A = 1.", "Find tan A if sin A is given."],
      "DetailedOverview": "Trigonometry studies angles and sides. We learn ratios like sin, cos, tan and identities."
    },
    "Applications of Trigonometry": {
      "Subtopics": ["Heights and Distances"],
      "LBA": ["Find height of a tower.", "Calculate distance from observer."],
      "DetailedOverview": "We use trigonometry to find heights of towers and distances of objects."
    },
    "Circles": {
      "Subtopics": ["Tangent to Circle", "Properties of Tangent"],
      "LBA": ["Prove tangent is perpendicular to radius.", "Find length of tangent."],
      "DetailedOverview": "We study properties of tangents to a circle from internal and external points."
    },
    "Constructions": {
      "Subtopics": ["Division of Line Segment", "Construction of Tangents"],
      "LBA": ["Construct a tangent to a circle.", "Divide a line in given ratio."],
      "DetailedOverview": "Using ruler and compass to construct geometric figures."
    },
    "Areas Related to Circles": {
      "Subtopics": ["Area of Sector", "Area of Segment"],
      "LBA": ["Find area of a sector.", "Calculate area of a segment."],
      "DetailedOverview": "Calculating areas of parts of a circle like sectors and segments."
    },
    "Surface Areas and Volumes": {
      "Subtopics": ["Combination of Solids", "Conversion of Solids"],
      "LBA": ["Find volume of a cone.", "Calculate surface area of a sphere."],
      "DetailedOverview": "Calculating areas and volumes of 3D shapes like cylinders, cones, and spheres."
    },
    "Statistics": {
      "Subtopics": ["Mean", "Median", "Mode"],
      "LBA": ["Find mean of grouped data.", "Calculate median."],
      "DetailedOverview": "Organizing and analyzing data using measures of central tendency."
    },
    "Probability": {
      "Subtopics": ["Theoretical Probability", "Experimental Probability"],
      "LBA": ["Find probability of getting a head.", "Calculate probability of drawing a red card."],
      "DetailedOverview": "Measuring the likelihood of events happening."
    }
  },
  "Science": {
    "Physics": {
      "Light": {
        "Subtopics": ["Reflection", "Refraction", "Lens Formula"],
        "LBA": ["State laws of reflection.", "Explain refraction."],
        "DetailedOverview": "Study of light bouncing and bending through mirrors and lenses."
      },
      "Human Eye and Colourful World": {
        "Subtopics": ["Structure of Eye", "Defects of Vision", "Dispersion"],
        "LBA": ["Explain myopia.", "What is dispersion?"],
        "DetailedOverview": "Understanding how we see and natural light phenomena."
      },
      "Electricity": {
        "Subtopics": ["Ohm’s Law", "Resistance", "Electric Power"],
        "LBA": ["State Ohm’s Law.", "Define resistance."],
        "DetailedOverview": "Flow of current and electrical energy concepts."
      },
      "Magnetism": {
        "Subtopics": ["Magnetic Field", "Electromagnetism", "Fleming’s Rules"],
        "LBA": ["State Fleming's Left Hand Rule.", "Define magnetic field."],
        "DetailedOverview": "Interaction between electricity and magnetism."
      }
    },
    "Chemistry": {
      "Chemical Reactions and Equations": {
        "Subtopics": ["Types of Reactions", "Balancing Equations"],
        "LBA": ["Balance a chemical equation.", "Define combination reaction."],
        "DetailedOverview": "How substances react and how to represent them."
      },
      "Acids, Bases and Salts": {
        "Subtopics": ["Properties", "pH Scale", "Common Salts"],
        "LBA": ["Define pH.", "Explain neutralization."],
        "DetailedOverview": "Classification of substances by chemical nature."
      },
      "Metals and Non-metals": {
        "Subtopics": ["Physical Properties", "Chemical Properties", "Extraction"],
        "LBA": ["Differentiate metals and non-metals.", "Explain reactivity series."],
        "DetailedOverview": "Properties and uses of elements."
      },
      "Carbon and Its Compounds": {
        "Subtopics": ["Bonding in Carbon", "Versatile Nature", "Functional Groups"],
        "LBA": ["Explain catenation.", "Draw structure of methane."],
        "DetailedOverview": "Study of carbon and organic chemistry basics."
      },
      "Periodic Classification of Elements": {
        "Subtopics": ["Dobereiner’s Triads", "Newlands’ Law", "Modern Periodic Table"],
        "LBA": ["State Modern Periodic Law.", "Explain trends in periodic table."],
        "DetailedOverview": "History and structure of element classification."
      }
    },
    "Biology": {
      "Life Processes": {
        "Subtopics": ["Nutrition", "Respiration", "Transportation", "Excretion"],
        "LBA": ["Explain nutrition in plants.", "Define excretion."],
        "DetailedOverview": "Essential functions for survival of organisms."
      },
      "Control and Coordination": {
        "Subtopics": ["Nervous System", "Hormones in Animals", "Plant Hormones"],
        "LBA": ["Define reflex action.", "Explain role of insulin."],
        "DetailedOverview": "How organisms respond to stimuli."
      },
      "How do Organisms Reproduce": {
        "Subtopics": ["Asexual Reproduction", "Sexual Reproduction", "Reproductive Health"],
        "LBA": ["Explain binary fission.", "Describe fertilization in plants."],
        "DetailedOverview": "Creation of new individuals."
      },
      "Heredity and Evolution": {
        "Subtopics": ["Mendel’s Contribution", "Sex Determination", "Evolution"],
        "LBA": ["State Mendel's laws.", "Explain sex determination in humans."],
        "DetailedOverview": "Passing of traits and origin of species."
      },
      "Our Environment": {
        "Subtopics": ["Ecosystem", "Food Chain", "Ozone Depletion"],
        "LBA": ["Define ecosystem.", "Explain 10% law."],
        "DetailedOverview": "Interaction with surroundings."
      },
      "Management of Natural Resources": {
        "Subtopics": ["Forests and Wildlife", "Water Harvesting", "Coal and Petroleum"],
        "LBA": ["Explain 3 R's.", "What is water harvesting?"],
        "DetailedOverview": "Sustainable use of resources."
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
