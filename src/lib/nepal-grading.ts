export interface GradeInfo {
  grade: "A+" | "A" | "B+" | "B" | "C+" | "C" | "D" | "NG";
  gpa: number;
  description: string;
}

/**
 * Official Nepal NEB Letter Grading System (2078/2080 Directive)
 */
export function calculateNepalGrade(
  obtained: number,
  fullMarks: number,
  passMarks?: number,
  isAbsent = false
): GradeInfo {
  if (isAbsent || fullMarks <= 0) {
    return { grade: "NG", gpa: 0.0, description: "Not Graded" };
  }
  const pct = (obtained / fullMarks) * 100;
  if (passMarks !== undefined && obtained < passMarks) {
    return { grade: "NG", gpa: 0.0, description: "Not Graded" };
  }
  if (pct >= 90) return { grade: "A+", gpa: 4.0, description: "Outstanding" };
  if (pct >= 80) return { grade: "A", gpa: 3.6, description: "Excellent" };
  if (pct >= 70) return { grade: "B+", gpa: 3.2, description: "Very Good" };
  if (pct >= 60) return { grade: "B", gpa: 2.8, description: "Good" };
  if (pct >= 50) return { grade: "C+", gpa: 2.4, description: "Satisfactory" };
  if (pct >= 40) return { grade: "C", gpa: 2.0, description: "Acceptable" };
  if (pct >= 35) return { grade: "D", gpa: 1.6, description: "Basic" };
  return { grade: "NG", gpa: 0.0, description: "Not Graded" };
}

export function gpaToOverallGrade(gpa: number, hasAnyNg: boolean): GradeInfo["grade"] {
  if (hasAnyNg) return "NG";
  if (gpa > 3.6) return "A+";
  if (gpa > 3.2) return "A";
  if (gpa > 2.8) return "B+";
  if (gpa > 2.4) return "B";
  if (gpa > 2.0) return "C+";
  if (gpa > 1.6) return "C";
  if (gpa >= 1.6) return "D";
  return "NG";
}

export function formatOrdinal(rank: number | null): string {
  if (!rank || rank <= 0) return "—";
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}
