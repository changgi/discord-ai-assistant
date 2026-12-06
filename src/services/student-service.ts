// src/services/student-service.ts
// 교육생 관리 시스템 — 수강등록, 출석, 성적, 수료 관리

import * as fs from "fs";
import * as path from "path";
import { logger } from "../utils/logger";

const MOD = "Student";
const DATA_PATH = path.join(process.cwd(), "data", "students.json");

interface Student {
  id: string;
  name: string;
  organization: string;   // 소속 기관
  courseId: string;
  enrollDate: string;
  attendance: Array<{ date: string; status: "출석" | "지각" | "결석" | "사유결석" }>;
  quizScores: Array<{ date: string; score: number; total: number }>;
  status: "수강중" | "수료" | "미수료" | "중도포기";
  completionDate?: string;
}

interface Course {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  totalSessions: number;
  minAttendance: number;  // 최소 출석률 (%)
  minScore: number;       // 최소 평균 점수
}

interface StudentDB {
  students: Student[];
  courses: Course[];
}

let db: StudentDB = { students: [], courses: [] };

export function initStudentService() {
  try {
    if (fs.existsSync(DATA_PATH)) {
      db = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
      logger.info(MOD, `교육생 DB 로드: ${db.students.length}명, ${db.courses.length}개 과정`);
    }
  } catch { /* 초기화 */ }
}

function save() {
  const dir = path.dirname(DATA_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DATA_PATH, JSON.stringify(db, null, 2));
}

// 과정 등록
export function createCourse(course: Course): Course {
  db.courses.push(course);
  save();
  logger.info(MOD, `과정 생성: ${course.name}`);
  return course;
}

// 수강생 등록
export function enrollStudent(name: string, organization: string, courseId: string): Student {
  const student: Student = {
    id: `STU-${Date.now().toString(36).toUpperCase()}`,
    name, organization, courseId,
    enrollDate: new Date().toISOString().slice(0, 10),
    attendance: [], quizScores: [],
    status: "수강중",
  };
  db.students.push(student);
  save();
  logger.info(MOD, `수강생 등록: ${name} (${organization})`);
  return student;
}

// 출석 기록
export function recordAttendance(studentId: string, date: string, status: Student["attendance"][0]["status"]) {
  const student = db.students.find(s => s.id === studentId);
  if (!student) return null;
  student.attendance.push({ date, status });
  save();
  return student;
}

// 성적 기록
export function recordScore(studentId: string, score: number, total: number) {
  const student = db.students.find(s => s.id === studentId);
  if (!student) return null;
  student.quizScores.push({ date: new Date().toISOString().slice(0, 10), score, total });
  save();
  return student;
}

// 수료 판정
export function checkCompletion(studentId: string): { completed: boolean; reason: string; details: any } {
  const student = db.students.find(s => s.id === studentId);
  if (!student) return { completed: false, reason: "학생 없음", details: {} };

  const course = db.courses.find(c => c.id === student.courseId);
  if (!course) return { completed: false, reason: "과정 없음", details: {} };

  // 출석률 계산
  const totalDays = student.attendance.length;
  const presentDays = student.attendance.filter(a => a.status === "출석" || a.status === "지각").length;
  const attendanceRate = totalDays > 0 ? Math.round((presentDays / course.totalSessions) * 100) : 0;

  // 평균 성적 계산
  const avgScore = student.quizScores.length > 0
    ? Math.round(student.quizScores.reduce((sum, q) => sum + (q.score / q.total) * 100, 0) / student.quizScores.length)
    : 0;

  const attendancePass = attendanceRate >= course.minAttendance;
  const scorePass = avgScore >= course.minScore;
  const completed = attendancePass && scorePass;

  return {
    completed,
    reason: completed
      ? `수료 기준 충족 (출석 ${attendanceRate}% ≥ ${course.minAttendance}%, 성적 ${avgScore}점 ≥ ${course.minScore}점)`
      : `미수료: ${!attendancePass ? `출석 부족 (${attendanceRate}% < ${course.minAttendance}%)` : ""}${!scorePass ? ` 성적 부족 (${avgScore}점 < ${course.minScore}점)` : ""}`,
    details: { attendanceRate, avgScore, presentDays, totalSessions: course.totalSessions },
  };
}

// 과정별 현황 조회
export function getCourseStatus(courseId: string): string {
  const course = db.courses.find(c => c.id === courseId);
  if (!course) return "과정을 찾을 수 없습니다.";

  const students = db.students.filter(s => s.courseId === courseId);

  let report = `📊 ${course.name} 현황\n━━━━━━━━━━━━━━━━━━━━━━━━\n`;
  report += `📅 기간: ${course.startDate} ~ ${course.endDate}\n`;
  report += `👥 수강생: ${students.length}명\n`;
  report += `📈 기준: 출석 ${course.minAttendance}% 이상, 성적 ${course.minScore}점 이상\n\n`;

  for (const s of students) {
    const check = checkCompletion(s.id);
    const icon = check.completed ? "✅" : "⚠️";
    report += `${icon} ${s.name} (${s.organization}) — 출석 ${check.details.attendanceRate}%, 성적 ${check.details.avgScore}점\n`;
  }

  return report;
}

// 전체 통계
export function getStudentStats() {
  return {
    totalStudents: db.students.length,
    totalCourses: db.courses.length,
    activeStudents: db.students.filter(s => s.status === "수강중").length,
    completedStudents: db.students.filter(s => s.status === "수료").length,
  };
}
