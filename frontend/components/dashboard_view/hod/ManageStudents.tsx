// components/dashboard_view/hod/ManageStudents.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { getAuthHeaders } from "@/lib/auth";
import {
    Search, Trash2, X, Check, ChevronLeft, ChevronRight,
    ChevronDown, AlertTriangle, Loader2, GraduationCap, Shield, ShieldOff
} from "lucide-react";

interface Student {
    id: string;
    email: string;
    first_name: string;
    middle_name?: { String: string; Valid: boolean } | string | null;
    last_name: string;
    roll_no: string;
    role: string;
    program_name: string;
    semester_number: number;
    admission_year: string;
}

interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; }

const PAGE_SIZE = 15;

const getFullName = (s: Student) => {
    const mName = typeof s.middle_name === "object" ? s.middle_name?.String : s.middle_name;
    return [s.first_name, mName, s.last_name].filter(Boolean).join(" ");
};

const ManageStudents = ({ deptId }: { deptId: string }) => {
    const [students, setStudents] = useState<Student[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [programs, setPrograms] = useState<Program[]>([]);
    const [allSemesters, setAllSemesters] = useState<Record<string, Semester[]>>({});

    // Card navigation state
    const [expandedCard, setExpandedCard] = useState<string | null>(null);

    // Role assignment
    const [roleEditMode, setRoleEditMode] = useState(false);
    const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({});
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [savingRoles, setSavingRoles] = useState(false);

    const fetchStudents = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/users/students?dept_id=${deptId}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setStudents(data || []);
            }
        } catch (err) { console.error(err); }
        finally { if (isInitial) setLoading(false); }
    };

    const fetchPrograms = async () => {
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${deptId}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                const progs: Program[] = data.programs || [];
                setPrograms(progs);

                // Fetch semesters for each program
                const semMap: Record<string, Semester[]> = {};
                for (const prog of progs) {
                    try {
                        const semRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${prog.id}`, { headers: getAuthHeaders() });
                        if (semRes.ok) {
                            const semData = await semRes.json();
                            semMap[prog.id] = semData.semesters || [];
                        }
                    } catch { }
                }
                setAllSemesters(semMap);
            }
        } catch { }
    };

    useEffect(() => { fetchStudents(true); fetchPrograms(); }, [deptId]);

    // Organize students by program -> (batch, semester)
    const programStudentMap = useMemo(() => {
        const map: Record<string, {
            program: Program;
            cards: { key: string; batch: string; semNum: number; students: Student[] }[];
        }> = {};

        for (const prog of programs) {
            const progStudents = students.filter(s => s.program_name === prog.program_name);
            const cardMap: Record<string, { batch: string; semNum: number; students: Student[] }> = {};

            for (const s of progStudents) {
                const cardKey = `${s.admission_year}-sem-${s.semester_number}`;
                if (!cardMap[cardKey]) {
                    cardMap[cardKey] = { batch: s.admission_year, semNum: s.semester_number, students: [] };
                }
                cardMap[cardKey].students.push(s);
            }

            const cards = Object.entries(cardMap)
                .map(([key, val]) => ({ key: `${prog.id}-${key}`, ...val }))
                .sort((a, b) => {
                    const batchCmp = b.batch.localeCompare(a.batch);
                    if (batchCmp !== 0) return batchCmp;
                    return a.semNum - b.semNum;
                });

            map[prog.id] = { program: prog, cards };
        }
        return map;
    }, [programs, students]);

    // Get filtered students for current expanded card
    const expandedStudents = useMemo(() => {
        if (!expandedCard) return [];
        for (const progData of Object.values(programStudentMap)) {
            const card = progData.cards.find(c => c.key === expandedCard);
            if (card) {
                let list = card.students;
                if (search) {
                    const q = search.toLowerCase();
                    list = list.filter(s => getFullName(s).toLowerCase().includes(q) || s.roll_no.toLowerCase().includes(q));
                }
                return list;
            }
        }
        return [];
    }, [expandedCard, programStudentMap, search]);

    const totalPages = Math.ceil(expandedStudents.length / PAGE_SIZE);
    const paginated = expandedStudents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const handleRoleChange = (userId: string, newRole: string) => {
        setPendingRoles(prev => ({ ...prev, [userId]: newRole }));
    };

    const handleSaveRoles = async () => {
        setSavingRoles(true);
        try {
            for (const [userId, role] of Object.entries(pendingRoles)) {
                await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/users/assign-role`, {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ user_id: userId, role })
                });
            }
            // Optimistic: update roles locally
            setStudents(prev => prev.map(s => pendingRoles[s.id] ? { ...s, role: pendingRoles[s.id] } : s));
            setPendingRoles({});
            setRoleEditMode(false);
        } catch { }
        finally { setSavingRoles(false); }
    };

    const handleCancelRoles = () => {
        setPendingRoles({});
        setRoleEditMode(false);
    };

    const handleDelete = async () => {
        if (!deletingId) return;
        setDeleteLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/hod/students/${deletingId}`, {
                method: "DELETE",
                headers: getAuthHeaders()
            });
            if (res.ok) {
                // Optimistic: remove student from local state instantly
                setStudents(prev => prev.filter(s => s.id !== deletingId));
                setDeletingId(null);
            } else {
                const data = await res.json();
                alert(data.error || "Failed to delete");
            }
        } catch { alert("Failed to delete student"); }
        finally { setDeleteLoading(false); }
    };

    const getRoleBadge = (role: string) => {
        switch (role?.toLowerCase()) {
            case 'cr':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-blue-100 text-blue-700 border border-blue-200">CR</span>;
            case 'vcr':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-purple-100 text-purple-700 border border-purple-200">VCR</span>;
            default:
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-gray-100 text-gray-600 border border-gray-200">Student</span>;
        }
    };

    if (loading) return <div className="flex items-center justify-center py-20"><Loader2 size={32} className="text-blue-500 animate-spin" /></div>;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-lg">
                        <GraduationCap className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Manage Students</h1>
                        <p className="text-sm text-gray-500">{students.length} students in department</p>
                    </div>
                </div>
            </div>

            {/* Program Columns */}
            {programs.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-gray-200 py-16 flex flex-col items-center gap-3 text-center">
                    <GraduationCap size={40} className="text-gray-300" />
                    <p className="text-gray-500 font-medium">No programs found</p>
                </div>
            ) : (
                <div className={`grid gap-6 ${programs.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
                    {programs.map((prog, progIdx) => {
                        const progData = programStudentMap[prog.id];
                        if (!progData) return null;
                        const { cards } = progData;
                        const progColor = progIdx === 0
                            ? { bg: 'from-blue-600 to-indigo-600', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' }
                            : { bg: 'from-emerald-600 to-teal-600', light: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' };

                        const totalProgStudents = cards.reduce((sum, c) => sum + c.students.length, 0);

                        return (
                            <div key={prog.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                                {/* Program Header */}
                                <div className={`bg-gradient-to-r ${progColor.bg} px-5 py-4 flex items-center justify-between`}>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                                            <GraduationCap size={20} className="text-white" />
                                        </div>
                                        <div>
                                            <h3 className="text-white font-bold text-lg">{prog.program_code}</h3>
                                            <p className="text-white/70 text-xs">{prog.program_name}</p>
                                        </div>
                                    </div>
                                    <span className="bg-white/20 text-white text-xs font-bold px-3 py-1.5 rounded-lg">
                                        {totalProgStudents} Student{totalProgStudents !== 1 ? 's' : ''}
                                    </span>
                                </div>

                                {/* Batch+Semester Cards */}
                                <div className="p-4">
                                    {cards.length === 0 ? (
                                        <div className="text-center py-8 text-gray-400 text-sm">No students enrolled yet</div>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                            {cards.map((card) => {
                                                const isExpanded = expandedCard === card.key;
                                                return (
                                                    <button
                                                        key={card.key}
                                                        onClick={() => {
                                                            setExpandedCard(isExpanded ? null : card.key);
                                                            setPage(1);
                                                            setSearch("");
                                                            setRoleEditMode(false);
                                                            setPendingRoles({});
                                                        }}
                                                        className={`relative p-4 rounded-xl border-2 transition-all duration-200 text-left group ${isExpanded
                                                            ? `${progColor.border} ${progColor.light} shadow-md scale-[1.02]`
                                                            : 'border-gray-100 hover:border-gray-200 hover:shadow-sm bg-gray-50/50'
                                                            }`}
                                                    >
                                                        <div className={`text-sm font-bold ${isExpanded ? progColor.text : 'text-gray-800'}`}>
                                                            Batch {card.batch}
                                                        </div>
                                                        <div className="text-xs text-gray-500 mt-0.5">
                                                            Sem {card.semNum} · {card.students.length} student{card.students.length !== 1 ? 's' : ''}
                                                        </div>
                                                        <ChevronDown size={14} className={`absolute top-3 right-3 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>

                                {/* Expanded Student Table */}
                                {cards.map((card) => {
                                    if (expandedCard !== card.key) return null;
                                    return (
                                        <div key={`table-${card.key}`} className="border-t border-gray-100 animate-in fade-in slide-in-from-top-2 duration-300">
                                            {/* Table Header Bar */}
                                            <div className={`px-5 py-3 ${progColor.light} flex items-center justify-between flex-wrap gap-3`}>
                                                <span className={`font-bold text-sm ${progColor.text}`}>
                                                    {prog.program_code} — Batch {card.batch}, Sem {card.semNum}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    {/* Role Edit Toggle */}
                                                    {!roleEditMode ? (
                                                        <button
                                                            onClick={() => setRoleEditMode(true)}
                                                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 hover:border-blue-300 transition-all shadow-sm"
                                                        >
                                                            <Shield size={13} />
                                                            Assign CR/VCR
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <button
                                                                onClick={handleSaveRoles}
                                                                disabled={savingRoles || Object.keys(pendingRoles).length === 0}
                                                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors shadow-sm disabled:opacity-50"
                                                            >
                                                                {savingRoles ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                                                                Save ({Object.keys(pendingRoles).length})
                                                            </button>
                                                            <button
                                                                onClick={handleCancelRoles}
                                                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50 transition-colors"
                                                            >
                                                                <ShieldOff size={13} />
                                                                Cancel
                                                            </button>
                                                        </div>
                                                    )}
                                                    <button onClick={() => { setExpandedCard(null); setRoleEditMode(false); setPendingRoles({}); }} className="p-1.5 hover:bg-white/60 rounded-lg transition-colors">
                                                        <X size={16} className="text-gray-500" />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Search */}
                                            <div className="px-5 py-3 bg-white border-b border-gray-100">
                                                <div className="relative max-w-xs">
                                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input
                                                        type="text" placeholder="Search name or roll..."
                                                        value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
                                                        className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    />
                                                </div>
                                            </div>

                                            {/* Table */}
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                    <thead>
                                                        <tr className="bg-gray-50 border-b border-gray-200">
                                                            <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider w-12">SN</th>
                                                            <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Name</th>
                                                            <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Roll No</th>
                                                            <th className="text-left px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Role</th>
                                                            <th className="text-right px-5 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                        {paginated.length === 0 ? (
                                                            <tr><td colSpan={5} className="text-center py-8 text-gray-400">
                                                                <GraduationCap size={28} className="mx-auto text-gray-300 mb-2" />
                                                                No students found
                                                            </td></tr>
                                                        ) : paginated.map((s, idx) => (
                                                            <tr key={s.id} className="hover:bg-emerald-50/20 transition-colors">
                                                                <td className="px-5 py-3 text-gray-400 font-mono text-xs">{(page - 1) * PAGE_SIZE + idx + 1}</td>
                                                                <td className="px-5 py-3 font-semibold text-gray-800">{getFullName(s)}</td>
                                                                <td className="px-5 py-3"><span className="font-mono text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md">{s.roll_no}</span></td>
                                                                <td className="px-5 py-3">
                                                                    {roleEditMode ? (
                                                                        <select
                                                                            className="px-2.5 py-1.5 border border-blue-300 rounded-lg text-xs font-medium focus:ring-2 focus:ring-blue-500 bg-blue-50/50 transition-colors"
                                                                            value={pendingRoles[s.id] || s.role}
                                                                            onChange={e => handleRoleChange(s.id, e.target.value)}
                                                                        >
                                                                            <option value="student">Student</option>
                                                                            <option value="cr">CR</option>
                                                                            <option value="vcr">VCR</option>
                                                                        </select>
                                                                    ) : (
                                                                        getRoleBadge(s.role)
                                                                    )}
                                                                </td>
                                                                <td className="px-5 py-3 text-right">
                                                                    <button onClick={() => setDeletingId(s.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                                        <Trash2 size={16} />
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Pagination */}
                                            {totalPages > 1 && (
                                                <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50/50">
                                                    <span className="text-xs text-gray-500">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, expandedStudents.length)} of {expandedStudents.length}</span>
                                                    <div className="flex items-center gap-2">
                                                        <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition-colors"><ChevronLeft size={16} /></button>
                                                        <span className="text-sm font-medium text-gray-700 px-2">{page} / {totalPages}</span>
                                                        <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition-colors"><ChevronRight size={16} /></button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Delete Confirmation */}
            {deletingId && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setDeletingId(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-red-100 rounded-full"><AlertTriangle size={24} className="text-red-600" /></div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Delete Student</h3>
                                <p className="text-sm text-gray-500">This action cannot be undone</p>
                            </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-6">Are you sure? All attendance records for this student will also be removed.</p>
                        <div className="flex justify-end gap-3">
                            <button onClick={() => setDeletingId(null)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors">Cancel</button>
                            <button onClick={handleDelete} disabled={deleteLoading} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2">
                                {deleteLoading && <Loader2 size={14} className="animate-spin" />}
                                Delete Student
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageStudents;
