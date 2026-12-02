// app/dashboard/admin/subjects/[subjectId]/attendance/page.tsx
"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import HODSubjectAttendance from "@/components/dashboard_view/hod/HODSubjectAttendance";

export default function AdminSubjectAttendancePage() {
    const params = useParams();
    const subjectId = params.subjectId as string;

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-gray-100">
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/admin" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                    <span className="text-gray-300">/</span>
                    <span className="text-sm font-semibold text-gray-800">Subject Attendance</span>
                </div>
            </div>
            <div className="p-4 sm:p-6 lg:p-8">
                <HODSubjectAttendance subjectId={subjectId} />
            </div>
        </div>
    );
}
