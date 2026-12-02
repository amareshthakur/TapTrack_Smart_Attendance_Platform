// components/dashboard_view/StudentDashboard.tsx
"use client";

import React, { useEffect, useCallback, useState } from "react";
import AttendanceCard from "@/components/dashboard/AttendanceCard";
import StudentRoutineViewer from "./student/StudentRoutineViewer";
import HardwareEnrollmentCard from "@/components/dashboard/HardwareEnrollmentCard";
import { getAuthHeaders } from "@/lib/auth";

const STUDENT_CACHE_KEY = "student_dash_cache";
const STUDENT_CACHE_TTL = 3 * 60 * 1000; // 3 minutes

function getCachedStudentDash(): any | null {
  try {
    const raw = sessionStorage.getItem(STUDENT_CACHE_KEY);
    if (!raw) return null;
    const { t, data } = JSON.parse(raw);
    if (Date.now() - t > STUDENT_CACHE_TTL) return null;
    return data;
  } catch { return null; }
}
function setCachedStudentDash(data: any) {
  try { sessionStorage.setItem(STUDENT_CACHE_KEY, JSON.stringify({ t: Date.now(), data })); } catch {}
}
import {
  BookOpen,
  Calendar,
  Clock,
  GraduationCap,
  ChevronDown,
  Check,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { getInitials } from "@/lib/utils/nameFormatter";

/* -------------------------------
   Types that match the backend
   ------------------------------- */
type BackendStudentResponse = {
  id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  roll_no: string;
  image_url?: string;
  semester_id: string;
  program_id: string;
  semester_no: number;
  program_name: string;
  program_code: string;
  admission_year: string;
  email: string;
};

type BackendSubjectResponse = {
  id: string;
  code: string;
  name: string;
  teacher_name: string;
  attendance_percentage: number;
  total_classes: number;
  present: number;
  late: number;
  absent: number;
  status: "good" | "warning" | "critical";
};

type DashboardResponse = {
  student: BackendStudentResponse;
  subjects: BackendSubjectResponse[];
};

type AvailableSemester = {
  id: string;
  semester_number: number;
  academic_year: string;
  is_active: boolean;
};

export default function StudentDashboard() {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [studentData, setStudentData] = useState<BackendStudentResponse | null>(null);
  const [subjects, setSubjects] = useState<BackendSubjectResponse[]>([]);

  // Routine viewer
  const [showRoutine, setShowRoutine] = useState(false);
  const [routineMode, setRoutineMode] = useState<"week" | "today">("week");

  // Keep track of semester ID for routine viewer
  const [currentSemesterId, setCurrentSemesterId] = useState<string>("");

  const [refreshing, setRefreshing] = useState(false);

  const applyDashboardData = useCallback((data: DashboardResponse) => {
    setStudentData(data.student);
    setSubjects(data.subjects || []);
    setCurrentSemesterId(data.student.semester_id);
  }, []);

  const loadDashboard = useCallback(async (silent = false) => {
    // Serve cached data instantly on first load (not on manual silent refresh)
    if (!silent) {
      const cached = getCachedStudentDash();
      if (cached) {
        applyDashboardData(cached as DashboardResponse);
        setLoading(false);
        // Background refresh to keep data fresh
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/dashboard`, {
          method: "GET",
          headers: getAuthHeaders(),
          cache: "no-store",
        }).then(r => r.ok ? r.json() : null).then(data => {
          if (data) { setCachedStudentDash(data); applyDashboardData(data as DashboardResponse); }
        }).catch(() => {});
        return;
      }
    }

    try {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/dashboard`,
        { method: "GET", headers: getAuthHeaders(), cache: "no-store" }
      );

      if (res.status === 401) { window.location.href = "/login"; return; }
      if (res.status === 404) { setError("Student data not found."); setLoading(false); return; }
      if (!res.ok) throw new Error((await res.text()) || `Server returned ${res.status}`);

      const data: DashboardResponse = await res.json();
      setCachedStudentDash(data);
      applyDashboardData(data);
      setLoading(false);
    } catch (err: any) {
      if (!silent) setError(err?.message || "Failed to load dashboard.");
      setLoading(false);
    } finally {
      setRefreshing(false);
    }
  }, [applyDashboardData]);

  useEffect(() => {
    loadDashboard(false);
    const onVisible = () => { if (document.visibilityState === "visible") loadDashboard(true); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadDashboard]);

  return (
    <div className="flex-1 w-full bg-gradient-to-b from-slate-50 via-blue-50/30 to-gray-50 flex flex-col min-h-screen">
      <main className="p-4 sm:p-6 lg:p-8 pt-6">
        <div className="w-full">
          {loading && (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <div className="relative">
                <div className="w-12 h-12 border-4 border-indigo-200 rounded-full animate-spin border-t-indigo-600" />
              </div>
              <p className="text-gray-500 font-medium">Loading dashboard…</p>
            </div>
          )}

          {error && !loading && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl mb-6 flex items-center gap-3">
              <AlertTriangle size={20} />
              {error}
            </div>
          )}

          {!loading && !error && (
            <>
              {/* ─── Hardware Enrollment Card ─── */}
              <div className="mb-8">
                <HardwareEnrollmentCard />
              </div>

              {/* ─── Action Row: Your Subjects + Routine Buttons ─── */}
              <div className="mb-8">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                  {/* Left: Title + Refresh */}
                  <div className="flex items-center gap-3">
                    <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-2.5 rounded-xl shadow-lg shadow-blue-200">
                      <BookOpen className="text-white" size={22} />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-800">
                      Your Subjects
                    </h2>
                  </div>

                  {/* Right: Refresh + Routine + Today */}
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => loadDashboard(true)}
                      disabled={refreshing}
                      className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl font-semibold shadow-sm hover:border-indigo-300 hover:text-indigo-600 active:scale-95 transition-all duration-200 disabled:opacity-50"
                      title="Refresh attendance"
                    >
                      <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                      <span className="hidden sm:inline">Refresh</span>
                    </button>
                    {/* Routine Button */}
                    <button
                      onClick={() => {
                        setRoutineMode("week");
                        setShowRoutine(true);
                      }}
                      className="group flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold shadow-lg shadow-indigo-200 hover:shadow-indigo-300 hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                    >
                      <Calendar size={18} className="group-hover:rotate-6 transition-transform" />
                      Routine
                    </button>

                    {/* Today Button */}
                    <button
                      onClick={() => {
                        setRoutineMode("today");
                        setShowRoutine(true);
                      }}
                      className="group flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold shadow-lg shadow-emerald-200 hover:shadow-emerald-300 hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
                    >
                      <Clock size={18} className="group-hover:rotate-12 transition-transform" />
                      Today
                    </button>
                  </div>
                </div>

                {/* Subject Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  {subjects.length === 0 ? (
                    <div className="col-span-full text-center text-gray-600 p-8 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <BookOpen size={40} className="text-gray-300 mx-auto mb-3" />
                      <p className="font-semibold text-gray-700">No subjects found</p>
                      <p className="text-sm text-gray-500 mt-1">
                        No subjects are registered for this semester yet.
                      </p>
                    </div>
                  ) : (
                    subjects.map((subject) => (
                      <AttendanceCard
                        key={`${subject.id}-${subject.teacher_name}`}
                        subject={{
                          subjectId: subject.id,
                          subjectCode: subject.code,
                          subjectName: subject.name,
                          teacher: subject.teacher_name ? subject.teacher_name.split(',').map(n => getInitials(n)).join(', ') : "",
                          totalClasses: subject.total_classes,
                          present: subject.present,
                          delayedPresent: subject.late ?? 0,
                          absent: subject.absent,
                          weightedScore: Math.round((subject.present + (subject.late ?? 0) * 0.7) * 10) / 10,
                          maxPossibleScore: subject.total_classes,
                          attendancePercentage: subject.attendance_percentage,
                          status: subject.status,
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Routine Modal */}
      {showRoutine && studentData && (
        <StudentRoutineViewer
          semesterId={currentSemesterId || studentData.semester_id}
          onClose={() => setShowRoutine(false)}
          initialMode={routineMode}
        />
      )}
    </div>
  );
}
