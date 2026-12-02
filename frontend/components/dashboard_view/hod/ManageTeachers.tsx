// components/dashboard_view/hod/ManageTeachers.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { getAuthHeaders } from "@/lib/auth";
import {
    Search, Edit3, Trash2, X, Check, ChevronLeft, ChevronRight,
    User, AlertTriangle, Loader2, Users
} from "lucide-react";

interface Teacher {
    id: string;
    user_id: string;
    first_name: string;
    middle_name: string;
    last_name: string;
    email: string;
    employee_id: string;
    designation: string;
    dept_id: string;
    image_url: string;
}

const PAGE_SIZE = 10;

const ManageTeachers = ({ deptId }: { deptId: string }) => {
    const [teachers, setTeachers] = useState<Teacher[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    // Edit state
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ first_name: "", middle_name: "", last_name: "", designation: "" });

    // Delete dialog
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const fetchTeachers = async () => {
        try {
            setLoading(true);
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/teachers?dept_id=${deptId}`, { headers: getAuthHeaders() });
            if (res.ok) {
                const data = await res.json();
                setTeachers(data.teachers || []);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchTeachers(); }, [deptId]);

    const filtered = useMemo(() => {
        if (!search) return teachers;
        const q = search.toLowerCase();
        return teachers.filter(t =>
            `${t.first_name} ${t.middle_name || ""} ${t.last_name}`.toLowerCase().includes(q) ||
            (t.email || "").toLowerCase().includes(q) ||
            (t.employee_id || "").toLowerCase().includes(q)
        );
    }, [teachers, search]);

    const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
    const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const handleEdit = (t: Teacher) => {
        setEditingId(t.id);
        setEditForm({
            first_name: t.first_name,
            middle_name: t.middle_name || "",
            last_name: t.last_name,
            designation: t.designation
        });
    };

    const handleSaveEdit = async () => {
        if (!editingId) return;
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/hod/teachers/${editingId}`, {
                method: "PUT",
                headers: getAuthHeaders(),
                body: JSON.stringify(editForm)
            });
            if (res.ok) {
                setEditingId(null);
                fetchTeachers();
            } else {
                const data = await res.json();
                alert(data.error || "Failed to update");
            }
        } catch { alert("Failed to update teacher"); }
    };

    const handleDelete = async () => {
        if (!deletingId) return;
        setDeleteLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/hod/teachers/${deletingId}`, {
                method: "DELETE",
                headers: getAuthHeaders()
            });
            if (res.ok) {
                setDeletingId(null);
                fetchTeachers();
            } else {
                const data = await res.json();
                alert(data.error || "Failed to delete");
            }
        } catch { alert("Failed to delete teacher"); }
        finally { setDeleteLoading(false); }
    };

    if (loading) return (
        <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="text-blue-500 animate-spin" />
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg">
                        <Users className="text-white" size={24} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Manage Teachers</h1>
                        <p className="text-sm text-gray-500">{teachers.length} teachers in department</p>
                    </div>
                </div>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    type="text"
                    placeholder="Search by name, email, or ID..."
                    value={search}
                    onChange={e => { setSearch(e.target.value); setPage(1); }}
                    className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
                />
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gradient-to-r from-gray-50 to-blue-50/40 border-b border-gray-200">
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">#</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">Name</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">Employee ID</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">Email</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">Designation</th>
                                <th className="text-right px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {paginated.length === 0 ? (
                                <tr><td colSpan={6} className="text-center py-12 text-gray-500">
                                    <User size={32} className="mx-auto text-gray-300 mb-2" />
                                    No teachers found.
                                </td></tr>
                            ) : paginated.map((t, idx) => (
                                <tr key={t.id} className="hover:bg-blue-50/30 transition-colors">
                                    <td className="px-5 py-3.5 text-gray-400 font-mono text-xs">{(page - 1) * PAGE_SIZE + idx + 1}</td>
                                    <td className="px-5 py-3.5">
                                        {editingId === t.id ? (
                                            <div className="flex gap-2">
                                                <input className="px-2 py-1 border rounded-lg text-sm w-24" value={editForm.first_name} onChange={e => setEditForm(p => ({ ...p, first_name: e.target.value }))} placeholder="First" />
                                                <input className="px-2 py-1 border rounded-lg text-sm w-20" value={editForm.middle_name} onChange={e => setEditForm(p => ({ ...p, middle_name: e.target.value }))} placeholder="Mid" />
                                                <input className="px-2 py-1 border rounded-lg text-sm w-24" value={editForm.last_name} onChange={e => setEditForm(p => ({ ...p, last_name: e.target.value }))} placeholder="Last" />
                                            </div>
                                        ) : (
                                            <span className="font-semibold text-gray-800">{t.first_name} {t.middle_name || ""} {t.last_name}</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <span className="font-mono text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-md">{t.employee_id || "—"}</span>
                                    </td>
                                    <td className="px-5 py-3.5 text-gray-600">{t.email || "—"}</td>
                                    <td className="px-5 py-3.5">
                                        {editingId === t.id ? (
                                            <input className="px-2 py-1 border rounded-lg text-sm w-32" value={editForm.designation} onChange={e => setEditForm(p => ({ ...p, designation: e.target.value }))} />
                                        ) : (
                                            <span className="text-gray-600">{t.designation || "—"}</span>
                                        )}
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        {editingId === t.id ? (
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={handleSaveEdit} className="p-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors">
                                                    <Check size={16} />
                                                </button>
                                                <button onClick={() => setEditingId(null)} className="p-2 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-colors">
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => handleEdit(t)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit">
                                                    <Edit3 size={16} />
                                                </button>
                                                <button onClick={() => setDeletingId(t.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50/50">
                        <span className="text-xs text-gray-500">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
                        <div className="flex items-center gap-2">
                            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition-colors">
                                <ChevronLeft size={16} />
                            </button>
                            <span className="text-sm font-medium text-gray-700 px-2">{page} / {totalPages}</span>
                            <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition-colors">
                                <ChevronRight size={16} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Delete Confirmation Dialog */}
            {deletingId && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setDeletingId(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-red-100 rounded-full">
                                <AlertTriangle size={24} className="text-red-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Delete Teacher</h3>
                                <p className="text-sm text-gray-500">This action cannot be undone</p>
                            </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-6">
                            Are you sure you want to delete this teacher? All their subject assignments and related data will also be removed.
                        </p>
                        <div className="flex justify-end gap-3">
                            <button onClick={() => setDeletingId(null)} className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors">
                                Cancel
                            </button>
                            <button onClick={handleDelete} disabled={deleteLoading} className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center gap-2">
                                {deleteLoading && <Loader2 size={14} className="animate-spin" />}
                                Delete Teacher
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ManageTeachers;
