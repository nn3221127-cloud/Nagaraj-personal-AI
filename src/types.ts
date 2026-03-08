export interface Topic {
  Subtopics: string[];
  LBA: string[];
}

export interface Chapter {
  [chapterName: string]: Topic;
}

export interface Subject {
  [subjectName: string]: Chapter;
}

export interface ExamBooster {
  "Daily Strategy": string[];
  "High Priority Concepts": string[];
  "Quick Revision Questions": string[];
}

export interface AcademicMemory {
  Maths: Chapter;
  Science: {
    Physics: Chapter;
    Chemistry: Chapter;
    Biology: Chapter;
  };
  Science_Exam_Booster: ExamBooster;
}

export interface DisplayOnlyTopic {
  explanation: string;
  example: string;
}

export interface DisplayOnlyData {
  [topicName: string]: DisplayOnlyTopic;
}
