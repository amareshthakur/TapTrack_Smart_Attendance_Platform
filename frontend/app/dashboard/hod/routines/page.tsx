"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
    ArrowLeft, Eye, Pencil, Plus, Trash2, Calendar, Filter,
    Building2, ChevronDown, Loader2, BookOpen, Clock, X, Save,
    AlertTriangle, CheckCircle2
} from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";
import TimetableGrid from "@/components/routine/TimetableGrid";

/* ═══════════════════════════════════════════
   View / Edit Toggle
   ═══════════════════════════════════════════ */
const ViewEditToggle = ({ isEditMode, onToggle }: { isEditMode: boolean; onToggle: () => void }) => (
    <div className="flex items-center gap-3">
        <span className={`text-sm font-semibold transition-colors duration-300 ${!isEditMode ? "text-blue-700" : "text-gray-400"}`}>View</span>
        <button
            onClick={onToggle}
            className={`relative w-[52px] h-[28px] rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 shadow-inner ${isEditMode
                ? "bg-gradient-to-r from-amber-400 to-orange-500 focus:ring-amber-400"
                : "bg-gradient-to-r from-blue-500 to-indigo-600 focus:ring-blue-400"
                }`}
            aria-label={isEditMode ? "Switch to View mode" : "Switch to Edit mode"}
        >
            <div className={`absolute top-[3px] w-[22px] h-[22px] rounded-full bg-white shadow-lg flex items-center justify-center transition-all duration-300 ease-in-out ${isEditMode ? "left-[27px]" : "left-[3px]"}`}>
                {isEditMode ? <Pencil size={11} className="text-amber-600" /> : <Eye size={11} className="text-blue-600" />}
            </div>
        </button>
        <span className={`text-sm font-semibold transition-colors duration-300 ${isEditMode ? "text-amber-700" : "text-gray-400"}`}>Edit</span>
    </div>
);

/* ═══════════════════════════════════════════
   Reusable Select
   ═══════════════════════════════════════════ */
