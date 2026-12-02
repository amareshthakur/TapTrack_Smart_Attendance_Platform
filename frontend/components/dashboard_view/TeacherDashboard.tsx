// components/dashboard_view/TeacherDashboard.tsx
"use client";

import React, { useEffect, useState, useCallback } from "react";
import ClientPieChart from "@/components/dashboard/ClientPieChart";
import { BookOpen, X } from "lucide-react";
import { getAuthHeaders, fetchMe } from "@/lib/auth";
import SubjectAttendanceView from "@/components/dashboard_view/SubjectAttendanceView";

const TEACHER_CACHE_KEY = "teacher_dash_cache";
const TEACHER_CACHE_TTL = 3 * 60 * 1000; // 3 minutes

function getCachedTeacherDash(): any | null {
  try {
    const raw = sessionStorage.getItem(TEACHER_CACHE_KEY);
    if (!raw) return null;
    const { t, data } = JSON.parse(raw);
    if (Date.now() - t > TEACHER_CACHE_TTL) return null;
    return data;
  } catch { return null; }
}
function setCachedTeacherDash(data: any) {
  try { sessionStorage.setItem(TEACHER_CACHE_KEY, JSON.stringify({ t: Date.now(), data })); } catch {}
}

type TeacherSubject = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  programCode: string;
  totalClasses: number;
  totalStudents: number;
  presentStudents: number;
  attendancePercentage: number;
  status: "good" | "warning" | "critical";
};

type TeacherPayload = {
  teacher: { id: string; name: string; email?: string | null; department?: string | null; image_url?: string; employee_id?: string };
  subjects: TeacherSubject[];
};

