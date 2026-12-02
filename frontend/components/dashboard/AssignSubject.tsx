"use client";

import React, { useState, useEffect } from "react";
import { BookOpen, UserPlus, Info, AlertCircle, CheckCircle2, ChevronDown } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

interface Department { id: string; name: string; }
interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; is_active?: boolean; }
interface Subject {
    id: string;
    subject_name: string;
    subject_code: string;
    is_elective: boolean;
}
interface Teacher {
    id: string;
    email: string;
    user_id: string;
    first_name: string;
    middle_name?: { string: string, valid: boolean } | string | null;
    last_name: string;
    employee_id: string;
}
interface Assignment {
    assignment_id: string;
    teacher_id: string;
    subject_id: string;
    subject_name: string;
    subject_code: string;
    program_name: string;
    semester_number: number;
    academic_year: string;
}

export default function AssignSubject() {
    // Cascading selection states
    const [departments, setDepartments] = useState<Department[]>([]);
    const [programs, setPrograms] = useState<Program[]>([]);
    const [semesters, setSemesters] = useState<Semester[]>([]);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [teachers, setTeachers] = useState<Teacher[]>([]);

    const [selectedTeacherDeptId, setSelectedTeacherDeptId] = useState("");
    const [selectedSubjectDeptId, setSelectedSubjectDeptId] = useState("");
    const [selectedProgramId, setSelectedProgramId] = useState("");
    const [selectedBatch, setSelectedBatch] = useState("");
    const [selectedSemesterId, setSelectedSemesterId] = useState("");
    const [selectedSubjectId, setSelectedSubjectId] = useState("");
    const [selectedTeacherId, setSelectedTeacherId] = useState("");

    // Lock setup for HODs
    const [userRole, setUserRole] = useState<string>("");
    const [lockedDeptId, setLockedDeptId] = useState<string | null>(null);

    // List of existing assignments for the selected teacher
    const [teacherAssignments, setTeacherAssignments] = useState<Assignment[]>([]);

    // UI flags
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

    const getAuthHeaders = () => {
        const token = document.cookie.split("; ").find(r => r.startsWith("access_token="))?.split("=")[1];
        return { Authorization: `Bearer ${token}` };
    };

    const showToast = (type: "success" | "error", msg: string) => {
        setToast({ type, msg });
        setTimeout(() => setToast(null), 3500);
    };

    // 1. Initial Load: Depts + User Role check
    useEffect(() => {
        const initData = async () => {
            try {
                let role = "";
                const meRes = await fetch(`${API}/v1/api/me`, { headers: getAuthHeaders() });
                if (meRes.ok) {
                    const meData = await meRes.json();
                    role = meData.role || "";
                    setUserRole(role);
                }

                const dRes = await fetch(`${API}/v1/api/departments`, { headers: getAuthHeaders() });
                if (!dRes.ok) throw new Error();
                const dData = await dRes.json();
                const depts = (dData.departments || [])
                    .filter((d: any) => d.name?.toLowerCase() !== "administrator")
                    .map((d: any) => ({ id: d.id, name: d.name }));
                setDepartments(depts);

                if (role === "hod") {
                    const tRes = await fetch(`${API}/v1/api/teacher/dashboard`, { headers: getAuthHeaders() });
                    if (tRes.ok) {
                        const tData = await tRes.json();
                        const deptId = tData.teacher.department_id;
                        if (deptId) {
                            setLockedDeptId(deptId);
                            // Set the subjects department to locked
                            setSelectedSubjectDeptId(deptId);
                        }
                    }
                }
            } catch {
                showToast("error", "Failed to load departments.");
            } finally {
                setLoading(false);
            }
        };
        initData();
    }, []);

    // 2. Cascade: Teacher Department -> Teachers
    useEffect(() => {
        if (!selectedTeacherDeptId) {
            setTeachers([]);
            setSelectedTeacherId("");
            setTeacherAssignments([]);
            return;
        }

        const loadTeachers = async () => {
            try {
                const tRes = await fetch(`${API}/v1/api/admin/teachers?dept_id=${selectedTeacherDeptId}`, { headers: getAuthHeaders() });
                if (tRes.ok) {
                    const tData = await tRes.json();
                    setTeachers(tData.teachers || []);
                }
            } catch {
                showToast("error", "Error loading teachers");
            }
        };
        loadTeachers();
    }, [selectedTeacherDeptId]);

    // 2. Cascade: Subject Department -> Programs
    useEffect(() => {
        if (!selectedSubjectDeptId) {
            setPrograms([]);
            setSelectedProgramId("");
            return;
        }

        const loadPrograms = async () => {
            try {
                const pRes = await fetch(`${API}/v1/api/programs?dept_id=${selectedSubjectDeptId}`, { headers: getAuthHeaders() });
                if (pRes.ok) {
                    const pData = await pRes.json();
                    setPrograms(pData.programs || []);
                }
            } catch {
                showToast("error", "Error loading programs");
            }
        };
        loadPrograms();
    }, [selectedSubjectDeptId]);

    // 3. Cascade: Program -> Semesters
    useEffect(() => {
        if (!selectedProgramId) {
            setSemesters([]);
            setSelectedBatch("");
            setSelectedSemesterId("");
            return;
        }
        const loadSemesters = async () => {
            try {
                const res = await fetch(`${API}/v1/api/semesters?program_id=${selectedProgramId}`, { headers: getAuthHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setSemesters(data.semesters || []);
                }
            } catch (err) { }
        };
        loadSemesters();
    }, [selectedProgramId]);

    // 4. Cascade: Semester -> Subjects
    useEffect(() => {
        if (!selectedSemesterId) {
            setSubjects([]);
            setSelectedSubjectId("");
            return;
        }
        const loadSubjects = async () => {
            try {
                const res = await fetch(`${API}/v1/api/subjects?semester_id=${selectedSemesterId}`, { headers: getAuthHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setSubjects(data.subjects || []);
                }
            } catch (err) { }
        };
        loadSubjects();
    }, [selectedSemesterId]);

    // 5. Teacher Selection -> Load assignments
    useEffect(() => {
        if (!selectedTeacherId) {
            setTeacherAssignments([]);
            return;
        }
        fetchTeacherAssignments(selectedTeacherId);
    }, [selectedTeacherId]);

    const fetchTeacherAssignments = async (teacherId: string) => {
        try {
            const res = await fetch(`${API}/v1/api/admin/teacher-subjects?teacher_id=${teacherId}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setTeacherAssignments(data.assignments || []);
            }
        } catch (err) { }
    };

    const handleAssign = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedTeacherId || !selectedSubjectId) {
            showToast("error", "Please select both a teacher and a subject.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${API}/v1/api/admin/assign-subject`, {
                method: "POST",
                headers: {
                    ...getAuthHeaders(),
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    teacher_id: selectedTeacherId,
                    subject_id: selectedSubjectId,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "Failed to assign subject");
            }
            showToast("success", "Subject assigned successfully!");
            setSelectedSubjectId("");
            fetchTeacherAssignments(selectedTeacherId);
        } catch (err: any) {
            showToast("error", err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleUnassign = async (subjectId: string) => {
        if (!window.confirm("Are you sure you want to unassign this subject?")) return;

        try {
            const res = await fetch(`${API}/v1/api/admin/assign-subject`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                body: JSON.stringify({
                    teacher_id: selectedTeacherId,
                    subject_id: subjectId,
                })
            });
            if (res.ok) {
                showToast("success", "Subject removed successfully");
                fetchTeacherAssignments(selectedTeacherId);
            } else {
                throw new Error("Failed to remove assignment");
            }
        } catch (err: any) {
            showToast("error", err.message);
        }
    };

    const uniqueBatches = Array.from(new Set(semesters.map(s => s.academic_year).filter(Boolean))).sort((a, b) => String(b).localeCompare(String(a)));
    const filteredSemesters = semesters.filter(s => s.academic_year === selectedBatch && s.is_active !== false).sort((a, b) => a.semester_number - b.semester_number);

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4 md:p-6">
            {toast && (
                <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white animate-in slide-in-from-top-2 ${toast.type === "success" ? "bg-green-500" : "bg-red-500"}`}>
                    {toast.type === "success" ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
                    <span className="font-medium">{toast.msg}</span>
                </div>
            )}

            <div className="max-w-6xl mx-auto space-y-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Assign Subjects</h1>
                    <p className="text-gray-500 mt-1">Allocate subjects to teachers in your department.</p>
                </div>

                <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 md:p-8">
                    {/* Teacher Selection Section */}
                    <div className="mb-6">
                        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">1. Select Teacher</h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Teacher Department */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Teacher's Department</label>
                                <div className="relative">
                                    <select
                                        value={selectedTeacherDeptId}
                                        onChange={(e) => setSelectedTeacherDeptId(e.target.value)}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={loading}
                                    >
                                        <option value="">{loading ? "Loading..." : "Select department"}</option>
                                        {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Teacher */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Teacher</label>
                                <div className="relative">
                                    <select
                                        value={selectedTeacherId}
                                        onChange={(e) => setSelectedTeacherId(e.target.value)}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={!selectedTeacherDeptId}
                                    >
                                        <option value="">{!selectedTeacherDeptId ? "Select department first" : "Select teacher"}</option>
                                        {teachers.map(t => {
                                            let midName = "";
                                            if (t.middle_name) {
                                                if (typeof t.middle_name === 'object' && t.middle_name.valid) {
                                                    midName = " " + t.middle_name.string;
                                                } else if (typeof t.middle_name === 'string') {
                                                    midName = " " + t.middle_name;
                                                }
                                            }
                                            return <option key={t.id} value={t.id}>{t.first_name}{midName} {t.last_name}</option>;
                                        })}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Subject Selection Section */}
                    <div className="pt-6 mb-8">
                        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4 border-b border-gray-100 pb-2">2. Allocate Subject</h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">

                            {/* Subject Department */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Program Dept.</label>
                                <div className="relative">
                                    <select
                                        value={selectedSubjectDeptId}
                                        onChange={(e) => setSelectedSubjectDeptId(e.target.value)}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60 disabled:cursor-not-allowed"
                                        disabled={loading || lockedDeptId !== null}
                                    >
                                        <option value="">{loading ? "Loading..." : "Select dept"}</option>
                                        {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Program */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Program</label>
                                <div className="relative">
                                    <select
                                        value={selectedProgramId}
                                        onChange={(e) => {
                                            setSelectedProgramId(e.target.value);
                                            setSelectedBatch("");
                                            setSelectedSemesterId("");
                                        }}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={!selectedSubjectDeptId}
                                    >
                                        <option value="">{!selectedSubjectDeptId ? "Select Dept" : "Select Program"}</option>
                                        {programs.map(p => <option key={p.id} value={p.id}>{p.program_code}</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Batch */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Batch</label>
                                <div className="relative">
                                    <select
                                        value={selectedBatch}
                                        onChange={(e) => {
                                            setSelectedBatch(e.target.value);
                                            setSelectedSemesterId("");
                                        }}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={!selectedProgramId || uniqueBatches.length === 0}
                                    >
                                        <option value="">{!selectedProgramId ? "Select Program" : "Select Batch"}</option>
                                        {uniqueBatches.map(b => <option key={b} value={b}>Batch {b}</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Semester */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Semester</label>
                                <div className="relative">
                                    <select
                                        value={selectedSemesterId}
                                        onChange={(e) => setSelectedSemesterId(e.target.value)}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={!selectedBatch}
                                    >
                                        <option value="">{!selectedBatch ? "Select Batch first" : "Select Semester"}</option>
                                        {filteredSemesters.map(s => <option key={s.id} value={s.id}>Semester {s.semester_number}</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Subject */}
                            <div className="space-y-1">
                                <label className="text-sm font-semibold text-gray-700">Subject</label>
                                <div className="relative">
                                    <select
                                        value={selectedSubjectId}
                                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                                        className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-gray-800 disabled:opacity-60"
                                        disabled={!selectedSemesterId}
                                    >
                                        <option value="">{!selectedSemesterId ? "Select Semester first" : "Select Subject"}</option>
                                        {subjects.map(s => <option key={s.id} value={s.id}>{s.subject_name} ({s.subject_code})</option>)}
                                    </select>
                                    <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <button
                                onClick={handleAssign}
                                disabled={submitting || !selectedTeacherId || !selectedSubjectId}
                                className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 disabled:cursor-not-allowed text-white font-medium rounded-xl transition-colors shadow-sm"
                            >
                                <UserPlus size={18} />
                                {submitting ? "Assigning..." : "Assign Subject"}
                            </button>
                        </div>
                    </div>

                    {/* Assigned Subjects Overview */}
                    {selectedTeacherId && (
                        <div className="pt-6 border-t border-gray-100">
                            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                <BookOpen className="text-blue-600" size={20} />
                                Currently Assigned Subjects
                            </h2>
                            {teacherAssignments.length === 0 ? (
                                <div className="bg-gray-50 rounded-xl border border-gray-200 p-8 text-center text-gray-500 shadow-sm border-dashed">
                                    No subjects assigned to this teacher yet.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {teacherAssignments.map(a => (
                                        <div key={a.assignment_id} className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow relative group">
                                            <div className="mb-2 pr-8">
                                                <h3 className="font-bold text-gray-900 truncate" title={a.subject_name}>{a.subject_name}</h3>
                                                <p className="text-sm text-gray-500">{a.subject_code}</p>
                                            </div>
                                            <div className="text-xs font-semibold text-blue-600 bg-blue-50 w-fit px-2 py-1 rounded-md mb-2 mt-3">
                                                {a.program_name} • Sem {a.semester_number} • {a.academic_year}
                                            </div>
                                            <button
                                                onClick={() => handleUnassign(a.subject_id)}
                                                className="absolute top-4 right-4 text-xs font-medium text-red-500 hover:bg-red-50 px-2 py-1 rounded transition-colors opacity-0 group-hover:opacity-100"
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
