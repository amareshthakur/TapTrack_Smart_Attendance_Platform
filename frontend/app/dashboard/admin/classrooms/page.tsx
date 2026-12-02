"use client";
import { useEffect, useState } from "react";
import ManageClassroom from "@/components/dashboard_view/hod/ManageClassroom";
import { getAuthHeaders } from "@/lib/auth";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function AdminClassroomsPage() {
    const [deptId, setDeptId] = useState<string>("");

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`,
                    { headers: getAuthHeaders() }
                );
                if (res.ok) {
                    const data = await res.json();
                    if (data.teacher && data.teacher.department_id) {
                        setDeptId(data.teacher.department_id);
                    }
                }
            } catch (err) {
                console.error(err);
            }
        };
        fetchDashboard();
    }, []);

    if (!deptId) return <div className="p-8 text-center text-gray-500">Loading classrooms...</div>;

    return (
        <div>
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/admin" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                    <span className="text-gray-300">/</span>
                    <span className="text-sm font-semibold text-gray-800">Manage Classrooms</span>
                </div>
            </div>
            <div className="p-4 sm:p-6 lg:p-8 bg-gray-50 min-h-screen"><ManageClassroom deptId={deptId} /></div>
        </div>
    );
}
