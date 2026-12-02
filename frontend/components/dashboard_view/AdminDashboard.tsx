// components/dashboard_view/AdminDashboard.tsx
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
  X,
  Building2,
  UserPlus,
  BookMarked,
  Shield,
  Wifi,
  Loader2,
} from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";
import RFIDAssignmentModal from "@/components/dashboard/RFIDAssignmentModal";

const OVERVIEW_CACHE_KEY = "admin_overview_cache";
const OVERVIEW_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCachedOverview(): any | null {
  try {
    const raw = sessionStorage.getItem(OVERVIEW_CACHE_KEY);
    if (!raw) return null;
    const { t, data } = JSON.parse(raw);
    if (Date.now() - t > OVERVIEW_TTL_MS) return null;
    return data;
  } catch { return null; }
}

function setCachedOverview(data: any) {
  try {
    sessionStorage.setItem(OVERVIEW_CACHE_KEY, JSON.stringify({ t: Date.now(), data }));
  } catch {}
}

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
interface Department { id: string; name: string; }
interface DeptStats {
  dept_id: string;
  dept_name: string;
  teachers: number;
  students: number;
  batches: number;
  subjects: number;
  routines: number;
}

const AdminDashboard = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [slowLoad, setSlowLoad] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRFIDModal, setShowRFIDModal] = useState(false);

  // Departments
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>(""); // "" = all

  // Stats
  const [totalStats, setTotalStats] = useState({ total_teachers: 0, total_students: 0, total_batches: 0, total_subjects: 0, total_routines: 0 });
  const [deptStatsMap, setDeptStatsMap] = useState<Record<string, DeptStats>>({});

  // Subjects for all departments
  const [allSubjects, setAllSubjects] = useState<AdminSubject[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);

  // Subject Overview: expanded semester card state
  const [expandedSemCard, setExpandedSemCard] = useState<string | null>(null);
  const [openTeacherPopover, setOpenTeacherPopover] = useState<string | null>(null);
  // Track which semester cards have already had their teachers loaded
  const [loadedTeacherCards, setLoadedTeacherCards] = useState<Set<string>>(new Set());

  // Lazy-load teachers for all subjects in a semester card when it's first expanded
  const loadTeachersForCard = async (cardKey: string, subjects: AdminSubject[]) => {
    if (loadedTeacherCards.has(cardKey)) return;
    setLoadedTeacherCards(prev => new Set(prev).add(cardKey));

    const results = await Promise.all(
      subjects.map(async (sub) => {
        try {
          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/subject-teachers?subject_id=${sub.id}`,
            { headers: getAuthHeaders() }
          );
          if (res.ok) {
            const data = await res.json();
            const teachersData = data.teachers || [];
            if (teachersData.length > 0) {
              return {
                id: sub.id,
                teachers: teachersData.map((t: any) => {
                  const fullName = `${t.first_name || ""} ${t.middle_name || ""} ${t.last_name || ""}`
                    .replace(/\s+/g, " ").trim() || "Unknown";
                  const initials = fullName.split(" ").map((n: string) => n[0]?.toUpperCase()).filter(Boolean).join("");
                  return { fullName, initials };
                }),
              };
            }
          }
        } catch { /* ignore */ }
        return { id: sub.id, teachers: "Not Assigned" as const };
      })
    );

    setAllSubjects(prev => {
      const map = new Map(results.map(r => [r.id, r.teachers]));
      return prev.map(s => map.has(s.id) ? { ...s, teachers: map.get(s.id)! } : s);
    });
  };

  // ======= INITIAL LOAD =======
  useEffect(() => {
    const fetchAll = async () => {
      setError(null);

      // Serve cached data instantly so the page is interactive immediately.
      const cached = getCachedOverview();
      if (cached) {
        applyOverviewData(cached);
        setLoading(false);
        // Background refresh (don't block UI).
        fetchOverview(false);
        return;
      }

      setLoading(true);
      // Show "warming up" message if the first fetch takes >4 s (cold Render DB).
      const slowTimer = setTimeout(() => setSlowLoad(true), 4000);
      await fetchOverview(true);
      clearTimeout(slowTimer);
      setSlowLoad(false);
    };

    const applyOverviewData = (data: any) => {
        // Departments
        const fetchedDepts = (data.departments || []).map((d: any) => ({ id: d.id, name: d.name }));
        setDepartments(fetchedDepts);

        // Stats
        const statsData = data.stats || {};
        setTotalStats({
          total_teachers: statsData.total_teachers || 0,
          total_students: statsData.total_students || 0,
          total_batches: statsData.total_batches || 0,
          total_subjects: statsData.total_subjects || 0,
          total_routines: statsData.total_routines || 0,
        });
        const deptMap: Record<string, DeptStats> = {};
        for (const ds of statsData.by_department || []) deptMap[ds.dept_id] = ds;
        setDeptStatsMap(deptMap);

        // Programs
        const allPrograms: Program[] = data.programs || [];
        setPrograms(allPrograms);

        // Build semester metadata lookup
        const semesterMeta: Record<string, { semester_number: number; academic_year: string }> = {};
        for (const sem of data.semesters || []) {
          semesterMeta[sem.id] = { semester_number: sem.semester_number, academic_year: sem.academic_year };
        }

        // Build program code lookup
        const progCodeMap: Record<string, string> = {};
        for (const p of allPrograms) progCodeMap[p.id] = (p as any).program_code || (p as any).program_name;

        // Subjects — teachers start as "Loading" (fetched lazily on card expand)
        const collectedSubjects: AdminSubject[] = (data.subjects || []).map((sub: any) => ({
          id: sub.id,
          subjectCode: sub.subject_code,
          subjectName: sub.subject_name,
          teachers: "Loading" as const,
          totalClasses: 0,
          totalStudents: 0,
          presentStudents: 0,
          attendancePercentage: 0,
          status: "good" as const,
          program_id: sub.program_id,
          program_code: progCodeMap[sub.program_id] || "",
          semester_id: sub.semester_id,
          academic_year: semesterMeta[sub.semester_id]?.academic_year,
          semester_number: semesterMeta[sub.semester_id]?.semester_number,
        }));
        setAllSubjects(collectedSubjects);
    };

    const fetchOverview = async (updateLoadingState: boolean) => {
      try {
        // Fire a health ping to wake the DB (Render free tier cold-starts after 15 min idle).
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/health`).catch(() => {});

        // Single request returns everything: departments, programs, semesters, subjects, stats
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/overview`,
          { headers: getAuthHeaders() }
        );
        if (res.status === 401) { window.location.href = "/login"; return; }
        if (!res.ok) throw new Error(`Server error ${res.status}`);

        const data = await res.json();
        setCachedOverview(data);
        applyOverviewData(data);
        if (updateLoadingState) setLoading(false);
      } catch (err: any) {
        if (updateLoadingState) {
          setError(err.message || "Failed to load admin dashboard");
          setLoading(false);
        }
      }
    };

    fetchAll();
  }, []);

  // ======= Filter subjects by selected department =======
  const filteredPrograms = useMemo(() => {
    if (!selectedDeptId) return programs;
    return programs.filter((p: any) => p.dept_id === selectedDeptId);
  }, [programs, selectedDeptId]);

  const filteredSubjects = useMemo(() => {
    const progIds = new Set(filteredPrograms.map(p => p.id));
    return allSubjects.filter(s => progIds.has(s.program_id));
  }, [allSubjects, filteredPrograms]);

  // ======= Organize subjects by program → semester number =======
  const programSubjectMap = useMemo(() => {
    const map: Record<string, { program: Program; semesterNumbers: number[]; subjectsBySem: Record<number, AdminSubject[]> }> = {};
    for (const prog of filteredPrograms) {
      const progSubjects = filteredSubjects.filter(s => s.program_id === prog.id);
      const semMap: Record<number, AdminSubject[]> = {};
      for (const sub of progSubjects) {
        const semNum = sub.semester_number || 0;
        if (!semMap[semNum]) semMap[semNum] = [];
        semMap[semNum].push(sub);
      }
      const semNums = Object.keys(semMap).map(Number).filter(n => n > 0).sort((a, b) => a - b);
      if (semNums.length > 0 || progSubjects.length > 0) {
        map[prog.id] = { program: prog, semesterNumbers: semNums, subjectsBySem: semMap };
      }
    }
    return map;
  }, [filteredPrograms, filteredSubjects]);

  // Current stats based on department filter
  const currentStats = useMemo(() => {
    if (!selectedDeptId) return totalStats;
    const ds = deptStatsMap[selectedDeptId];
    if (!ds) return { total_teachers: 0, total_students: 0, total_batches: 0, total_subjects: 0, total_routines: 0 };
    return {
      total_teachers: ds.teachers,
      total_students: ds.students,
      total_batches: ds.batches,
      total_subjects: ds.subjects,
      total_routines: ds.routines,
    };
  }, [selectedDeptId, totalStats, deptStatsMap]);

  // Color palette for programs
  const programColors = [
    { bg: 'from-blue-600 to-indigo-600', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700' },
    { bg: 'from-emerald-600 to-teal-600', light: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700' },
    { bg: 'from-purple-600 to-violet-600', light: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-700' },
    { bg: 'from-rose-600 to-pink-600', light: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', badge: 'bg-rose-100 text-rose-700' },
    { bg: 'from-amber-600 to-orange-600', light: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700' },
    { bg: 'from-cyan-600 to-sky-600', light: 'bg-cyan-50', text: 'text-cyan-700', border: 'border-cyan-200', badge: 'bg-cyan-100 text-cyan-700' },
  ];


  if (error) return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-gray-50 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-2xl shadow-lg max-w-md w-full text-center border border-red-100">
        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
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
      <main className="p-4 sm:p-6 lg:p-8 pt-6">
        <div className="w-full">

          {/* Slow-load warming banner */}
          {loading && slowLoad && (
            <div className="mb-4 flex items-center gap-3 bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium px-4 py-3 rounded-xl">
              <Loader2 size={16} className="animate-spin shrink-0 text-amber-600" />
              Database is waking up — this only happens after a period of inactivity. Hang tight…
            </div>
          )}

          {/* Department Selector */}
          <div className="mb-6">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-gray-500" />
                <span className="text-sm font-semibold text-gray-600">Department:</span>
              </div>
              <div className="relative">
                <select
                  value={selectedDeptId}
                  onChange={(e) => {
                    setSelectedDeptId(e.target.value);
                    setExpandedSemCard(null);
                  }}
                  disabled={loading}
                  className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 shadow-sm hover:shadow-md transition-all cursor-pointer min-w-[220px] disabled:opacity-50"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              {selectedDeptId && (
                <button
                  onClick={() => { setSelectedDeptId(""); setExpandedSemCard(null); }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200 transition-colors"
                >
                  <X size={12} /> Clear
                </button>
              )}
            </div>
          </div>

          {/* Overview Stats */}
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
              {selectedDeptId ? departments.find(d => d.id === selectedDeptId)?.name + " Overview" : "All Departments Overview"}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {loading ? (
                <>
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4">
                      <div className="p-3 bg-gray-100 rounded-xl w-12 h-12 animate-pulse" />
                      <div className="flex-1">
                        <div className="h-7 w-12 bg-gray-200 rounded animate-pulse mb-1" />
                        <div className="h-3 w-16 bg-gray-100 rounded animate-pulse" />
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-blue-50 rounded-xl"><Users size={22} className="text-blue-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{currentStats.total_teachers}</p><p className="text-xs text-gray-500">Teachers</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-emerald-50 rounded-xl"><GraduationCap size={22} className="text-emerald-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{currentStats.total_students}</p><p className="text-xs text-gray-500">Students</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-amber-50 rounded-xl"><Package size={22} className="text-amber-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{currentStats.total_batches}</p><p className="text-xs text-gray-500">Batches</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-purple-50 rounded-xl"><BookOpen size={22} className="text-purple-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{currentStats.total_subjects}</p><p className="text-xs text-gray-500">Subjects</p></div>
                  </div>
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className="p-3 bg-rose-50 rounded-xl"><Calendar size={22} className="text-rose-600" /></div>
                    <div><p className="text-2xl font-bold text-gray-800">{currentStats.total_routines}</p><p className="text-xs text-gray-500">Routines</p></div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button onClick={() => router.push("/dashboard/admin/batches")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-amber-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Package className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Batch</p><p className="text-xs text-gray-500 mt-0.5">Manage batches & semesters</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-amber-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/routines")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Calendar className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Routine</p><p className="text-xs text-gray-500 mt-0.5">View & manage timetables</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/subjects")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-cyan-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-cyan-500 to-sky-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><BookOpen className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Subjects</p><p className="text-xs text-gray-500 mt-0.5">Add & manage subjects</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/assign-subjects")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-purple-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><UserPlus className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Assign Subjects</p><p className="text-xs text-gray-500 mt-0.5">Assign to teachers</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-purple-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/teachers")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-blue-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Users className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">View Teachers</p><p className="text-xs text-gray-500 mt-0.5">Manage all teachers</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-blue-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/students")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-violet-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-violet-500 to-fuchsia-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><GraduationCap className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">View Students</p><p className="text-xs text-gray-500 mt-0.5">Manage all students</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-violet-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/classrooms")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-slate-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-slate-500 to-gray-700 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Building2 className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Classrooms</p><p className="text-xs text-gray-500 mt-0.5">Add & manage rooms</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-slate-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/manage-routines")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-rose-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-rose-500 to-red-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><BookMarked className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage Routine</p><p className="text-xs text-gray-500 mt-0.5">Create & edit timetables</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-rose-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => router.push("/dashboard/admin/manage-roles")} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-yellow-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-yellow-500 to-amber-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Shield className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Manage HOD / DHOD</p><p className="text-xs text-gray-500 mt-0.5">Assign department heads</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-yellow-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
              <button onClick={() => setShowRFIDModal(true)} className="w-full group flex items-center gap-4 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:border-indigo-200 transition-all duration-300 text-left">
                <div className="p-3 bg-gradient-to-br from-indigo-500 to-blue-600 rounded-xl shadow-md group-hover:scale-110 transition-transform duration-200 shrink-0"><Wifi className="text-white" size={22} /></div>
                <div className="flex-1 min-w-0"><p className="font-bold text-gray-800 text-base truncate">Assign RFID</p><p className="text-xs text-gray-500 mt-0.5">Allocate RFID codes to students</p></div>
                <ChevronRight size={18} className="text-gray-300 group-hover:text-indigo-500 group-hover:translate-x-1 transition-all duration-200 shrink-0" />
              </button>
            </div>
          </div>

          {/* Subject Overview — Program Columns with Semester Cards */}
          <div className="mb-8">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
              Subject Overview
              {!loading && (
                <span className="ml-2 text-xs font-normal text-gray-400">
                  ({filteredSubjects.length} total subject{filteredSubjects.length !== 1 ? "s" : ""})
                </span>
              )}
            </h2>

            {loading ? (
              <div className="grid gap-6 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="h-20 bg-gradient-to-r from-gray-200 to-gray-300 animate-pulse" />
                    <div className="p-4 grid grid-cols-4 gap-3">
                      {[...Array(4)].map((_, j) => (
                        <div key={j} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredPrograms.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-16 flex flex-col items-center gap-3 text-center">
                <BookOpen size={40} className="text-gray-300" />
                <p className="text-gray-500 font-medium">No programs found{selectedDeptId ? " in this department" : ""}</p>
              </div>
            ) : (
              <div className={`grid gap-6 ${Object.keys(programSubjectMap).length === 1
                ? 'grid-cols-1'
                : Object.keys(programSubjectMap).length === 2
                  ? 'grid-cols-1 lg:grid-cols-2'
                  : 'grid-cols-1 lg:grid-cols-2 xl:grid-cols-3'
                }`}>
                {Object.keys(programSubjectMap).map((progId, pIdx) => {
                  const progData = programSubjectMap[progId];
                  if (!progData) return null;
                  const { program: prog, semesterNumbers, subjectsBySem } = progData;
                  const progColor = programColors[pIdx % programColors.length];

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
                                  onClick={() => {
                                    const next = isExpanded ? null : cardKey;
                                    setExpandedSemCard(next);
                                    if (next) loadTeachersForCard(next, subjects);
                                  }}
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
                              <span className="font-semibold text-gray-800 text-sm">
                                {departments.find((d) => d.id === selectedDeptId)?.name || 'Department'}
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
                                      onClick={() => router.push(`/dashboard/admin/subjects/${subject.id}/attendance`)}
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

      {/* RFID Assignment Modal */}
      <RFIDAssignmentModal
        isOpen={showRFIDModal}
        onClose={() => setShowRFIDModal(false)}
      />
    </div>
  );
};

export default AdminDashboard;
