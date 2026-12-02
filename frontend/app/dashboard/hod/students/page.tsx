// app/dashboard/hod/students/page.tsx
"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ManageStudents from "@/components/dashboard_view/hod/ManageStudents";
import { getAuthHeaders } from "@/lib/auth";

export default function HODStudentsPage() {
    const [deptId, setDeptId] = useState("");

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`, { headers: getAuthHeaders() });
                if (res.ok) {
                    const data = await res.json();
                    setDeptId(data.teacher?.department_id || "");
                }
            } catch { }
        };
        fetchProfile();
    }, []);

    if (!deptId) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full" /></div>;

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-gray-100">
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/hod" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                    <span className="text-gray-300">/</span>
                    <span className="text-sm font-semibold text-gray-800">Manage Students</span>
                </div>
            </div>
            <div className="p-4 sm:p-6 lg:p-8">
                <ManageStudents deptId={deptId} />
            </div>
        </div>
    );
}