const StyledSelect = ({ label, value, onChange, disabled, children, className = "" }: {
    label?: string; value: string; onChange: (v: string) => void;
    disabled?: boolean; children: React.ReactNode; className?: string;
}) => (
    <div className={className}>
        {label && <label className="block text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{label}</label>}
        <div className="relative">
            <select
                className="w-full appearance-none bg-white border border-gray-200 text-gray-800 py-2.5 pl-4 pr-10 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 font-medium disabled:opacity-50 disabled:bg-gray-50 transition-all text-sm"
                value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
            >{children}</select>
            <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
    </div>
);

/* ═══════════════════════════════════════════
   Types
   ═══════════════════════════════════════════ */
interface RoutineCard {
    id: string; semester_id: string; shift: string; semester_number: number;
    program_id: string; academic_year: string; program_name: string;
    program_code: string | { String: string; Valid: boolean };
}
interface Classroom { id: string; room_number: string; block: string; }

/* ═══════════════════════════════════════════
   Main Page
   ═══════════════════════════════════════════ */
export default function HODRoutinePage() {
    const [isEditMode, setIsEditMode] = useState(false);
    const [loading, setLoading] = useState(true);
    const [departmentId, setDepartmentId] = useState("");
    const [allRoutines, setAllRoutines] = useState<RoutineCard[]>([]);
    const savedRoutineId = typeof window !== "undefined"
        ? (() => { try { return sessionStorage.getItem("hod_selected_routine_id") || null; } catch { return null; } })()
        : null;
    const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(savedRoutineId);
    const [routineData, setRoutineData] = useState<any>(null);
    const [slots, setSlots] = useState<any[]>([]);
    const [routineLoading, setRoutineLoading] = useState(false);

    // Modals
    const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showEditModal, setShowEditModal] = useState<RoutineCard | null>(null);
    const [showEditConfirm, setShowEditConfirm] = useState(false);

    // Shared data
    const [allClassrooms, setAllClassrooms] = useState<Classroom[]>([]);
    const [programs, setPrograms] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);

    // Create form
    const [createData, setCreateData] = useState({ programId: "", batchId: "", semesterId: "", shift: "", block: "", classroomId: "" });
    const [creating, setCreating] = useState(false);

    // Edit form — ALL fields editable
    const [editData, setEditData] = useState({ programId: "", batchId: "", semesterId: "", shift: "", block: "", classroomId: "" });
    const [editSemesters, setEditSemesters] = useState<any[]>([]);
    const [applying, setApplying] = useState(false);

    // Selector data for filter bar — persisted in sessionStorage
    const HOD_STORAGE_KEY = "hod_routine_selector";
    type SelectorData = { programId: string; batchId: string; semesterId: string; shift: string; block: string; classroomId: string; classroomName: string; };
    const savedHodSelector: SelectorData | null = typeof window !== "undefined"
        ? (() => { try { return JSON.parse(sessionStorage.getItem(HOD_STORAGE_KEY) || "null") as SelectorData; } catch { return null; } })()
        : null;
    const [selectorData, setSelectorData] = useState<SelectorData>(savedHodSelector ?? {
        programId: "", batchId: "", semesterId: "", shift: "",
        block: "", classroomId: "", classroomName: "",
    });

    // Derived
    const blocks = Array.from(new Set(allClassrooms.map(c => c.block).filter(Boolean))).sort((a, b) => a.localeCompare(b));
    const getFilteredClassrooms = (block: string) => allClassrooms.filter(c => c.block === block);

    // Persist selector state across navigation
    useEffect(() => {
        try { sessionStorage.setItem(HOD_STORAGE_KEY, JSON.stringify(selectorData)); } catch { }
    }, [selectorData]);

    // ── Data Fetching ──
    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`, { headers: getAuthHeaders() });
                if (res.ok) { const d = await res.json(); if (d.teacher?.department_id) setDepartmentId(d.teacher.department_id); }
            } catch { }
        })();
    }, []);

    useEffect(() => {
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, { headers: getAuthHeaders() })
            .then(r => r.json()).then(d => setAllClassrooms(Array.isArray(d) ? d : (d.classrooms || []))).catch(() => { });
    }, []);

    const fetchRoutines = useCallback(async () => {
        if (!departmentId) return;
        setLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/list?dept_id=${departmentId}`, { headers: getAuthHeaders() });
            if (res.ok) { const d = await res.json(); setAllRoutines(d.routines || []); }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [departmentId]);

    useEffect(() => { fetchRoutines(); }, [fetchRoutines]);

    useEffect(() => {
        if (!departmentId) return;
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${departmentId}`, { headers: getAuthHeaders() })
            .then(r => r.json()).then(d => setPrograms(d.programs || [])).catch(() => { });
    }, [departmentId]);

    // Semesters for CREATE modal
    useEffect(() => {
        if (!createData.programId) { setSemesters([]); return; }
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${createData.programId}`, { headers: getAuthHeaders() })
            .then(r => r.json()).then(d => setSemesters(d.semesters || [])).catch(() => { });
    }, [createData.programId]);

    // Semesters for EDIT modal
    useEffect(() => {
        if (!editData.programId) { setEditSemesters([]); return; }
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${editData.programId}`, { headers: getAuthHeaders() })
            .then(r => r.json()).then(d => setEditSemesters(d.semesters || [])).catch(() => { });
    }, [editData.programId]);

    // ── Helpers ──
    const getProgramCode = (r: RoutineCard): string => {
        if (typeof r.program_code === "string") return r.program_code || r.program_name;
        if (r.program_code?.Valid) return r.program_code.String;
        return r.program_name;
    };

    const getShiftStyle = (shift: string) => {
        if (shift === "MORNING") return "bg-amber-50 text-amber-700 border-amber-200";
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
    };

    const getShiftDot = (shift: string) => shift === "MORNING" ? "bg-amber-400" : "bg-indigo-400";

    // ── Select a routine ──
    const selectRoutine = useCallback(async (routine: RoutineCard) => {
        setSelectedRoutineId(routine.id);
        try { sessionStorage.setItem("hod_selected_routine_id", routine.id); } catch { }
        setSelectorData({
            programId: routine.program_id, batchId: routine.academic_year,
            semesterId: routine.semester_id, shift: routine.shift,
            block: "", classroomId: "", classroomName: "",
        });
        setRoutineLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${routine.semester_id}&shift=${routine.shift}`,
                { headers: getAuthHeaders() }
            );
            if (res.ok) {
                const data = await res.json();
                setRoutineData(data.routine);
                const fetchedSlots = data.slots || [];
                setSlots(fetchedSlots);
                const slotWithRoom = fetchedSlots.find((s: any) => s.classroom_id);
                if (slotWithRoom) {
                    setSelectorData(prev => ({
                        ...prev,
                        block: slotWithRoom.block || "", classroomId: slotWithRoom.classroom_id || "",
                        classroomName: slotWithRoom.room_number || "",
                    }));
                }
            } else { setRoutineData(null); setSlots([]); }
        } catch (err) { console.error(err); }
        finally { setRoutineLoading(false); }
    }, []);

    const refetchCurrentRoutine = useCallback(async () => {
        if (!selectorData.semesterId || !selectorData.shift) return;
        setRoutineLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${selectorData.semesterId}&shift=${selectorData.shift}`,
                { headers: getAuthHeaders() }
            );
            if (res.ok) { const d = await res.json(); setRoutineData(d.routine); setSlots(d.slots || []); }
        } catch (err) { console.error(err); }
        finally { setRoutineLoading(false); }
    }, [selectorData.semesterId, selectorData.shift]);

    // ── Delete ──
    const confirmDeleteRoutine = async (routineId: string) => {
        setShowDeleteModal(null);
        setLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/${routineId}`, { method: "DELETE", headers: getAuthHeaders() });
            if (res.ok) {
                setAllRoutines(prev => prev.filter(r => r.id !== routineId));
                if (selectedRoutineId === routineId) { setSelectedRoutineId(null); setRoutineData(null); setSlots([]); }
            } else { const e = await res.json().catch(() => ({})); alert((e as any).error || "Failed to delete routine"); }
        } catch { alert("An error occurred while deleting."); }
        finally { setLoading(false); }
    };

    // ── Create ──
    const handleCreateRoutine = async () => {
        if (!createData.semesterId || !createData.shift) return;
        setCreating(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines`, {
                method: "POST", headers: getAuthHeaders(),
                body: JSON.stringify({ semester_id: createData.semesterId, shift: createData.shift }),
            });
            if (res.ok) {
                const savedBlock = createData.block;
                const savedRoomId = createData.classroomId;
                const savedRoom = allClassrooms.find(c => c.id === savedRoomId);
                setShowCreateModal(false);
                setCreateData({ programId: "", batchId: "", semesterId: "", shift: "", block: "", classroomId: "" });
                await fetchRoutines();
                if (savedBlock && savedRoomId) {
                    setSelectorData(prev => ({ ...prev, block: savedBlock, classroomId: savedRoomId, classroomName: savedRoom?.room_number || "" }));
                }
            } else { const e = await res.json().catch(() => ({})); alert((e as any).error || "Failed to create routine"); }
        } catch { alert("An error occurred."); }
        finally { setCreating(false); }
    };

    // ── Edit ──
    const openEditModal = (r: RoutineCard) => {
        setShowEditModal(r);
        setEditData({
            programId: r.program_id, batchId: r.academic_year,
            semesterId: r.semester_id, shift: r.shift,
            block: selectedRoutineId === r.id ? selectorData.block : "",
            classroomId: selectedRoutineId === r.id ? selectorData.classroomId : "",
        });
    };

    // User clicks "Apply Changes" → show confirmation first
    const handleEditApply = () => setShowEditConfirm(true);

    // Confirmed → apply the edit
    const confirmEditApply = async () => {
        if (!showEditModal) return;
        setShowEditConfirm(false);
        setApplying(true);

        const identityChanged = editData.semesterId !== showEditModal.semester_id || editData.shift !== showEditModal.shift;
        const room = allClassrooms.find(c => c.id === editData.classroomId);

        try {
            if (identityChanged) {
                // Delete old routine then create new one
                const delRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/${showEditModal.id}`, { method: "DELETE", headers: getAuthHeaders() });
                if (!delRes.ok) { alert("Failed to update routine (delete step)."); setApplying(false); return; }

                const createRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines`, {
                    method: "POST", headers: getAuthHeaders(),
                    body: JSON.stringify({ semester_id: editData.semesterId, shift: editData.shift }),
                });
                if (!createRes.ok) { alert("Failed to update routine (create step)."); setApplying(false); return; }
            }

            // Update local state
            setShowEditModal(null);
            await fetchRoutines();

            // Update selector data
            setSelectorData(prev => ({
                ...prev,
                programId: editData.programId, batchId: editData.batchId,
                semesterId: editData.semesterId, shift: editData.shift,
                block: editData.block, classroomId: editData.classroomId,
                classroomName: room?.room_number || "",
            }));

            if (identityChanged) {
                setSelectedRoutineId(null);
                setRoutineData(null);
                setSlots([]);
            }
        } catch { alert("An error occurred."); }
        finally { setApplying(false); }
    };

    // Filter bar inline updates
    const updateFilterBlock = (block: string) => setSelectorData(prev => ({ ...prev, block, classroomId: "", classroomName: "" }));
    const updateFilterRoom = (classroomId: string) => {
        const room = allClassrooms.find(c => c.id === classroomId);
        setSelectorData(prev => ({ ...prev, classroomId, classroomName: room?.room_number || "" }));
    };

    const selectedCard = allRoutines.find(r => r.id === selectedRoutineId);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-gray-50 to-blue-50/30">
            {/* ═══ Breadcrumb + Toggle ═══ */}
            <div className="bg-white/80 backdrop-blur-sm border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 sticky top-0 z-30">
                <div className="flex items-center justify-between max-w-[1600px] mx-auto">
                    <div className="flex items-center gap-3">
                        <Link href="/dashboard/hod" className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-400 hover:text-blue-600 transition-colors">
                            <ArrowLeft size={15} /> Dashboard
                        </Link>
                        <span className="text-gray-300">/</span>
                        <span className="text-sm font-bold text-gray-800">Routine Management</span>
                    </div>
                    <ViewEditToggle isEditMode={isEditMode} onToggle={() => setIsEditMode(!isEditMode)} />
                </div>
            </div>

            <main className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
                {/* ═══ Routine Cards ═══ */}
                <section>
                    <div className="flex items-center justify-between mb-5">
                        <div>
                            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <Calendar size={18} className="text-blue-600" />
                                All Routines
                            </h2>
                            <p className="text-xs text-gray-400 mt-0.5">{allRoutines.length} routine{allRoutines.length !== 1 ? "s" : ""} available</p>
                        </div>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all active:scale-95 shadow-sm ${isEditMode
                                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:shadow-md"
                                : "bg-white border border-gray-200 text-gray-700 hover:border-blue-300 hover:text-blue-600 hover:shadow-md"
                                }`}
                        >
                            <Plus size={16} /> Create New Routine
                        </button>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="flex flex-col items-center gap-3">
                                <Loader2 size={28} className="text-blue-500 animate-spin" />
                                <span className="text-sm text-gray-400">Loading routines...</span>
                            </div>
                        </div>
                    ) : allRoutines.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
                            <div className="p-4 bg-blue-50 rounded-2xl mb-4"><Calendar size={36} className="text-blue-300" /></div>
                            <h3 className="text-lg font-bold text-gray-800 mb-1">No Routines Yet</h3>
                            <p className="text-sm text-gray-500 mb-5">Create your first class routine to get started.</p>
                            <button onClick={() => setShowCreateModal(true)}
                                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center gap-2">
                                <Plus size={18} /> Create Routine
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {allRoutines.map((r) => {
                                const isSelected = selectedRoutineId === r.id;
                                const code = getProgramCode(r);
                                return (
                                    <div key={r.id}
                                        className={`group rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden ${isSelected
                                            ? "border-blue-300 bg-blue-50/60 shadow-lg shadow-blue-100/50 ring-1 ring-blue-200"
                                            : "border-gray-150 bg-white hover:border-blue-200 hover:shadow-lg hover:shadow-blue-50/50"
                                            }`}
                                        onClick={() => selectRoutine(r)}
                                    >
                                        <div className="p-4 pb-3">
                                            <div className="flex items-center justify-between mb-2.5">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wide ${isSelected ? "bg-blue-200/70 text-blue-800" : "bg-blue-50 text-blue-700"}`}>
                                                    {code}
                                                </span>
                                                <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getShiftStyle(r.shift)}`}>
                                                    <div className={`w-1.5 h-1.5 rounded-full ${getShiftDot(r.shift)}`} />
                                                    {r.shift}
                                                </div>
                                            </div>
                                            <h3 className="font-semibold text-gray-800 text-sm mb-2 leading-snug line-clamp-2">{r.program_name}</h3>
                                            <div className="flex items-center gap-2.5 text-xs text-gray-500">
                                                <span className="flex items-center gap-1"><BookOpen size={12} /> Sem {r.semester_number}</span>
                                                <span className="text-gray-300">•</span>
                                                <span className="flex items-center gap-1"><Clock size={12} /> Batch {r.academic_year}</span>
                                            </div>
                                        </div>
                                        {/* Edit mode footer */}
                                        {isEditMode && (
                                            <div className="border-t border-gray-100 px-4 py-2 flex items-center justify-end gap-2 bg-gray-50/70">
                                                <button onClick={(e) => { e.stopPropagation(); openEditModal(r); }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors">
                                                    <Pencil size={11} /> Edit
                                                </button>
                                                <button onClick={(e) => { e.stopPropagation(); setShowDeleteModal(r.id); }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors">
                                                    <Trash2 size={11} /> Delete
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* ═══ Selected Routine Section ═══ */}
                {selectedRoutineId && selectedCard && (
                    <section className="space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-300">
                        {/* Filter Summary Bar */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-5 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-gray-100 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Filter size={15} className="text-indigo-600" />
                                    <span className="text-sm font-bold text-gray-700">Routine Details</span>
                                </div>
                                <button onClick={() => { setSelectedRoutineId(null); setRoutineData(null); setSlots([]); }}
                                    className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" title="Close">
                                    <X size={15} />
                                </button>
                            </div>
                            <div className="px-5 py-3 flex flex-wrap items-end gap-x-4 gap-y-3">
                                {/* Read-only badges */}
                                {[
                                    { lbl: "Program", val: getProgramCode(selectedCard) },
                                    { lbl: "Batch", val: selectedCard.academic_year },
                                    { lbl: "Semester", val: `Sem ${selectedCard.semester_number}` },
                                ].map((item, i) => (
                                    <div key={i} className="flex flex-col">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase mb-1">{item.lbl}</span>
                                        <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold text-gray-800">{item.val}</div>
                                    </div>
                                ))}
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-1">Shift</span>
                                    <div className={`px-3 py-1.5 border rounded-lg text-sm font-semibold ${getShiftStyle(selectedCard.shift)}`}>{selectedCard.shift}</div>
                                </div>

                                <div className="hidden sm:block w-px h-9 bg-gray-200 mx-1 self-center" />

                                {/* Editable block/room */}
                                <div className="flex flex-col min-w-[130px]">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-1">Block</span>
                                    <div className="relative">
                                        <select className="w-full appearance-none bg-white border border-gray-200 text-gray-800 py-1.5 pl-3 pr-8 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all"
                                            value={selectorData.block} onChange={e => updateFilterBlock(e.target.value)}>
                                            <option value="">Select Block</option>
                                            {blocks.map(b => <option key={b} value={b}>{b}</option>)}
                                        </select>
                                        <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>
                                <div className="flex flex-col min-w-[130px]">
                                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-1">Room</span>
                                    <div className="relative">
                                        <select className="w-full appearance-none bg-white border border-gray-200 text-gray-800 py-1.5 pl-3 pr-8 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all disabled:opacity-50 disabled:bg-gray-50"
                                            value={selectorData.classroomId} onChange={e => updateFilterRoom(e.target.value)} disabled={!selectorData.block}>
                                            <option value="">Select Room</option>
                                            {getFilteredClassrooms(selectorData.block).map(c => <option key={c.id} value={c.id}>Room {c.room_number}</option>)}
                                        </select>
                                        <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Timetable */}
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            {routineLoading ? (
                                <div className="flex items-center justify-center py-24">
                                    <div className="flex flex-col items-center gap-3">
                                        <Loader2 size={28} className="text-blue-500 animate-spin" />
                                        <span className="text-sm text-gray-400">Loading timetable...</span>
                                    </div>
                                </div>
                            ) : routineData ? (
                                <div>
                                    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-white to-slate-50/80">
                                        <div>
                                            <h2 className="text-lg font-bold text-gray-800">Class Routine</h2>
                                            {selectorData.block && (
                                                <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
                                                    <Building2 size={12} /> Block {selectorData.block} • Room {selectorData.classroomName || "—"}
                                                </p>
                                            )}
                                        </div>
                                        {isEditMode && (
                                            <button onClick={() => setShowDeleteModal(selectedRoutineId!)}
                                                className="px-4 py-2 bg-red-50 text-red-600 font-semibold rounded-xl hover:bg-red-100 transition-colors flex items-center gap-2 border border-red-100 text-sm">
                                                <Trash2 size={14} /> Delete
                                            </button>
                                        )}
                                    </div>
                                    <div className="p-4 sm:p-5">
                                        <TimetableGrid routine={routineData} slots={slots} role="HOD"
                                            onSlotUpdate={refetchCurrentRoutine} selectorData={selectorData} isManageMode={isEditMode} />
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20 gap-3">
                                    <div className="p-4 bg-gray-50 rounded-2xl"><Calendar size={36} className="text-gray-300" /></div>
                                    <h3 className="text-base font-bold text-gray-700">No Timetable Data</h3>
                                    <p className="text-sm text-gray-400">No class slots have been added to this routine yet.</p>
                                </div>
                            )}
                        </div>
                    </section>
                )}
            </main>

            {/* ═══ DELETE MODAL ═══ */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-8 text-center">
                            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-red-100 text-red-500 rounded-2xl mb-5">
                                <Trash2 size={28} />
                            </div>
                            <h2 className="text-xl font-bold text-gray-900 mb-2">Delete Routine?</h2>
                            <p className="text-sm text-gray-500 mb-6">
                                This will permanently erase the routine and <strong>all</strong> associated class slots. This cannot be undone.
                            </p>
                            <div className="flex gap-3">
                                <button onClick={() => setShowDeleteModal(null)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                                <button onClick={() => confirmDeleteRoutine(showDeleteModal)}
                                    className="flex-1 px-4 py-2.5 bg-red-600 text-white font-bold rounded-xl shadow-lg shadow-red-200 hover:bg-red-700 transition-all active:scale-95">
                                    Yes, Delete
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ CREATE MODAL ═══ */}
            {showCreateModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowCreateModal(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
                        <div className="px-6 py-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/15 rounded-xl"><Plus size={18} /></div>
                                <div>
                                    <h2 className="text-base font-bold">Create New Routine</h2>
                                    <p className="text-xs text-blue-200">Define the program, semester, and location</p>
                                </div>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"><X size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Program" value={createData.programId}
                                    onChange={v => setCreateData(prev => ({ ...prev, programId: v, batchId: "", semesterId: "" }))}>
                                    <option value="">Select Program</option>
                                    {programs.map(p => <option key={p.id} value={p.id}>{p.program_code || p.program_name}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Batch" value={createData.batchId} disabled={!createData.programId}
                                    onChange={v => setCreateData(prev => ({ ...prev, batchId: v, semesterId: "" }))}>
                                    <option value="">Select Batch</option>
                                    {Array.from(new Set(semesters.filter(s => s.program_id === createData.programId).map((s: any) => s.academic_year).filter(Boolean)))
                                        .sort((a: any, b: any) => String(b).localeCompare(String(a)))
                                        .map(b => <option key={b as string} value={b as string}>Batch {b as string}</option>)}
                                </StyledSelect>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Semester" value={createData.semesterId} disabled={!createData.batchId}
                                    onChange={v => setCreateData(prev => ({ ...prev, semesterId: v }))}>
                                    <option value="">Select Semester</option>
                                    {semesters.filter(s => s.program_id === createData.programId && s.academic_year === createData.batchId)
                                        .map((s: any) => <option key={s.id} value={s.id}>Semester {s.semester_number}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Shift" value={createData.shift} onChange={v => setCreateData(prev => ({ ...prev, shift: v }))}>
                                    <option value="">Select Shift</option>
                                    <option value="MORNING">Morning</option>
                                    <option value="DAY">Day</option>
                                </StyledSelect>
                            </div>
                            <div className="flex items-center gap-3 pt-1">
                                <div className="flex-1 h-px bg-gray-200" />
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Location</span>
                                <div className="flex-1 h-px bg-gray-200" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Block Name" value={createData.block}
                                    onChange={v => setCreateData(prev => ({ ...prev, block: v, classroomId: "" }))}>
                                    <option value="">Select Block</option>
                                    {blocks.map(b => <option key={b} value={b}>{b}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Room No" value={createData.classroomId} disabled={!createData.block}
                                    onChange={v => setCreateData(prev => ({ ...prev, classroomId: v }))}>
                                    <option value="">Select Room</option>
                                    {getFilteredClassrooms(createData.block).map(c => <option key={c.id} value={c.id}>Room {c.room_number}</option>)}
                                </StyledSelect>
                            </div>
                            <div className="flex gap-3 pt-3">
                                <button onClick={() => setShowCreateModal(false)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                                <button onClick={handleCreateRoutine} disabled={!createData.semesterId || !createData.shift || creating}
                                    className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                    {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Create Routine
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ EDIT MODAL — ALL FIELDS EDITABLE ═══ */}
            {showEditModal && !showEditConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowEditModal(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200" onClick={e => e.stopPropagation()}>
                        <div className="px-6 py-5 bg-gradient-to-r from-blue-600 to-indigo-700 text-white flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-white/15 rounded-xl"><Pencil size={16} /></div>
                                <div>
                                    <h2 className="text-base font-bold">Edit Routine</h2>
                                    <p className="text-xs text-blue-200">Update routine parameters</p>
                                </div>
                            </div>
                            <button onClick={() => setShowEditModal(null)} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"><X size={18} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Program" value={editData.programId}
                                    onChange={v => setEditData(prev => ({ ...prev, programId: v, batchId: "", semesterId: "" }))}>
                                    <option value="">Select Program</option>
                                    {programs.map(p => <option key={p.id} value={p.id}>{p.program_code || p.program_name}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Batch" value={editData.batchId} disabled={!editData.programId}
                                    onChange={v => setEditData(prev => ({ ...prev, batchId: v, semesterId: "" }))}>
                                    <option value="">Select Batch</option>
                                    {Array.from(new Set(editSemesters.filter(s => s.program_id === editData.programId).map((s: any) => s.academic_year).filter(Boolean)))
                                        .sort((a: any, b: any) => String(b).localeCompare(String(a)))
                                        .map(b => <option key={b as string} value={b as string}>Batch {b as string}</option>)}
                                </StyledSelect>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Semester" value={editData.semesterId} disabled={!editData.batchId}
                                    onChange={v => setEditData(prev => ({ ...prev, semesterId: v }))}>
                                    <option value="">Select Semester</option>
                                    {editSemesters.filter(s => s.program_id === editData.programId && s.academic_year === editData.batchId)
                                        .map((s: any) => <option key={s.id} value={s.id}>Semester {s.semester_number}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Shift" value={editData.shift} onChange={v => setEditData(prev => ({ ...prev, shift: v }))}>
                                    <option value="">Select Shift</option>
                                    <option value="MORNING">Morning</option>
                                    <option value="DAY">Day</option>
                                </StyledSelect>
                            </div>
                            <div className="flex items-center gap-3 pt-1">
                                <div className="flex-1 h-px bg-gray-200" />
                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Location</span>
                                <div className="flex-1 h-px bg-gray-200" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <StyledSelect label="Block Name" value={editData.block}
                                    onChange={v => setEditData(prev => ({ ...prev, block: v, classroomId: "" }))}>
                                    <option value="">Select Block</option>
                                    {blocks.map(b => <option key={b} value={b}>{b}</option>)}
                                </StyledSelect>
                                <StyledSelect label="Room No" value={editData.classroomId} disabled={!editData.block}
                                    onChange={v => setEditData(prev => ({ ...prev, classroomId: v }))}>
                                    <option value="">Select Room</option>
                                    {getFilteredClassrooms(editData.block).map(c => <option key={c.id} value={c.id}>Room {c.room_number}</option>)}
                                </StyledSelect>
                            </div>

                            {/* Warning if identity changed */}
                            {showEditModal && (editData.semesterId !== showEditModal.semester_id || editData.shift !== showEditModal.shift) && (
                                <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                    <AlertTriangle size={16} className="text-amber-600 mt-0.5 shrink-0" />
                                    <p className="text-xs text-amber-800 leading-relaxed">
                                        Changing the <strong>program, semester, or shift</strong> will delete the current routine and create a new one. All existing class slots will be lost.
                                    </p>
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button onClick={() => setShowEditModal(null)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                                <button onClick={handleEditApply} disabled={!editData.semesterId || !editData.shift || applying}
                                    className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                                    {applying ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Apply Changes
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ EDIT CONFIRMATION MODAL ═══ */}
            {showEditConfirm && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-8 text-center">
                            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-amber-100 text-amber-600 rounded-2xl mb-5">
                                <AlertTriangle size={28} />
                            </div>
                            <h2 className="text-xl font-bold text-gray-900 mb-2">Confirm Update</h2>
                            <p className="text-sm text-gray-500 mb-6">
                                Are you sure you want to update this routine?
                                {showEditModal && (editData.semesterId !== showEditModal.semester_id || editData.shift !== showEditModal.shift) && (
                                    <span className="block mt-2 text-amber-700 font-semibold">
                                        ⚠ This will delete the current routine and create a new one. All existing class slots will be lost.
                                    </span>
                                )}
                            </p>
                            <div className="flex gap-3">
                                <button onClick={() => setShowEditConfirm(false)}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                                <button onClick={confirmEditApply}
                                    className="flex-1 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2">
                                    <CheckCircle2 size={16} /> Yes, Update
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
