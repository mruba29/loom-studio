export interface ScreeningAssignment {
  id: "assignment-1" | "assignment-2" | "assignment-3" | "assignment-4" | "assignment-5";
  number: 1 | 2 | 3 | 4 | 5;
  shortTitle: string;
  title: string;
  prompt: string;
  maxDurationSec: number;
}

export const MAX_ASSIGNMENT_DURATION_SEC = 180; // 3 minutes maximum

export const SCREENING_ASSIGNMENTS: ScreeningAssignment[] = [
  {
    id: "assignment-1",
    number: 1,
    shortTitle: "Education",
    title: "Schooling and Education",
    prompt:
      "Introduce your educational background, schooling, academic journey and learning experiences.",
    maxDurationSec: MAX_ASSIGNMENT_DURATION_SEC,
  },
  {
    id: "assignment-2",
    number: 2,
    shortTitle: "Hobbies",
    title: "Hobbies and Interests",
    prompt: "Explain your hobbies, interests and activities you enjoy.",
    maxDurationSec: MAX_ASSIGNMENT_DURATION_SEC,
  },
  {
    id: "assignment-3",
    number: 3,
    shortTitle: "Career Goals",
    title: "Career Goals",
    prompt: "Explain your future ambitions, career goals and what you want to become.",
    maxDurationSec: MAX_ASSIGNMENT_DURATION_SEC,
  },
  {
    id: "assignment-4",
    number: 4,
    shortTitle: "Tough Situations",
    title: "Tough Situations",
    prompt: "Describe a challenging situation you faced and explain how you handled it.",
    maxDurationSec: MAX_ASSIGNMENT_DURATION_SEC,
  },
  {
    id: "assignment-5",
    number: 5,
    shortTitle: "Projects",
    title: "Technical Skills and Projects",
    prompt:
      "Describe a technical project, coursework, or hands-on skill you built and what you learned.",
    maxDurationSec: MAX_ASSIGNMENT_DURATION_SEC,
  },
];

export function getAssignmentById(id: string | undefined): ScreeningAssignment | undefined {
  if (!id) return undefined;
  return SCREENING_ASSIGNMENTS.find((a) => a.id === id);
}
