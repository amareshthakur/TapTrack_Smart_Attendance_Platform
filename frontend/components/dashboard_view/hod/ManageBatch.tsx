// components/dashboard_view/hod/ManageBatch.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { getAuthHeaders } from "@/lib/auth";
import {
    Package, Plus, Trash2, AlertTriangle, Loader2, Eye, Pencil, Calendar,
    GraduationCap, CheckCircle, X, ChevronRight
} from "lucide-react";

interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; program_id: string; is_active: boolean; }

interface BatchGroup {
    year: string;
    program: Program;
    semesters: Semester[];
}

const ManageBatch = ({ deptId }: { deptId: string }) => {
    const [programs, setPrograms] = useState<Program[]>([]);
    const [allSemesters, setAllSemesters] = useState<Semester[]>([]);
    const [loading, setLoading] = useState(true);
    const [isEditMode, setIsEditMode] = useState(false);
    const [deletingBatch, setDeletingBatch] = useState<{ year: string; programId: string } | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [activatingId, setActivatingId] = useState<string | null>(null);

    // Add form
    const [showAdd, setShowAdd] = useState(false);
    const [addForm, setAddForm] = useState({ program_id: "", year: "", semesters: "8" });
    const [addLoading, setAddLoading] = useState(false);

    const fetchData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            const pRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${deptId}`, { headers: getAuthHeaders() });
            let progs: Program[] = [];
            if (pRes.ok) {
                const pData = await pRes.json();
                progs = pData.programs || [];
                setPrograms(progs);
            }

            const sems: Semester[] = [];
            for (const prog of progs) {
                const sRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${prog.id}`, { headers: getAuthHeaders() });
                if (sRes.ok) {
                    const sData = await sRes.json();
                    const items = (sData.semesters || []).map((s: any) => ({ ...s, program_id: prog.id }));
                    sems.push(...items);
                }
            }
            setAllSemesters(sems);
        } catch { }
        finally { if (isInitial) setLoading(false); }
    };

    useEffect(() => { fetchData(true); }, [deptId]);

    const batchGroups = useMemo(() => {
        const groups: BatchGroup[] = [];
        const key = (pid: string, year: string) => `${pid}::${year}`;
        const map = new Map<string, BatchGroup>();

        for (const sem of allSemesters) {
            const k = key(sem.program_id, sem.academic_year);
            const prog = programs.find(p => p.id === sem.program_id);
            if (!prog) continue;

            if (!map.has(k)) {
                map.set(k, { year: sem.academic_year, program: prog, semesters: [] });
            }
            map.get(k)!.semesters.push(sem);
        }

        for (const g of map.values()) {
            g.semesters.sort((a, b) => a.semester_number - b.semester_number);
            groups.push(g);
        }
        groups.sort((a, b) => b.year.localeCompare(a.year) || a.program.program_name.localeCompare(b.program.program_name));
        return groups;
    }, [allSemesters, programs]);

    const handleAddBatch = async () => {
        if (!addForm.program_id || !addForm.year || !addForm.semesters) return;
        setAddLoading(true);
        try {
            const numSems = parseInt(addForm.semesters);
            for (let i = 1; i <= numSems; i++) {
                await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/semesters`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        program_ids: [addForm.program_id],
                        semester_numbers: [i],
                        academic_years: [addForm.year],
                        is_actives: [true]
                    })
                });
            }
            setShowAdd(false);
            setAddForm({ program_id: "", year: "", semesters: "8" });
            fetchData();
        } catch (err) { console.error(err); alert("Failed to add batch"); }
        finally { setAddLoading(false); }
    };

    const handleActivateSemester = async (semId: string) => {
        // Find which batch this semester belongs to
        const targetSem = allSemesters.find(s => s.id === semId);
        if (!targetSem) return;

        // Optimistic update: instantly flip active states in local state
        setAllSemesters(prev => prev.map(s => {
            // Same batch = same program_id + same academic_year
            if (s.program_id === targetSem.program_id && s.academic_year === targetSem.academic_year) {
                return { ...s, is_active: s.id === semId };
            }
            return s;
        }));

        setActivatingId(semId);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters/${semId}/activate`, {
                method: "PUT",
                headers: getAuthHeaders(),
            });
            if (!res.ok) {
                alert("Failed to activate semester");
                // Revert on failure
                fetchData();
            }
        } catch {
            alert("Failed to activate semester");
            fetchData();
        } finally {
            setActivatingId(null);
        }
    };

    const handleDeleteBatch = async () => {
        alert("Batch deletion requires removing associated subjects and student assignments. Please contact an administrator.");
        setDeletingBatch(null);
    };

    if (loading) return (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 size={36} className="text-indigo-500 animate-spin" />
            <p className="text-sm text-gray-400 font-medium">Loading batches...</p>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg shadow-indigo-200">
                        <GraduationCap className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Manage Batches</h1>
                        <p className="text-sm text-gray-500">
                            {batchGroups.length} batch{batchGroups.length !== 1 ? "es" : ""} across {programs.length} program{programs.length !== 1 ? "s" : ""}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {/* iOS-style toggle */}
                    <button
                        onClick={() => setIsEditMode(!isEditMode)}
                        className="flex items-center gap-2.5 group"
                    >
                        <span className="text-sm font-medium text-gray-600 group-hover:text-gray-900 transition-colors">
                            {isEditMode ? "Editing" : "Viewing"}
                        </span>
                        <div className={`relative w-12 h-7 rounded-full transition-all duration-300 ${isEditMode ? "bg-indigo-500 shadow-lg shadow-indigo-200" : "bg-gray-300"}`}>
                            <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-md transition-all duration-300 flex items-center justify-center ${isEditMode ? "left-[22px]" : "left-0.5"}`}>
                                {isEditMode
                                    ? <Pencil size={11} className="text-indigo-500" />
                                    : <Eye size={11} className="text-gray-400" />
                                }
                            </div>
                        </div>
                    </button>

                    <button onClick={() => setShowAdd(true)}
                        className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-4 py-2.5 rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-indigo-200 transition-all flex items-center gap-2">
                        <Plus size={16} /> New Batch
                    </button>
                </div>
            </div>

            {/* Batch Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {batchGroups.length === 0 ? (
                    <div className="col-span-full text-center py-20">
                        <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Calendar size={28} className="text-gray-300" />
                        </div>
                        <p className="text-gray-500 font-semibold">No batches found</p>
                        <p className="text-gray-400 text-sm mt-1">Click &quot;New Batch&quot; to create one</p>
                    </div>
                ) : batchGroups.map((group) => {
                    const activeSem = group.semesters.find(s => s.is_active);
                    const activeCount = group.semesters.filter(s => s.is_active).length;

                    return (
                        <div key={`${group.program.id}-${group.year}`}
                            className={`bg-white rounded-2xl border transition-all duration-300 overflow-hidden ${isEditMode
                                ? "border-indigo-200 shadow-md shadow-indigo-50 hover:shadow-xl hover:shadow-indigo-100"
                                : "border-gray-100 shadow-sm hover:shadow-md hover:-translate-y-0.5"
                                }`}>

                            {/* Card Header */}
                            <div className="px-5 py-4 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${isEditMode
                                        ? "bg-indigo-100 text-indigo-600"
                                        : "bg-gray-100 text-gray-600"
                                        }`}>
                                        {(group.program.program_code || group.program.program_name).substring(0, 3)}
                                    </div>
                                    <div>
                                        <p className="font-bold text-gray-800 text-[15px]">
                                            {group.program.program_code || group.program.program_name}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-0.5">Batch {group.year}</p>
                                    </div>
                                </div>
                                <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2.5 py-1 rounded-lg">
                                    {group.semesters.length} sem
                                </span>
                            </div>

                            {/* Divider */}
                            <div className="h-px bg-gray-100" />

                            {/* Card Body */}
                            <div className="px-5 py-4">
                                {!isEditMode ? (
                                    /* VIEW MODE: Compact — show only active semester */
                                    <div className="flex items-center justify-between">
                                        {activeSem ? (
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                                <span className="text-sm font-semibold text-gray-700">
                                                    Semester {activeSem.semester_number}
                                                </span>
                                                <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
                                                    Active
                                                </span>
                                            </div>
                                        ) : (
                                            <span className="text-sm text-gray-400 italic">No active semester</span>
                                        )}
                                        {activeCount > 1 && (
                                            <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-medium">
                                                {activeCount} active
                                            </span>
                                        )}
                                        <ChevronRight size={16} className="text-gray-300" />
                                    </div>
                                ) : (
                                    /* EDIT MODE: Expanded — show all semesters as selectable chips */
                                    <div>
                                        <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-3">
                                            Click to activate a semester
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            {group.semesters.map(sem => (
                                                <button
                                                    key={sem.id}
                                                    onClick={() => handleActivateSemester(sem.id)}
                                                    disabled={activatingId === sem.id}
                                                    className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${sem.is_active
                                                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-200 ring-2 ring-indigo-300 ring-offset-1"
                                                        : "bg-gray-50 text-gray-500 border border-gray-200 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200"
                                                        } ${activatingId === sem.id ? "opacity-50" : ""}`}
                                                >
                                                    {activatingId === sem.id ? (
                                                        <Loader2 size={12} className="animate-spin inline mr-1" />
                                                    ) : sem.is_active ? (
                                                        <CheckCircle size={12} className="inline mr-1 -mt-0.5" />
                                                    ) : null}
                                                    Sem {sem.semester_number}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Delete Footer (Edit Mode Only) */}
                            {isEditMode && (
                                <div className="px-5 pb-4">
                                    <button onClick={() => setDeletingBatch({ year: group.year, programId: group.program.id })}
                                        className="w-full flex items-center justify-center gap-2 p-2.5 text-red-500 bg-red-50 rounded-xl hover:bg-red-100 transition-colors text-xs font-medium border border-red-100">
                                        <Trash2 size={13} /> Delete Batch
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Add Batch Modal */}
            {showAdd && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={e => e.stopPropagation()}>
                        {/* Modal Header */}
                        <div className="bg-gradient-to-r from-indigo-500 to-purple-600 px-6 py-5 flex items-center justify-between">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Plus size={20} /> New Batch
                            </h3>
                            <button onClick={() => setShowAdd(false)} className="text-white/70 hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 space-y-5">
                            <div>
                                <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Program</label>
                                <select value={addForm.program_id} onChange={e => setAddForm(p => ({ ...p, program_id: e.target.value }))}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50">
                                    <option value="">Select Program</option>
                                    {programs.map(p => <option key={p.id} value={p.id}>{p.program_code || p.program_name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Batch Year</label>
                                <input type="text" placeholder="e.g. 2080" value={addForm.year}
                                    onChange={e => setAddForm(p => ({ ...p, year: e.target.value }))}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50" />
                            </div>
                            <div>
                                <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Number of Semesters</label>
                                <select value={addForm.semesters} onChange={e => setAddForm(p => ({ ...p, semesters: e.target.value }))}
                                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-gray-50">
                                    {[4, 6, 8, 10].map(n => <option key={n} value={n}>{n} Semesters</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 pb-6 flex justify-end gap-3">
                            <button onClick={() => setShowAdd(false)} className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                            <button onClick={handleAddBatch} disabled={addLoading || !addForm.program_id || !addForm.year}
                                className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl hover:shadow-lg hover:shadow-indigo-200 disabled:opacity-50 flex items-center gap-2 transition-all">
                                {addLoading && <Loader2 size={14} className="animate-spin" />}
                                Create Batch
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation */}
            {deletingBatch && (
                <div className="fixed inset-0 bg-black/40 backdrop-blur-md z-50 flex items-center justify-center p-4" onClick={() => setDeletingBatch(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-red-100 rounded-full"><AlertTriangle size={24} className="text-red-600" /></div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Delete Batch</h3>
                                <p className="text-sm text-gray-500">This may affect students and subjects</p>
                            </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-6">⚠️ Deleting a batch will remove all associated semesters. Students and subjects in these semesters will be affected.</p>
                        <div className="flex justify-end gap-3">
                            <button onClick={() => setDeletingBatch(null)} className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                            <button onClick={handleDeleteBatch} disabled={deleteLoading}
                                className="px-5 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-50 flex items-center gap-2 transition-colors">
                                {deleteLoading && <Loader2 size={14} className="animate-spin" />}
                                Delete Batch
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageBatch;
