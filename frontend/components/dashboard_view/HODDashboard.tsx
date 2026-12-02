// components/dashboard_view/HODDashboard.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronRight,
  User,
  Users,
  GraduationCap,
  Package,
  ChevronDown,
  Calendar,
  AlertTriangle,
  Loader2,
  X,
  UserPlus,
  Building2,
} from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";
import TeacherDashboard from "./TeacherDashboard";

interface AdminSubject {
  id: string;
  subjectCode: string;
  subjectName: string;
  teachers: { fullName: string; initials: string }[] | "Loading" | "Not Assigned";
  totalClasses: number;
  presentStudents: number;
  totalStudents: number;
  attendancePercentage: number;
  status: "good" | "warning" | "critical";
  program_id: string;
  program_code: string;
  semester_id: string;
  academic_year?: string;
  semester_number?: number;
}
interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; }

const HODDashboard = () => {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"HOD" | "TEACHER" | null>(null);

  useEffect(() => {
    const savedMode = localStorage.getItem("hod_view_mode");
    if (savedMode === "TEACHER") {
      setViewMode("TEACHER");
    } else {
      setViewMode("HOD");
    }

    // Listen for storage events dispatched by GlobalHeaderWrapper toggle
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "hod_view_mode") {
        setViewMode(e.newValue === "TEACHER" ? "TEACHER" : "HOD");
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // All subjects loaded for the department (unfiltered)
  const [allSubjects, setAllSubjects] = useState<AdminSubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminName, setAdminName] = useState<string>("");
  const [adminEmail, setAdminEmail] = useState<string>("");
  const [department, setDepartment] = useState<string>("Department Head");
  const [departmentId, setDepartmentId] = useState<string>("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [employeeId, setEmployeeId] = useState<string>("");
  const [dashStats, setDashStats] = useState({ total_teachers: 0, total_students: 0, total_batches: 0, total_subjects: 0, total_classes: 0 });
  const [userRole, setUserRole] = useState<string>("");

  // Programs
  const [programs, setPrograms] = useState<Program[]>([]);

  // Subject Overview: expanded semester card state
  const [expandedSemCard, setExpandedSemCard] = useState<string | null>(null);
  const [openTeacherPopover, setOpenTeacherPopover] = useState<string | null>(null);

  // Helper: fetch assigned teacher(s) for a subject
  const fetchTeacherForSubject = async (
    subjectId: string
  ): Promise<{ fullName: string; initials: string }[] | "Not Assigned"> => {
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/subject-teachers?subject_id=${subjectId}`,
        { headers: getAuthHeaders() }
      );
      if (res.ok) {
        const data = await res.json();
        const teachersData = data.teachers || [];
        if (teachersData.length > 0) {
          return teachersData.map((t: any) => {
            const fullName = `${t.first_name || ""} ${t.middle_name || ""} ${t.last_name || ""}`
              .replace(/\s+/g, " ")
              .trim() || "Unknown";
            const initials = fullName
              .split(" ")
              .map((n) => n[0]?.toUpperCase())
              .filter(Boolean)
              .join("");
            return { fullName, initials };
          });
        }
      }
    } catch {
      // ignore
    }
    return "Not Assigned";
  };

  // ======= INITIAL LOAD: profile + all dept subjects + teacher names =======
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Fetch admin/HOD profile info
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`,
          { headers: getAuthHeaders() }
        );

        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!res.ok) {
          const errorText = await res.text();
          throw new Error(errorText || "Failed to fetch admin dashboard");
        }

        const data = await res.json();

        if (data.teacher) {
          setAdminName(data.teacher.name || "Admin");
          setAdminEmail(data.teacher.email || "");
          setDepartment(data.teacher.department || "Department Head");
          setDepartmentId(data.teacher.department_id || "");
          setImageUrl(data.teacher.image_url || "");
          setEmployeeId(data.teacher.employee_id || "");
        }

        // Fetch user role
        try {
          const meRes = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/v1/api/me`,
            { headers: getAuthHeaders() }
          );
          if (meRes.ok) {
            const meData = await meRes.json();
            setUserRole(meData.role || "");
          }
        } catch { /* role is optional */ }

        // Fetch HOD dashboard stats
        try {
          const statsRes = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hod/dashboard-stats`,
            { headers: getAuthHeaders() }
          );
          if (statsRes.ok) {
            const statsData = await statsRes.json();
            setDashStats(statsData);
          }
        } catch { /* stats are optional */ }

        // 2. Fetch programs for this department
        const deptId = data.teacher?.department_id;
        if (!deptId) {
          setLoading(false);
          return;
        }

        const pRes = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${deptId}`,
          { headers: getAuthHeaders() }
        );
        let fetchedPrograms: Program[] = [];
        if (pRes.ok) {
          const pData = await pRes.json();
          fetchedPrograms = pData.programs || [];
          setPrograms(fetchedPrograms);
        }

        // 3. Fetch ALL subjects across ALL programs + semester metadata
        const collectedSubjects: AdminSubject[] = [];
        const semesterMeta: Record<string, { semester_number: number; academic_year: string }> = {};

        for (const prog of fetchedPrograms) {
          // Fetch semesters for this program (used for metadata on subject cards)
          try {
            const semRes = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${prog.id}`,
              { headers: getAuthHeaders() }
            );
            if (semRes.ok) {
              const semData = await semRes.json();
              for (const sem of semData.semesters || []) {
                semesterMeta[sem.id] = {
                  semester_number: sem.semester_number,
                  academic_year: sem.academic_year,
                };
              }
            }
          } catch { /* ignore */ }

          // Fetch subjects for this program
          try {
            const subRes = await fetch(
              `${process.env.NEXT_PUBLIC_API_URL}/v1/api/subjects?program_id=${prog.id}`,
              { headers: getAuthHeaders() }
            );
            if (subRes.ok) {
              const subData = await subRes.json();
              for (const sub of subData.subjects || []) {
                collectedSubjects.push({
                  id: sub.id,
                  subjectCode: sub.subject_code,
                  subjectName: sub.subject_name,
                  teachers: "Loading",
                  totalClasses: 0,
                  totalStudents: 0,
                  presentStudents: 0,
                  attendancePercentage: 0,
                  status: "good",
                  program_id: sub.program_id,
                  program_code: prog.program_code || prog.program_name,
                  semester_id: sub.semester_id,
                  academic_year: semesterMeta[sub.semester_id]?.academic_year,
                  semester_number: semesterMeta[sub.semester_id]?.semester_number,
                });
              }
            }
          } catch { /* ignore */ }
        }

        // Show cards immediately with "Loading..." teacher names
        setAllSubjects(collectedSubjects);
        setLoading(false);

        // 4. Resolve teacher names in parallel
        const withTeachers = await Promise.all(
          collectedSubjects.map(async (sub) => ({
            ...sub,
            teachers: await fetchTeacherForSubject(sub.id),
          }))
        );
        setAllSubjects(withTeachers);
      } catch (err: any) {
        setError(err.message || "Failed to load admin dashboard");
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  // ======= Organize subjects by program → semester number =======
  const programSubjectMap = useMemo(() => {
    const map: Record<string, { program: Program; semesterNumbers: number[]; subjectsBySem: Record<number, AdminSubject[]> }> = {};
    for (const prog of programs) {
      const progSubjects = allSubjects.filter(s => s.program_id === prog.id);
      const semMap: Record<number, AdminSubject[]> = {};
      for (const sub of progSubjects) {
        const semNum = sub.semester_number || 0;
        if (!semMap[semNum]) semMap[semNum] = [];
        semMap[semNum].push(sub);
      }
      const semNums = Object.keys(semMap).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      map[prog.id] = { program: prog, semesterNumbers: semNums, subjectsBySem: semMap };
    }
    return map;
  }, [programs, allSubjects]);

  // Handle image upload for admin profile
  const handleImageUpdate = async (newImageUrl: string): Promise<void> => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/image`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          image_url: newImageUrl,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to update profile image");
      }

      // Update local state
      setImageUrl(newImageUrl);
    } catch (err: any) {
      console.error("Error updating image:", err);
      throw err;
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-linear-to-b from-blue-50 to-gray-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Loader2 size={40} className="text-blue-500 animate-spin" />
        <p className="text-gray-500 font-medium">Loading Dashboard...</p>
      </div>
    </div>
  );
  if (error) return (
    <div className="min-h-screen bg-linear-to-b from-blue-50 to-gray-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg max-w-md w-full text-center border border-red-100">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle size={32} className="text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Something went wrong</h2>
        <p className="text-gray-500 mb-6 text-sm">{error}</p>
        <button onClick={() => window.location.reload()} className="px-6 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors">Retry</button>
      </div>
    </div>
  );

  return (
    <div className="flex-1 w-full flex flex-col min-h-screen">
      <div className="w-full">
        {viewMode === "TEACHER" ? (
          <TeacherDashboard hideHeader={true} />
        ) : (
          <main className="p-4 sm:p-6 lg:p-8 pt-6">
            <div className="w-full">

              {/* Dashboard Stats */}
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Department Overview</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-blue-50 rounded-xl"><Users size={22} className="text-blue-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{dashStats.total_teachers}</p><p className="text-xs text-gray-500">Teachers</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-emerald-50 rounded-xl"><GraduationCap size={22} className="text-emerald-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{dashStats.total_students}</p><p className="text-xs text-gray-500">Students</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-amber-50 rounded-xl"><Package size={22} className="text-amber-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{dashStats.total_batches}</p><p className="text-xs text-gray-500">Batches</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-purple-50 rounded-xl"><BookOpen size={22} className="text-purple-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{dashStats.total_subjects}</p><p className="text-xs text-gray-500">Subjects</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-rose-50 rounded-xl"><Calendar size={22} className="text-rose-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{dashStats.total_classes}</p><p className="text-xs text-gray-500">Routines</p></div>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Quick Actions</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <button onClick={() => router.push("/dashboard/hod/batches")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-amber-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Package className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Batch</p><p className="text-xs text-gray-500 mt-0.5">Manage batches & semesters</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-amber-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/routines")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Calendar className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Routine</p><p className="text-xs text-gray-500 mt-0.5">View & manage timetables</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/subjects")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-cyan-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-cyan-500 to-sky-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><BookOpen className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Subjects</p><p className="text-xs text-gray-500 mt-0.5">Add & manage subjects</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/assign-subjects")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-purple-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><UserPlus className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Assign Subjects</p><p className="text-xs text-gray-500 mt-0.5">Assign to teachers</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/teachers")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Users className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">View Teachers</p><p className="text-xs text-gray-500 mt-0.5">Manage department teachers</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/students")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-violet-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><GraduationCap className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">View Students</p><p className="text-xs text-gray-500 mt-0.5">Manage department students</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-violet-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                  <button onClick={() => router.push("/dashboard/hod/classrooms")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-slate-200 transition-all duration-300 text-left">
                    <div className="p-3 bg-gradient-to-br from-slate-500 to-gray-700 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Building2 className="text-white" size={22} /></div>
                    <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Classrooms</p><p className="text-xs text-gray-500 mt-0.5">Add & manage rooms</p></div>
                    <ChevronRight size={18} className="text-gray-300 group-hover:text-slate-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Subject Overview — Program Columns with Semester Cards */}
              <div className="mb-8">
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
                  Subject Overview
                  <span className="ml-2 text-xs font-normal text-gray-400">
                    ({allSubjects.length} total subject{allSubjects.length !== 1 ? "s" : ""})
                  </span>
                </h2>

                {programs.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-16 flex flex-col items-center gap-3 text-center">
                    <BookOpen size={40} className="text-gray-300" />
                    <p className="text-gray-500 font-medium">No programs found in this department</p>
                  </div>
                ) : (
                  <div className={`grid gap-6 ${programs.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
                    {programs.map((prog) => {
                      const progData = programSubjectMap[prog.id];
                      if (!progData) return null;
                      const { semesterNumbers, subjectsBySem } = progData;
                      const progColor = programs.indexOf(prog) === 0
                        ? { bg: 'from-blue-600 to-indigo-600', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700' }
                        : { bg: 'from-emerald-600 to-teal-600', light: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700' };

                      return (
                        <div key={prog.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                          {/* Program Header */}
                          <div className={`bg-gradient-to-r ${progColor.bg} px-5 py-4 flex items-center justify-between`}>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                                <BookOpen size={20} className="text-white" />
                              </div>
                              <div>
                                <h3 className="text-white font-bold text-lg">{prog.program_code}</h3>
                                <p className="text-white/70 text-xs">{prog.program_name}</p>
                              </div>
                            </div>
                            <span className="bg-white/20 text-white text-xs font-bold px-3 py-1.5 rounded-lg">
                              {semesterNumbers.length} Semester{semesterNumbers.length !== 1 ? 's' : ''}
                            </span>
                          </div>

                          {/* Semester Cards Grid */}
                          <div className="p-4">
                            {semesterNumbers.length === 0 ? (
                              <div className="text-center py-8 text-gray-400 text-sm">No subjects added yet</div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {semesterNumbers.map((semNum) => {
                                  const cardKey = `${prog.id}-sem-${semNum}`;
                                  const isExpanded = expandedSemCard === cardKey;
                                  const subjects = subjectsBySem[semNum] || [];
                                  return (
                                    <button
                                      key={semNum}
                                      onClick={() => setExpandedSemCard(isExpanded ? null : cardKey)}
                                      className={`relative p-4 rounded-xl border-2 transition-all duration-200 text-left group ${isExpanded
                                        ? `${progColor.border} ${progColor.light} shadow-md scale-[1.02]`
                                        : 'border-gray-100 hover:border-gray-200 hover:shadow-sm bg-gray-50/50'
                                        }`}
                                    >
                                      <div className={`text-base font-bold ${isExpanded ? progColor.text : 'text-gray-800'}`}>
                                        {prog.program_code} {semNum}{semNum === 1 ? 'st' : semNum === 2 ? 'nd' : semNum === 3 ? 'rd' : 'th'} Sem
                                      </div>
                                      <div className="text-xs text-gray-500 mt-1">
                                        {subjects.length} subject{subjects.length !== 1 ? 's' : ''}
                                      </div>
                                      <ChevronDown size={14} className={`absolute top-3 right-3 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Expanded Subject Table */}
                          {semesterNumbers.map((semNum) => {
                            const cardKey = `${prog.id}-sem-${semNum}`;
                            if (expandedSemCard !== cardKey) return null;
                            const subjects = subjectsBySem[semNum] || [];
                            return (
                              <div key={cardKey} className="border-t border-gray-100 animate-in fade-in slide-in-from-top-2 duration-300">
                                {/* Table Header */}
                                <div className={`px-5 py-3 ${progColor.light} flex items-center justify-between`}>
                                  <span className={`font-bold text-sm ${progColor.text}`}>
                                    {prog.program_code} — Semester {semNum}
                                  </span>
                                  <button onClick={() => setExpandedSemCard(null)} className="p-1 hover:bg-white/60 rounded-lg transition-colors">
                                    <X size={16} className="text-gray-500" />
                                  </button>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm">
                                    <thead>
                                      <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider w-12">SN</th>
                                        <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Subject Name</th>
                                        <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Subject Code</th>
                                        <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Teacher Assigned</th>
                                        <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Avg Attendance</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                      {subjects.length === 0 ? (
                                        <tr><td colSpan={5} className="text-center py-8 text-gray-400">No subjects</td></tr>
                                      ) : subjects.map((subject, idx) => (
                                        <tr
                                          key={subject.id}
                                          onClick={() => router.push(`/dashboard/hod/subjects/${subject.id}/attendance`)}
                                          className="hover:bg-blue-50/30 transition-colors duration-150 cursor-pointer"
                                        >
                                          <td className="px-5 py-3 text-gray-400 font-mono text-xs">{idx + 1}</td>
                                          <td className="px-5 py-3 font-semibold text-gray-800">{subject.subjectName}</td>
                                          <td className="px-5 py-3">
                                            <span className="font-mono text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-md">{subject.subjectCode}</span>
                                          </td>
                                          <td className="px-5 py-3">
                                            {Array.isArray(subject.teachers) && subject.teachers.length > 0 ? (
                                              <div className="relative">
                                                <button
                                                  onClick={(e) => { e.stopPropagation(); setOpenTeacherPopover(openTeacherPopover === subject.id ? null : subject.id); }}
                                                  className={`flex items-center gap-1.5 px-2 py-1 rounded-md transition-colors ${subject.teachers.length > 1 ? 'hover:bg-blue-50 cursor-pointer' : 'cursor-default'} text-gray-700`}
                                                  title={subject.teachers.length === 1 ? subject.teachers[0].fullName : 'Click to view all teachers'}
                                                >
                                                  <User size={14} className={subject.teachers.length > 1 ? 'text-blue-500' : 'text-gray-400'} />
                                                  <span className="font-medium text-xs whitespace-nowrap">
                                                    {subject.teachers[0].fullName}
                                                    {subject.teachers.length > 1 && ` +${subject.teachers.length - 1}`}
                                                  </span>
                                                </button>
                                                {openTeacherPopover === subject.id && subject.teachers.length > 1 && (
                                                  <div className="fixed inset-0 bg-gray-900/20 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={(e) => { e.stopPropagation(); setOpenTeacherPopover(null); }}>
                                                    <div className="bg-white border border-gray-100 shadow-2xl rounded-2xl w-full max-w-sm overflow-hidden" onClick={(e) => e.stopPropagation()}>
                                                      <div className="bg-gradient-to-r from-gray-50 to-blue-50/50 px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                                                        <div className="font-bold text-gray-800">Assigned Teachers</div>
                                                        <div className="text-xs font-bold text-blue-600 bg-blue-100/50 px-2 py-1 rounded-md">Total: {subject.teachers.length}</div>
                                                      </div>
                                                      <div className="p-3 max-h-[60vh] overflow-y-auto">
                                                        <ul className="space-y-1">
                                                          {subject.teachers.map((t, i) => (
                                                            <li key={i} className="flex items-center gap-3 px-3 py-2.5 bg-white hover:bg-blue-50/50 rounded-xl transition-colors">
                                                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">{t.initials}</div>
                                                              <span className="text-gray-900 font-semibold text-sm">{t.fullName}</span>
                                                            </li>
                                                          ))}
                                                        </ul>
                                                      </div>
                                                      <div className="p-3 border-t border-gray-100 bg-gray-50/50 flex justify-end">
                                                        <button onClick={(e) => { e.stopPropagation(); setOpenTeacherPopover(null); }} className="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-50 transition-colors shadow-sm">Close</button>
                                                      </div>
                                                    </div>
                                                  </div>
                                                )}
                                              </div>
                                            ) : (
                                              <div className="flex items-center gap-1.5 px-2">
                                                <User size={14} className={subject.teachers === 'Not Assigned' ? 'text-orange-400' : 'text-gray-400'} />
                                                <span className={subject.teachers === 'Not Assigned' ? 'text-orange-500 italic text-xs' : 'text-gray-400 italic text-xs'}>
                                                  {subject.teachers === 'Loading' ? 'Loading...' : 'Not Assigned'}
                                                </span>
                                              </div>
                                            )}
                                          </td>
                                          <td className="px-5 py-3 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                              <div className="w-16 bg-gray-200 rounded-full h-1.5">
                                                <div
                                                  className={`h-1.5 rounded-full transition-all duration-300 ${subject.attendancePercentage >= 80 ? 'bg-green-500' : subject.attendancePercentage >= 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                                  style={{ width: `${Math.min(subject.attendancePercentage, 100)}%` }}
                                                />
                                              </div>
                                              <span className={`font-bold text-sm tabular-nums ${subject.attendancePercentage >= 80 ? 'text-green-600' : subject.attendancePercentage >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                                                {subject.attendancePercentage}%
                                              </span>
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </main>
        )}
      </div>
    </div>
  );
};

export default HODDashboard;
