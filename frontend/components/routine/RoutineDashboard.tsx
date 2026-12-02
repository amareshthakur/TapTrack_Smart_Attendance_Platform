"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import RoutineSelector from "./RoutineSelector";
import TimetableGrid from "./TimetableGrid";
import { getAuthHeaders } from "@/lib/auth";
import { Calendar, Plus, Trash2, Filter, Building2 } from "lucide-react";

function RoutineDashboard({ role, isManageMode = false, hideHamburger = false }: { role: "ADMIN" | "HOD" | "TEACHER" | "STUDENT" | "CR" | "VCR", isManageMode?: boolean, hideHamburger?: boolean }) {
    const [isEditMode, setIsEditMode] = useState(isManageMode);
    const [selectedRoutine, setSelectedRoutine] = useState<any>(null);
    const [slots, setSlots] = useState<any[]>([]);
    const [allRoutines, setAllRoutines] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    type SelectorData = { programId: string; batchId: string; semesterId: string; shift: string; block: string; classroomId: string; classroomName: string; };
    const STORAGE_KEY = `routine_selector_${role}`;
    const savedSelector: SelectorData | null = typeof window !== "undefined"
        ? (() => { try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null") as SelectorData; } catch { return null; } })()
        : null;

    const [selectorData, setSelectorData] = useState<SelectorData>(savedSelector ?? {
        programId: "",
        batchId: "",
        semesterId: "",
        shift: isManageMode ? "" : "MORNING",
        block: "",
        classroomId: "",
        classroomName: "",
    });
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const [departments, setDepartments] = useState<any[]>([]);

    const [adminName, setAdminName] = useState<string>("");
    const [adminEmail, setAdminEmail] = useState<string>("");
    const [department, setDepartment] = useState<string>("Administrator");
    const [departmentId, setDepartmentId] = useState<string>("");
    const [imageUrl, setImageUrl] = useState<string>("");
    const [employeeId, setEmployeeId] = useState<string>("");
    const [realUserRole, setRealUserRole] = useState<string>(role === "ADMIN" ? "Administrator" : role);
    const hodDefaultAppliedRef = useRef(false);

    // Persist selector state so filters survive navigation
    useEffect(() => {
        try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selectorData)); } catch { }
    }, [selectorData]);

    // Auto-populate block/classroomId from loaded slots (works in both view and edit modes)
    useEffect(() => {
        if (slots.length > 0 && (!selectorData.block || !selectorData.classroomId)) {
            const slotWithClassroom = slots.find((s: any) => s.classroom_id);
            if (slotWithClassroom) {
                setSelectorData((prev: typeof selectorData) => ({
                    ...prev,
                    block: slotWithClassroom.block || prev.block,
                    classroomId: slotWithClassroom.classroom_id || prev.classroomId,
                    classroomName: slotWithClassroom.room_number || prev.classroomName,
                }));
            }
        }
    }, [slots]);

    const fetchRoutine = useCallback(async () => {
        if (!selectorData.semesterId || !selectorData.shift) return;
        setLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${selectorData.semesterId}&shift=${selectorData.shift}`,
                { headers: getAuthHeaders() }
            );
            if (res.ok) {
                const data = await res.json();
                setSelectedRoutine(data.routine);
                setSlots(data.slots || []);
            } else {
                setSelectedRoutine(null);
                setSlots([]);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [selectorData.semesterId, selectorData.shift]);

    useEffect(() => {
        fetchRoutine();
    }, [fetchRoutine]);

    /* Explicit refetch after add/delete slot so the grid always updates with current routine. */
    const refetchCurrentRoutine = useCallback(async () => {
        if (!selectorData.semesterId || !selectorData.shift) return;
        setLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${selectorData.semesterId}&shift=${selectorData.shift}`,
                { headers: getAuthHeaders() }
            );
            if (res.ok) {
                const data = await res.json();
                setSelectedRoutine(data.routine);
                setSlots(data.slots || []);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [selectorData.semesterId, selectorData.shift]);

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                // Fetch admin/HOD profile info. (Teacher endpoint is generic for staff)
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`,
                    { headers: getAuthHeaders() }
                );

                if (res.ok) {
                    const data = await res.json();
                    if (data.teacher) {
                        setAdminName(data.teacher.name || "Admin");
                        setAdminEmail(data.teacher.email || "");
                        setDepartment(data.teacher.department || "Administrator");
                        setDepartmentId(data.teacher.department_id || "");
                        setImageUrl(data.teacher.image_url || "");
                        setEmployeeId(data.teacher.employee_id || "");
                    }
                }

                // Fetch actual role from /me API for HOD etc.
                const meRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/me`, { headers: getAuthHeaders() });
                if (meRes.ok) {
                    const meData = await meRes.json();
                    if (meData.role) {
                        setRealUserRole(meData.role);
                    }
                }

                if (role === "ADMIN") {
                    try {
                        const deptRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/departments`, { headers: getAuthHeaders() });
                        if (deptRes.ok) {
                            const deptData = await deptRes.json();
                            const allDepts = deptData.departments || deptData || [];
                            const filteredDepts = allDepts.filter((d: any) => d.name && d.name.toLowerCase() !== "administrator");
                            setDepartments(filteredDepts);
                            if (filteredDepts.length > 0 && !departmentId) {
                                setDepartmentId(filteredDepts[0].id);
                                setDepartment(filteredDepts[0].name);
                            }
                        }
                    } catch (e) {
                        console.error("Failed to fetch departments", e);
                    }
                }
            } catch (err: any) {
                console.error("Failed to fetch dashboard data:", err);
            }
        };

        if (role === "ADMIN" || role === "TEACHER" || role === "HOD") {
            fetchDashboard();
        }
    }, [role]);

    useEffect(() => {
        if (!departmentId && role !== "ADMIN") return;
        const fetchAllRoutines = async () => {
            try {
                let url = `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/list`;
                if (role !== "ADMIN" || departmentId) {
                    url += `?dept_id=${departmentId}`;
                }
                // To support ADMIN we might need to update the backend, but for HOD dept_id works.
                const res = await fetch(url, { headers: getAuthHeaders() });
                if (!res.ok) return;
                const data = await res.json();
                setAllRoutines(data.routines || []);

                // If we also want to auto-select the first routine...
                if (role === "HOD" && !hodDefaultAppliedRef.current && !isManageMode) {
                    const list = data.routines || [];
                    if (list.length === 0) return;
                    const first = list[0];
                    if (!first.semester_id) return;
                    hodDefaultAppliedRef.current = true;
                    setSelectorData((prev: typeof selectorData) => ({
                        ...prev,
                        programId: first.program_id,
                        batchId: first.academic_year,
                        semesterId: first.semester_id,
                        shift: first.shift || "MORNING",
                    }));
                }
            } catch (err) {
                console.error("Failed to load routines list:", err);
            }
        };
        fetchAllRoutines();
    }, [role, departmentId, isManageMode]);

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

    const handleCreateRoutine = async () => {
        if (!selectorData.semesterId || !selectorData.shift) return;
        setLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines`, {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    semester_id: selectorData.semesterId,
                    shift: selectorData.shift,
                }),
            });
            if (res.ok) {
                fetchRoutine();
            } else {
                console.error("Failed to create routine");
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const confirmDeleteRoutine = async () => {
        if (!selectedRoutine?.id) return;

        setShowDeleteModal(false);
        setLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/${selectedRoutine.id}`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                setSelectedRoutine(null);
                setSlots([]);
                setAllRoutines(prev => prev.filter(r => r.id !== selectedRoutine.id));
                alert("Routine deleted successfully.");
            } else {
                const errData = await res.json();
                alert(errData.error || "Failed to delete routine");
            }
        } catch (err) {
            console.error(err);
            alert("An error occurred while deleting the routine.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex-1 w-full bg-slate-50 flex flex-col min-h-screen">
            <main className="p-4 sm:p-6 lg:p-8 flex-1 flex flex-col gap-6">
                {/* Admin Department Selector */}
                {role === "ADMIN" && (
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                        <div className="text-gray-700 font-semibold text-sm">Department</div>
                        <select
                            className="w-full sm:w-auto bg-white border border-gray-200 text-gray-800 py-2.5 px-4 rounded-xl shadow-sm hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 font-medium transition-all"
                            value={departmentId}
                            onChange={(e) => {
                                setDepartmentId(e.target.value);
                                const d = departments.find(d => d.id === e.target.value);
                                if (d) setDepartment(d.name);
                                setSelectorData(prev => ({ ...prev, programId: "", batchId: "", semesterId: "" }));
                            }}
                        >
                            <option value="">Select Department</option>
                            {departments.map(d => (
                                <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                        </select>
                    </div>
                )}

                {/* Selector Panel */}
                <RoutineSelector
                    role={role}
                    departmentId={departmentId}
                    data={selectorData}
                    onChange={setSelectorData}
                />

                {/* Derived Filtered Routines */}
                {(() => {
                    const filteredRoutines = allRoutines.filter((r) => {
                        if (selectorData.programId && r.program_id !== selectorData.programId) return false;
                        if (selectorData.batchId && r.academic_year !== selectorData.batchId) return false;
                        if (selectorData.semesterId && r.semester_id !== selectorData.semesterId) return false;
                        if (selectorData.shift && r.shift !== selectorData.shift) return false;
                        return true;
                    });

                    return (
                        <div className="flex-1 bg-white p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-100 flex flex-col min-h-[480px]">
                            {loading ? (
                                <div className="flex flex-1 items-center justify-center">Loading...</div>
                            ) : (!selectorData.semesterId || !selectorData.shift) ? (
                                // Need at least semester + shift to show the grid
                                <div className="flex-1">
                                    <div className="flex flex-1 flex-col mt-4">
                                            {filteredRoutines.length > 0 ? (
                                                <div className="w-full">
                                                    <div className="mb-4">
                                                        <h3 className="text-lg font-bold text-gray-800">Available Routines ({filteredRoutines.length})</h3>
                                                        <p className="text-sm text-gray-500">Select a routine below to auto-fill the filters.</p>
                                                    </div>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                                                        {filteredRoutines.map((r: any) => (
                                                            <div
                                                                key={r.id}
                                                                onClick={() => {
                                                                    setSelectorData(prev => ({
                                                                        ...prev,
                                                                        programId: r.program_id,
                                                                        batchId: String(r.academic_year),
                                                                        semesterId: r.semester_id,
                                                                        shift: r.shift
                                                                    }));
                                                                }}
                                                                className="p-4 border border-gray-100 rounded-xl bg-white shadow-sm hover:shadow-md hover:border-indigo-200 transition-all cursor-pointer group"
                                                            >
                                                                <div className="flex justify-between items-start mb-2">
                                                                    <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg tracking-wide uppercase">
                                                                        {r.program_code || r.program_name}
                                                                    </span>
                                                                    <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-lg">
                                                                        {r.shift}
                                                                    </span>
                                                                </div>
                                                                <div className="mt-4">
                                                                    <h4 className="font-bold text-gray-800 text-lg group-hover:text-indigo-600 transition-colors">Semester {r.semester_number}</h4>
                                                                    <p className="text-gray-500 text-sm mt-1">Batch {r.academic_year}</p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-1 items-center justify-center text-gray-500 flex-col gap-4 py-12">
                                                    <Filter size={48} className="text-gray-300 mb-2" />
                                                    <p className="text-lg font-semibold">No routines found</p>
                                                    <p className="text-sm text-gray-400">Try adjusting your filters or selecting a different department.</p>
                                                </div>
                                            )}
                                    </div>
                                </div>
                            ) : selectedRoutine ? (
                                // ROUTINE EXISTS
                                <div className="flex-1 flex flex-col gap-6 animate-in fade-in duration-300">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Class Routine</h2>
                                            <p className="text-sm text-gray-500 mt-1 flex items-center gap-2">
                                                <Building2 size={14} />
                                                {selectorData.block ? `Block ${selectorData.block} • ` : ""}Room {selectorData.classroomName || "Selected Room"}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3 flex-wrap">
                                            {/* Edit Toggle for HOD/ADMIN */}
                                            {(role === "ADMIN" || role === "HOD") && isManageMode && (
                                                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full shadow-sm border border-gray-100">
                                                    <span className={`text-sm font-semibold transition-colors ${!isEditMode ? "text-blue-600" : "text-gray-400"}`}>View</span>
                                                    <button
                                                        onClick={() => setIsEditMode(!isEditMode)}
                                                        className={`relative w-14 h-7 rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 ${isEditMode ? "bg-amber-500" : "bg-gray-300"}`}
                                                        aria-label="Toggle edit mode"
                                                    >
                                                        <span className={`absolute top-0.5 left-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-transform duration-300 ${isEditMode ? "translate-x-7" : "translate-x-0"}`} />
                                                    </button>
                                                    <span className={`text-sm font-semibold transition-colors ${isEditMode ? "text-amber-600" : "text-gray-400"}`}>Edit</span>
                                                </div>
                                            )}
                                            {/* Delete button — only in edit mode */}
                                            {(role === "ADMIN" || role === "HOD") && isManageMode && isEditMode && (
                                                <button
                                                    onClick={() => setShowDeleteModal(true)}
                                                    className="px-4 py-2 bg-red-50 text-red-600 font-semibold rounded-xl hover:bg-red-100 transition-colors flex items-center gap-2 border border-red-100 text-sm"
                                                >
                                                    <Trash2 size={15} />
                                                    Delete Routine
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* The interactive Weekly Grid */}
                                    <TimetableGrid
                                        routine={selectedRoutine}
                                        slots={slots}
                                        role={role}
                                        onSlotUpdate={refetchCurrentRoutine}
                                        selectorData={selectorData}
                                        isManageMode={isManageMode && isEditMode}
                                    />
                                </div>
                            ) : (
                                // ROUTINE DOES NOT EXIST FOR SELECTION
                                <div className="flex flex-1 items-center justify-center text-gray-500 flex-col gap-6 bg-gray-50/50 rounded-2xl border-2 border-dashed border-gray-200 m-4">
                                    <div className="p-5 bg-white rounded-full shadow-sm">
                                        <Calendar size={48} className="text-gray-300" />
                                    </div>
                                    <div className="text-center">
                                        <h3 className="text-xl font-bold text-gray-800 mb-2">No Routine Found</h3>
                                        <p className="text-gray-500 max-w-sm">There is no class routine configured for this semester and shift.</p>
                                    </div>
                                    {(role === "ADMIN" || role === "HOD") && isManageMode && isEditMode && selectorData.semesterId && (
                                        <button
                                            onClick={handleCreateRoutine}
                                            className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 hover:shadow-indigo-300 hover:-translate-y-0.5 active:scale-95 transition-all flex items-center gap-2"
                                        >
                                            <Plus size={20} />
                                            Create New Routine
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })()}
            </main>

            {/* Custom Delete Confirmation Modal */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6">
                            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-red-100 text-red-600 rounded-full mb-4">
                                <Trash2 size={32} />
                            </div>
                            <h2 className="text-2xl font-bold text-center text-gray-900 mb-2">Delete Routine?</h2>
                            <p className="text-center text-gray-600 mb-6">
                                Are you absolutely sure you want to delete this class routine? This will permanently erase the routine and <strong>ALL</strong> associated class slots immediately. This cannot be undone.
                            </p>
                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => setShowDeleteModal(false)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={confirmDeleteRoutine}
                                    className="flex-1 px-4 py-2.5 bg-red-600 text-white font-bold rounded-xl shadow-lg shadow-red-200 hover:bg-red-700 hover:shadow-red-300 transition-all active:scale-95"
                                >
                                    Yes, Delete It
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default RoutineDashboard;
