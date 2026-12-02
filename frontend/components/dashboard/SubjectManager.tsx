// components/dashboard/SubjectManager.tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { getAuthHeaders } from "@/lib/auth";
import {
    BookOpen,
    Plus,
    Trash2,
    ChevronDown,
    Loader2,
    CheckCircle2,
    AlertCircle,
    BookMarked,
} from "lucide-react";

interface Department {
    id: string;
    name: string;
}

interface Program {
    id: string;
    dept_id: string;
    program_name: string;
    program_code: string;
}

interface Semester {
    id: string;
    program_id: string;
    semester_number: number;
    academic_year: string;
    is_active: boolean;
}

interface Subject {
    id: string;
    subject_name: string;
    subject_code: string;
    semester_id: string;
    program_id: string;
    is_elective: boolean;
}

const API = process.env.NEXT_PUBLIC_API_URL;

function capitalize(str: string) {
    return str
        .split(" ")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
}

export default function SubjectManager() {
    // Cascading selects
    const [departments, setDepartments] = useState<Department[]>([]);
    const [programs, setPrograms] = useState<Program[]>([]);
    const [semesters, setSemesters] = useState<Semester[]>([]);
    const [subjects, setSubjects] = useState<Subject[]>([]);

    const [selectedDeptId, setSelectedDeptId] = useState("");
    const [selectedProgramId, setSelectedProgramId] = useState("");
    const [selectedBatch, setSelectedBatch] = useState("");
    const [selectedSemesterId, setSelectedSemesterId] = useState("");

    // User Role and Dept Lock
    const [userRole, setUserRole] = useState<string>("");
    const [lockedDeptId, setLockedDeptId] = useState<string | null>(null);

    // Form
    const [subjectName, setSubjectName] = useState("");
    const [subjectCode, setSubjectCode] = useState("");
    const [isElective, setIsElective] = useState(false);

    // UI state
    const [loadingDepts, setLoadingDepts] = useState(true);
    const [loadingPrograms, setLoadingPrograms] = useState(false);
    const [loadingSemesters, setLoadingSemesters] = useState(false);
    const [loadingSubjects, setLoadingSubjects] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const [toast, setToast] = useState<{
        type: "success" | "error";
        msg: string;
    } | null>(null);

    const showToast = (type: "success" | "error", msg: string) => {
        setToast({ type, msg });
        setTimeout(() => setToast(null), 3500);
    };

    // Load departments and user details
    useEffect(() => {
        const load = async () => {
            try {
                // Fetch user role first
                let role = "";
                try {
                    const meRes = await fetch(`${API}/v1/api/me`, { headers: getAuthHeaders() });
                    if (meRes.ok) {
                        const meData = await meRes.json();
                        role = meData.role || "";
                        setUserRole(role);
                    }
                } catch { }

                // Fetch departments
                const res = await fetch(`${API}/v1/api/departments`, {
                    headers: getAuthHeaders(),
                });
                if (!res.ok) throw new Error();
                const data = await res.json();
                const depts: Department[] = (data.departments || [])
                    .filter((d: any) => d.name?.toLowerCase() !== "administrator")
                    .map((d: any) => ({ id: d.id, name: d.name }));
                setDepartments(depts);

                // If HOD, fetch their department and lock it
                if (role === "hod") {
                    try {
                        const tRes = await fetch(`${API}/v1/api/teacher/dashboard`, { headers: getAuthHeaders() });
                        if (tRes.ok) {
                            const tData = await tRes.json();
                            const deptId = tData.teacher.department_id;
                            if (deptId) {
                                setLockedDeptId(deptId);
                                setSelectedDeptId(deptId);
                            }
                        }
                    } catch { }
                }
            } catch {
                showToast("error", "Failed to load initial data");
            } finally {
                setLoadingDepts(false);
            }
        };
        load();
    }, []);

    // Load programs when dept changes
    useEffect(() => {
        if (!selectedDeptId) {
            setPrograms([]);
            setSelectedProgramId("");
            setSemesters([]);
            setSelectedBatch("");
            setSelectedSemesterId("");
            setSubjects([]);
            return;
        }
        setLoadingPrograms(true);
        const load = async () => {
            try {
                const res = await fetch(
                    `${API}/v1/api/programs?dept_id=${selectedDeptId}`,
                    { headers: getAuthHeaders() }
                );
                if (!res.ok) throw new Error();
                const data = await res.json();
                setPrograms(data.programs || []);
                setSelectedProgramId("");
                setSemesters([]);
                setSelectedBatch("");
                setSelectedSemesterId("");
                setSubjects([]);
            } catch {
                showToast("error", "Failed to load programs");
            } finally {
                setLoadingPrograms(false);
            }
        };
        load();
    }, [selectedDeptId]);

    // Load semesters when program changes
    useEffect(() => {
        if (!selectedProgramId) {
            setSemesters([]);
            setSelectedBatch("");
            setSelectedSemesterId("");
            setSubjects([]);
            return;
        }
        setLoadingSemesters(true);
        const load = async () => {
            try {
                const res = await fetch(
                    `${API}/v1/api/semesters?program_id=${selectedProgramId}`,
                    { headers: getAuthHeaders() }
                );
                if (!res.ok) throw new Error();
                const data = await res.json();
                setSemesters(data.semesters || []);
                setSelectedBatch("");
                setSelectedSemesterId("");
                setSubjects([]);
            } catch {
                showToast("error", "Failed to load semesters");
            } finally {
                setLoadingSemesters(false);
            }
        };
        load();
    }, [selectedProgramId]);

    // Load subjects when semester changes
    const loadSubjects = useCallback(async (semesterId: string) => {
        if (!semesterId) return;
        setLoadingSubjects(true);
        try {
            const res = await fetch(
                `${API}/v1/api/subjects?semester_id=${semesterId}`,
                { headers: getAuthHeaders() }
            );
            if (!res.ok) throw new Error();
            const data = await res.json();
            setSubjects(data.subjects || []);
        } catch {
            showToast("error", "Failed to load subjects");
        } finally {
            setLoadingSubjects(false);
        }
    }, []);

    useEffect(() => {
        loadSubjects(selectedSemesterId);
    }, [selectedSemesterId, loadSubjects]);

    const handleAddSubject = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSemesterId || !selectedProgramId) {
            showToast("error", "Please select department, program, and semester first");
            return;
        }
        if (!subjectName.trim() || !subjectCode.trim()) {
            showToast("error", "Subject name and code are required");
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch(`${API}/v1/api/admin/subjects`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...getAuthHeaders() },
                body: JSON.stringify({
                    semester_id: selectedSemesterId,
                    program_id: selectedProgramId,
                    subject_name: subjectName.trim(),
                    subject_code: subjectCode.trim().toUpperCase(),
                    is_elective: isElective,
                }),
            });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error((err as any).error || "Failed to create subject");
            }
            showToast("success", "Subject added successfully!");
            setSubjectName("");
            setSubjectCode("");
            setIsElective(false);
            loadSubjects(selectedSemesterId);
        } catch (e: any) {
            showToast("error", e.message || "Failed to add subject");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (subjectId: string) => {
        if (!confirm("Delete this subject? This cannot be undone.")) return;
        setDeletingId(subjectId);
        try {
            const res = await fetch(`${API}/v1/api/admin/subjects/${subjectId}`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });
            if (!res.ok) throw new Error("Failed to delete");
            showToast("success", "Subject deleted!");
            setSubjects((prev) => prev.filter((s) => s.id !== subjectId));
        } catch {
            showToast("error", "Failed to delete subject");
        } finally {
            setDeletingId(null);
        }
    };

    const selectedSemester = semesters.find((s) => s.id === selectedSemesterId);

    // Derived unique batches from loaded semesters safely
    const uniqueBatches = Array.from(new Set(
        semesters
            .map(s => s.academic_year)
            .filter(Boolean)
    )).sort((a, b) => String(b).localeCompare(String(a)));

    // Filtered semesters for the selected batch
    const filteredSemesters = semesters
        .filter(s => s.academic_year === selectedBatch)
        .sort((a, b) => a.semester_number - b.semester_number);

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4 md:p-6">
            {/* Toast Notification */}
            {toast && (
                <div
                    className={`fixed top-4 right-4 z-[200] flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl text-white transition-all duration-300 animate-in slide-in-from-right ${toast.type === "success" ? "bg-green-600" : "bg-red-600"
                        }`}
                >
                    {toast.type === "success" ? (
                        <CheckCircle2 size={20} />
                    ) : (
                        <AlertCircle size={20} />
                    )}
                    <span className="font-medium">{toast.msg}</span>
                </div>
            )}

            <div className="max-w-5xl mx-auto space-y-6">

                {/* Header */}
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-3 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl shadow-lg">
                        <BookMarked className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Subject Management</h1>
                        <p className="text-sm text-gray-500">
                            Add and manage subjects for each program &amp; semester
                        </p>
                    </div>
                </div>

                {/* Cascading Selectors */}
                <div className="bg-white rounded-2xl shadow-md border border-gray-100 p-6">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
                        Filter by Program &amp; Semester
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        {/* Department */}
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-700">Department</label>
                            <div className="relative">
                                <select
                                    value={selectedDeptId}
                                    onChange={(e) => setSelectedDeptId(e.target.value)}
                                    className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium text-gray-800 disabled:opacity-60"
                                    disabled={loadingDepts || lockedDeptId !== null}
                                >
                                    <option value="">
                                        {loadingDepts ? "Loading..." : "Select department"}
                                    </option>
                                    {departments.map((d) => (
                                        <option key={d.id} value={d.id}>
                                            {capitalize(d.name)}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown
                                    size={16}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                />
                            </div>
                        </div>

                        {/* Program */}
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-700">Program</label>
                            <div className="relative">
                                <select
                                    value={selectedProgramId}
                                    onChange={(e) => setSelectedProgramId(e.target.value)}
                                    className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium text-gray-800 disabled:opacity-60"
                                    disabled={!selectedDeptId || loadingPrograms}
                                >
                                    <option value="">
                                        {loadingPrograms
                                            ? "Loading..."
                                            : !selectedDeptId
                                                ? "Select department first"
                                                : "Select program"}
                                    </option>
                                    {programs.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.program_code} — {capitalize(p.program_name)}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown
                                    size={16}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                />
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
                                        setSelectedSemesterId(""); // reset semester on batch change
                                    }}
                                    className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium text-gray-800 disabled:opacity-60"
                                    disabled={!selectedProgramId || loadingSemesters || uniqueBatches.length === 0}
                                >
                                    <option value="">
                                        {loadingSemesters
                                            ? "Loading..."
                                            : !selectedProgramId
                                                ? "Select program"
                                                : "Select batch"}
                                    </option>
                                    {uniqueBatches.map((batch) => (
                                        <option key={batch} value={batch}>
                                            Batch {batch}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown
                                    size={16}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                />
                            </div>
                        </div>

                        {/* Semester */}
                        <div className="space-y-1">
                            <label className="text-sm font-semibold text-gray-700">Semester</label>
                            <div className="relative">
                                <select
                                    value={selectedSemesterId}
                                    onChange={(e) => setSelectedSemesterId(e.target.value)}
                                    className="w-full appearance-none h-11 px-4 pr-10 rounded-xl border border-gray-200 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm font-medium text-gray-800 disabled:opacity-60"
                                    disabled={!selectedBatch || loadingSemesters}
                                >
                                    <option value="">
                                        {loadingSemesters
                                            ? "Loading..."
                                            : !selectedBatch
                                                ? "Select batch first"
                                                : "Select semester"}
                                    </option>
                                    {filteredSemesters.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            Semester {s.semester_number}
                                        </option>
                                    ))}

                                </select>
                                <ChevronDown
                                    size={16}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Add Subject Form */}
                {selectedSemesterId && (
                    <div className="bg-white rounded-2xl shadow-md border border-blue-100 p-6">
                        <h2 className="text-sm font-semibold text-blue-700 uppercase tracking-wider mb-4 flex items-center gap-2">
                            <Plus size={16} />
                            Add Subject to Semester {selectedSemester?.semester_number}
                        </h2>
                        <form onSubmit={handleAddSubject} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-sm font-semibold text-gray-700">
                                        Subject Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={subjectName}
                                        onChange={(e) => setSubjectName(e.target.value)}
                                        placeholder="e.g. Engineering Mathematics I"
                                        className="w-full h-11 px-4 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                        required
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-sm font-semibold text-gray-700">
                                        Subject Code *
                                    </label>
                                    <input
                                        type="text"
                                        value={subjectCode}
                                        onChange={(e) => setSubjectCode(e.target.value)}
                                        placeholder="e.g. SH551"
                                        className="w-full h-11 px-4 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm uppercase"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={isElective}
                                        onChange={(e) => setIsElective(e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                                    <span className="ml-3 text-sm font-medium text-gray-700">
                                        Elective Subject
                                    </span>
                                </label>
                            </div>

                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {submitting ? (
                                        <Loader2 size={18} className="animate-spin" />
                                    ) : (
                                        <Plus size={18} />
                                    )}
                                    {submitting ? "Adding..." : "Add Subject"}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* Subjects List */}
                {selectedSemesterId && (
                    <div className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                                <BookOpen size={18} className="text-blue-600" />
                                Subjects
                                {subjects.length > 0 && (
                                    <span className="ml-1 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">
                                        {subjects.length}
                                    </span>
                                )}
                            </h2>
                            {loadingSubjects && (
                                <Loader2 size={18} className="animate-spin text-blue-400" />
                            )}
                        </div>

                        {loadingSubjects ? (
                            <div className="py-12 flex items-center justify-center">
                                <div className="flex flex-col items-center gap-3 text-gray-400">
                                    <Loader2 size={32} className="animate-spin" />
                                    <span className="text-sm">Loading subjects...</span>
                                </div>
                            </div>
                        ) : subjects.length === 0 ? (
                            <div className="py-12 flex flex-col items-center justify-center gap-3 text-gray-400">
                                <BookOpen size={40} className="opacity-30" />
                                <p className="text-sm font-medium">
                                    No subjects for this semester yet
                                </p>
                                <p className="text-xs text-gray-400">
                                    Add the first subject using the form above
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-50">
                                {subjects.map((subject, idx) => (
                                    <div
                                        key={subject.id}
                                        className="flex items-center justify-between px-6 py-4 hover:bg-gray-50 transition-colors group"
                                    >
                                        <div className="flex items-center gap-4 min-w-0">
                                            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-blue-700 font-bold text-sm">
                                                {idx + 1}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-semibold text-gray-800 text-sm">
                                                        {subject.subject_name}
                                                    </span>
                                                    {subject.is_elective && (
                                                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                                                            Elective
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-xs font-mono text-gray-400">
                                                    {subject.subject_code}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => handleDelete(subject.id)}
                                            disabled={deletingId === subject.id}
                                            className="flex-shrink-0 p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all duration-150 opacity-0 group-hover:opacity-100 disabled:opacity-50"
                                            title="Delete subject"
                                        >
                                            {deletingId === subject.id ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : (
                                                <Trash2 size={16} />
                                            )}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Empty state when no semester selected */}
                {!selectedSemesterId && !loadingDepts && (
                    <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 py-16 flex flex-col items-center gap-4 text-center">
                        <div className="p-4 bg-gray-50 rounded-2xl">
                            <BookOpen size={40} className="text-gray-300" />
                        </div>
                        <div>
                            <p className="font-semibold text-gray-500">
                                Select a department, program, and semester
                            </p>
                            <p className="text-sm text-gray-400 mt-1">
                                to view and manage subjects
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
