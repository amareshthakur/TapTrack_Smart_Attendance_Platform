// app/dashboard/admin/manage-roles/page.tsx
"use client";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Building2,
    ChevronDown,
    Shield,
    ShieldCheck,
    User,
    Users,
    Loader2,
    AlertTriangle,
    Check,
    X,
    Crown,
    Star,
    RefreshCw,
} from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";

interface Department {
    id: string;
    name: string;
}

interface TeacherWithRole {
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
    role: string;
}

const ASSIGNABLE_ROLES = [
    { value: "teacher", label: "Teacher", icon: User, color: "text-gray-600", bg: "bg-gray-50", border: "border-gray-200", hoverBg: "hover:bg-gray-100" },
    { value: "hod", label: "HOD", icon: Crown, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200", hoverBg: "hover:bg-blue-100" },
    { value: "dhod", label: "DHOD", icon: Star, color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-200", hoverBg: "hover:bg-indigo-100" },
    { value: "admin", label: "Admin", icon: ShieldCheck, color: "text-red-600", bg: "bg-red-50", border: "border-red-200", hoverBg: "hover:bg-red-100" },
];

export default function ManageRolesPage() {
    const [departments, setDepartments] = useState<Department[]>([]);
    const [selectedDeptId, setSelectedDeptId] = useState("");
    const [teachers, setTeachers] = useState<TeacherWithRole[]>([]);
    const [deptLoading, setDeptLoading] = useState(true);
    const [teachersLoading, setTeachersLoading] = useState(false);
    const [deptError, setDeptError] = useState<string | null>(null);
    const [teacherError, setTeacherError] = useState<string | null>(null);
    const [actionMessage, setActionMessage] = useState<{
        type: "success" | "error";
        text: string;
    } | null>(null);
    const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
    const [confirmAction, setConfirmAction] = useState<{
        userId: string;
        userName: string;
        newRole: string;
        currentRole: string;
    } | null>(null);

    // Fetch departments
    useEffect(() => {
        const fetchDepartments = async () => {
            setDeptLoading(true);
            setDeptError(null);
            try {
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/v1/api/departments`,
                    { headers: getAuthHeaders() }
                );
                if (!res.ok) {
                    setDeptError(`Server returned ${res.status}`);
                    setDeptLoading(false);
                    return;
                }
                const data = await res.json();
                const allDepts: Department[] = data.departments || data || [];
                // Filter out the Administrator department
                const depts = allDepts.filter(
                    (d: Department) => d.name && d.name.toLowerCase() !== "administrator"
                );
                setDepartments(depts);
                if (depts.length > 0) {
                    setSelectedDeptId(depts[0].id);
                }
            } catch (err: any) {
                console.error("Error fetching departments:", err);
                setDeptError(err?.message || "Failed to fetch departments");
            }
            setDeptLoading(false);
        };
        fetchDepartments();
    }, []);

    // Fetch teachers with roles when department changes
    const fetchTeachersWithRoles = useCallback(async () => {
        if (!selectedDeptId) return;
        setTeachersLoading(true);
        setTeacherError(null);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/teachers-with-roles?dept_id=${selectedDeptId}`,
                { headers: getAuthHeaders() }
            );
            if (!res.ok) {
                const errText = await res.text();
                console.error("teachers-with-roles error:", res.status, errText);
                setTeacherError(`Failed to fetch teachers (${res.status})`);
                setTeachersLoading(false);
                return;
            }
            const data = await res.json();
            setTeachers(data.teachers || []);
        } catch (err: any) {
            console.error("Error fetching teachers:", err);
            setTeacherError(err?.message || "Failed to fetch teachers");
        }
        setTeachersLoading(false);
    }, [selectedDeptId]);

    useEffect(() => {
        fetchTeachersWithRoles();
    }, [fetchTeachersWithRoles]);

    const handleAssignRole = async (userId: string, newRole: string) => {
        setAssigningUserId(userId);
        setActionMessage(null);
        setConfirmAction(null);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/users/assign-role`,
                {
                    method: "POST",
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ user_id: userId, role: newRole }),
                }
            );

            if (res.ok) {
                const roleLabel =
                    ASSIGNABLE_ROLES.find((r) => r.value === newRole)?.label || newRole;
                setActionMessage({
                    type: "success",
                    text: `Successfully assigned ${roleLabel} role!`,
                });
                // Refresh the list to get updated roles
                await fetchTeachersWithRoles();
            } else {
                const errData = await res.json().catch(() => ({ error: "Unknown error" }));
                setActionMessage({
                    type: "error",
                    text: errData.error || `Failed to assign role (${res.status})`,
                });
            }
        } catch {
            setActionMessage({ type: "error", text: "Network error. Please try again." });
        }
        setAssigningUserId(null);
        setTimeout(() => setActionMessage(null), 5000);
    };

    const getFullName = (t: TeacherWithRole) =>
        [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ");

    const getRoleBadge = (role: string) => {
        const info = ASSIGNABLE_ROLES.find((r) => r.value === role);
        if (!info) return <span className="text-xs text-gray-400 italic">{role}</span>;
        const Icon = info.icon;
        return (
            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${info.bg} ${info.color} border ${info.border}`}>
                <Icon size={12} />
                {info.label}
            </span>
        );
    };

    const currentHOD = teachers.find((t) => t.role === "hod");
    const currentDHOD = teachers.find((t) => t.role === "dhod");

    if (deptLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-gray-100">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 size={32} className="text-blue-500 animate-spin" />
                    <p className="text-sm text-gray-500">Loading departments...</p>
                </div>
            </div>
        );
    }

    if (deptError) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-gray-100 p-4">
                <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md text-center border border-red-100">
                    <AlertTriangle size={40} className="text-red-400 mx-auto mb-4" />
                    <h2 className="text-lg font-bold text-gray-800 mb-2">Failed to load departments</h2>
                    <p className="text-sm text-gray-500 mb-4">{deptError}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors text-sm"
                    >
                        <RefreshCw size={14} />
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-gray-100">
            {/* Header */}
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard/admin" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                        <span className="text-gray-300">/</span>
                        <span className="text-sm font-semibold text-gray-800">Manage HOD / DHOD</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Building2 size={16} className="text-gray-400" />
                        <select
                            value={selectedDeptId}
                            onChange={(e) => setSelectedDeptId(e.target.value)}
                            className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 shadow-sm min-w-[220px]"
                        >
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Info Banner */}
            <div className="mx-4 sm:mx-6 lg:mx-8 mt-4">
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/60 rounded-2xl p-5 flex items-start gap-4">
                    <div className="p-2.5 bg-blue-100 rounded-xl shrink-0">
                        <Shield size={20} className="text-blue-600" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-blue-900">Role Assignment</p>
                        <p className="text-xs text-blue-700/80 mt-1 leading-relaxed">
                            Assign <strong>HOD</strong> or <strong>DHOD</strong> roles to teachers in this department.
                            Each department allows <strong>one HOD</strong> and <strong>one DHOD</strong>.
                            You can also promote teachers to <strong>Admin</strong> (system-wide access).
                        </p>
                    </div>
                </div>
            </div>

            {/* Current HOD/DHOD Overview */}
            {!teachersLoading && !teacherError && (
                <div className="mx-4 sm:mx-6 lg:mx-8 mt-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
                            <div className="p-3 bg-blue-50 rounded-xl">
                                <Crown size={20} className="text-blue-600" />
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Current HOD</p>
                                <p className="text-sm font-bold text-gray-800 mt-0.5">
                                    {currentHOD ? getFullName(currentHOD) : "Not Assigned"}
                                </p>
                                {currentHOD && (
                                    <p className="text-xs text-gray-400 mt-0.5">{currentHOD.email}</p>
                                )}
                            </div>
                        </div>
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-4">
                            <div className="p-3 bg-indigo-50 rounded-xl">
                                <Star size={20} className="text-indigo-600" />
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Current DHOD</p>
                                <p className="text-sm font-bold text-gray-800 mt-0.5">
                                    {currentDHOD ? getFullName(currentDHOD) : "Not Assigned"}
                                </p>
                                {currentDHOD && (
                                    <p className="text-xs text-gray-400 mt-0.5">{currentDHOD.email}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Action Message */}
            {actionMessage && (
                <div className="mx-4 sm:mx-6 lg:mx-8 mt-4">
                    <div className={`rounded-xl p-4 flex items-center gap-3 border ${actionMessage.type === "success" ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"}`}>
                        {actionMessage.type === "success" ? <Check size={18} className="text-green-600 shrink-0" /> : <AlertTriangle size={18} className="text-red-600 shrink-0" />}
                        <span className="text-sm font-medium">{actionMessage.text}</span>
                        <button onClick={() => setActionMessage(null)} className="ml-auto p-1 hover:bg-white/50 rounded-lg transition-colors">
                            <X size={14} />
                        </button>
                    </div>
                </div>
            )}

            {/* Confirm Modal */}
            {confirmAction && (
                <div className="fixed inset-0 z-50 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
                        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
                            <h3 className="text-white font-bold text-lg">Confirm Role Change</h3>
                        </div>
                        <div className="p-6">
                            <p className="text-gray-700 text-sm">
                                Change <strong>{confirmAction.userName}</strong>&apos;s role:
                            </p>
                            <div className="flex items-center gap-3 mt-3">
                                {getRoleBadge(confirmAction.currentRole)}
                                <span className="text-gray-400">→</span>
                                {getRoleBadge(confirmAction.newRole)}
                            </div>
                            {(confirmAction.newRole === "hod" || confirmAction.newRole === "dhod") && (
                                <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
                                    <p className="text-xs text-amber-700">
                                        <strong>Note:</strong> Only one {confirmAction.newRole.toUpperCase()} per department.
                                        If another teacher already holds this role, this will fail.
                                    </p>
                                </div>
                            )}
                            {confirmAction.newRole === "admin" && (
                                <div className="mt-4 bg-red-50 border border-red-200 rounded-xl p-3">
                                    <p className="text-xs text-red-700">
                                        <strong>Warning:</strong> Admin grants full system-wide access across all departments.
                                    </p>
                                </div>
                            )}
                        </div>
                        <div className="px-6 pb-6 flex gap-3 justify-end">
                            <button onClick={() => setConfirmAction(null)} className="px-5 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors text-sm">
                                Cancel
                            </button>
                            <button
                                onClick={() => handleAssignRole(confirmAction.userId, confirmAction.newRole)}
                                disabled={assigningUserId === confirmAction.userId}
                                className="px-5 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors text-sm disabled:opacity-50 flex items-center gap-2"
                            >
                                {assigningUserId === confirmAction.userId ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Teachers List */}
            <div className="p-4 sm:p-6 lg:p-8">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                        Teachers in {departments.find(d => d.id === selectedDeptId)?.name || "Department"}
                    </h2>
                    <button
                        onClick={fetchTeachersWithRoles}
                        disabled={teachersLoading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                    >
                        <RefreshCw size={12} className={teachersLoading ? "animate-spin" : ""} />
                        Refresh
                    </button>
                </div>
                {teachersLoading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <Loader2 size={32} className="text-blue-500 animate-spin" />
                        <p className="text-sm text-gray-500">Loading teachers...</p>
                    </div>
                ) : teacherError ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <AlertTriangle size={32} className="text-red-400" />
                        <p className="text-sm text-red-600 font-medium">{teacherError}</p>
                        <button onClick={fetchTeachersWithRoles} className="text-xs text-blue-600 hover:underline mt-2">Try again</button>
                    </div>
                ) : teachers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                        <Users size={40} className="text-gray-300" />
                        <p className="text-gray-500 font-medium">No teachers found in this department</p>
                        <p className="text-xs text-gray-400">Teachers must register and complete their profile first.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {teachers.map((teacher) => (
                            <div key={teacher.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-all duration-200">
                                <div className="flex items-center gap-4 flex-wrap">
                                    {/* Avatar */}
                                    <div className="shrink-0">
                                        {teacher.image_url ? (
                                            <img src={teacher.image_url} alt={getFullName(teacher)} className="w-12 h-12 rounded-full object-cover border-2 border-gray-100" />
                                        ) : (
                                            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
                                                {(teacher.first_name?.[0] || "")}{(teacher.last_name?.[0] || "")}
                                            </div>
                                        )}
                                    </div>

                                    {/* Info */}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <h3 className="font-bold text-gray-800 text-sm">{getFullName(teacher)}</h3>
                                            {getRoleBadge(teacher.role)}
                                        </div>
                                        <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500 flex-wrap">
                                            <span>{teacher.email}</span>
                                            {teacher.employee_id && (
                                                <>
                                                    <span className="text-gray-300">•</span>
                                                    <span className="font-mono bg-gray-50 px-1.5 py-0.5 rounded">{teacher.employee_id}</span>
                                                </>
                                            )}
                                            {teacher.designation && (
                                                <>
                                                    <span className="text-gray-300">•</span>
                                                    <span>{teacher.designation}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Role Actions */}
                                    <div className="shrink-0 flex items-center gap-2 flex-wrap justify-end">
                                        {ASSIGNABLE_ROLES.filter((r) => r.value !== teacher.role).map((role) => {
                                            const Icon = role.icon;
                                            return (
                                                <button
                                                    key={role.value}
                                                    onClick={() =>
                                                        setConfirmAction({
                                                            userId: teacher.user_id,
                                                            userName: getFullName(teacher),
                                                            newRole: role.value,
                                                            currentRole: teacher.role,
                                                        })
                                                    }
                                                    disabled={!!assigningUserId}
                                                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-all disabled:opacity-50 ${role.border} ${role.color} ${role.hoverBg}`}
                                                    title={`Assign ${role.label}`}
                                                >
                                                    <Icon size={14} />
                                                    <span className="hidden sm:inline">{role.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