export default function TeacherDashboard({ centerElement, hideHeader }: { centerElement?: React.ReactNode, hideHeader?: boolean }) {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<TeacherPayload | null>(null);
  const [userRole, setUserRole] = useState<string>("");

  // Panel state
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const openPanel = useCallback((subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setPanelOpen(true);
  }, []);

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    // Delay clearing ID so the close animation plays fully
    setTimeout(() => setSelectedSubjectId(null), 350);
  }, []);

  // Close panel on Escape key
  useEffect(() => {
    if (!panelOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") closePanel(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [panelOpen, closePanel]);

  // Lock body scroll while panel is open
  useEffect(() => {
    document.body.style.overflow = panelOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [panelOpen]);

  useEffect(() => {
    let didCancel = false;

    const applyPayload = (data: TeacherPayload) => {
      if (didCancel) return;
      setPayload(data);
      setLoading(false);
      setError(null);
    };

    const fetchFresh = async () => {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`, {
          method: "GET",
          headers: getAuthHeaders(),
        });
        if (!res.ok) return;
        const data: TeacherPayload = await res.json();
        setCachedTeacherDash(data);
        applyPayload(data);
      } catch { /* background refresh — ignore errors */ }
    };

    async function load(retry = true) {
      const cached = getCachedTeacherDash();
      if (cached) {
        applyPayload(cached as TeacherPayload);
        fetchMe().then(me => { if (!didCancel && me) setUserRole(me.role || ""); });
        fetchFresh();
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);

      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`, {
          method: "GET",
          headers: getAuthHeaders(),
          signal: controller.signal,
        });

        if (res.status === 401) { window.location.href = "/login"; return; }
        if (res.status === 400) {
          const json = await res.json().catch(() => null);
          setError(json?.error ?? "Bad request (400).");
          setLoading(false);
          return;
        }
        if (res.status === 404) { setError("Teacher not found."); setLoading(false); return; }
        if (!res.ok) throw new Error((await res.text()) || `Server returned ${res.status}`);

        const data: TeacherPayload = await res.json();
        setCachedTeacherDash(data);

        const me = await fetchMe();
        if (!didCancel && me) setUserRole(me.role || "");

        applyPayload(data);
      } catch (err: any) {
        if (didCancel) return;
        if (err?.name === "AbortError") {
          if (!navigator.onLine) { setError("Network offline. Check your connection."); setLoading(false); return; }
          if (retry) { setTimeout(() => load(false), 300); return; }
          setError("Request timed out. Try again.");
          setLoading(false);
          return;
        }
        if (retry) { setTimeout(() => load(false), 300); return; }
        setError(err?.message || "Failed to load teacher dashboard.");
        setLoading(false);
      } finally {
        clearTimeout(timeout);
      }
    }

    load(true);
    return () => { didCancel = true; };
  }, []);

  const handleImageUpdate = async (url: string) => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/image`, {
        method: "PUT",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: url }),
      });
      if (!res.ok) throw new Error("Failed to update profile image");
      if (payload) {
        setPayload({ ...payload, teacher: { ...payload.teacher, image_url: url } });
      }
    } catch (err) {
      console.error("Failed to update image:", err);
      setError("Failed to update profile image");
    }
  };

  return (
    <>
      <div className="flex-1 w-full bg-linear-to-b from-blue-50 to-gray-50 flex flex-col min-h-screen">
        <main className={hideHeader ? "p-4 sm:p-6 lg:p-8" : "p-4 sm:p-6 lg:p-8 pt-6"}>
          <div className="w-full">
            {loading && <div className="py-8 text-center text-gray-600">Loading teacher dashboard…</div>}

            {error && !loading && (
              <div className="bg-red-50 border border-red-100 text-red-700 p-4 rounded-md mb-6">{error}</div>
            )}

            {!loading && !error && payload && (
              <div className="mb-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
                  {payload.subjects.length === 0 ? (
                    <div className="col-span-full text-center text-gray-600 p-6 bg-white rounded-xl border">No subjects found.</div>
                  ) : (
                    payload.subjects.map((s) => (
                      <div
                        key={s.subjectId}
                        onClick={() => openPanel(s.subjectId)}
                        className="bg-white rounded-xl shadow-md border border-gray-100 hover:shadow-lg hover:border-blue-200 transition-all duration-300 h-full cursor-pointer select-none"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openPanel(s.subjectId); }}
                        aria-label={`View attendance for ${s.subjectCode} - ${s.subjectName}`}
                      >
                        <div className="p-4 flex flex-col h-full">
                          <div className="mb-3">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <div className="flex items-center gap-2 overflow-hidden">
                                <BookOpen size={16} className="text-blue-600 shrink-0" />
                                <h3 className="font-bold text-gray-800 truncate">
                                  {s.subjectCode} — {s.subjectName}
                                </h3>
                              </div>
                              {s.programCode && (
                                <span className="shrink-0 px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-bold uppercase tracking-wider border border-blue-100/50">
                                  {s.programCode}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600 mb-1">Students: {s.totalStudents}</p>
                          </div>

                          <div className="flex-1 grid grid-cols-2 gap-3 mb-3">
                            <div className="h-28 flex items-center justify-center">
                              <ClientPieChart
                                data={[
                                  {
                                    name: "Present",
                                    value: s.presentStudents,
                                    color: s.status === "good" ? "#10B981" : s.status === "warning" ? "#F59E0B" : "#EF4444",
                                  },
                                  {
                                    name: "Absent",
                                    value: Math.max(0, s.totalStudents - s.presentStudents),
                                    color: "#E5E7EB",
                                  },
                                ]}
                              />
                            </div>

                            <div className="space-y-2">
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-600">Classes:</span>
                                <span className="font-bold text-gray-800">{s.totalClasses}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-xs text-green-600">Present:</span>
                                <span className="font-bold text-green-700">{s.presentStudents}</span>
                              </div>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-gray-100">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-sm text-gray-600">Attendance:</span>
                              <span
                                className={`font-bold text-lg ${
                                  s.attendancePercentage >= 80
                                    ? "text-green-600"
                                    : s.attendancePercentage >= 70
                                    ? "text-yellow-600"
                                    : "text-red-600"
                                }`}
                              >
                                {s.attendancePercentage}%
                              </span>
                            </div>

                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full ${
                                  s.attendancePercentage >= 80
                                    ? "bg-green-500"
                                    : s.attendancePercentage >= 70
                                    ? "bg-yellow-500"
                                    : "bg-red-500"
                                }`}
                                style={{ width: `${Math.min(s.attendancePercentage, 100)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ── Attendance Panel Overlay ── */}
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300 ${
          panelOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={closePanel}
        aria-hidden="true"
      />

      {/* Slide-in panel */}
      <div
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-5xl bg-white shadow-2xl flex flex-col transition-transform duration-350 ease-in-out ${
          panelOpen ? "translate-x-0" : "translate-x-full"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Student Attendance Sheet"
      >
        {/* Panel header close strip */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white shrink-0">
          <span className="text-sm font-semibold text-gray-500 tracking-wide uppercase">Attendance Sheet</span>
          <button
            onClick={closePanel}
            className="p-2 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
            aria-label="Close panel"
          >
            <X size={20} />
          </button>
        </div>

        {/* Panel body — full attendance view */}
        <div className="flex-1 overflow-hidden">
          {selectedSubjectId && (
            <SubjectAttendanceView subjectId={selectedSubjectId} insidePanel />
          )}
        </div>
      </div>
    </>
  );
}
