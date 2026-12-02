// app/dashboard/admin/teachers/page.tsx
"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Building2, ChevronDown } from "lucide-react";
import ManageTeachers from "@/components/dashboard_view/hod/ManageTeachers";
import { getAuthHeaders } from "@/lib/auth";

interface Department { id: string; name: string; }

export default function AdminTeachersPage() {
    const [departments, setDepartments] = useState<Department[]>([]);
    const [selectedDeptId, setSelectedDeptId] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Fetch departments
                const deptRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/departments`, { headers: getAuthHeaders() });
                if (deptRes.ok) {
                    const deptData = await deptRes.json();
                    const depts = deptData.departments || [];
                    setDepartments(depts);
                    // Auto-select first department
                    if (depts.length > 0) {
                        setSelectedDeptId(depts[0].id);
                    }
                }
            } catch { }
            setLoading(false);
        };
        fetchData();
    }, []);

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full" />
        </div>
    );

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-gray-100">
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4">
                        <Link href="/dashboard/admin" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                            <ArrowLeft size={16} />
                            Dashboard
                        </Link>
                        <span className="text-gray-300">/</span>
                        <span className="text-sm font-semibold text-gray-800">Manage Teachers</span>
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
            <div className="p-4 sm:p-6 lg:p-8">
                {selectedDeptId ? (
                    <ManageTeachers key={selectedDeptId} deptId={selectedDeptId} />
                ) : (
                    <div className="text-center py-20 text-gray-400">Select a department to manage teachers</div>
                )}
            </div>
        </div>
    );
}
