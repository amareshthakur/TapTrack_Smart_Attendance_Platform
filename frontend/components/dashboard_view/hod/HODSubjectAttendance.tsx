// components/dashboard_view/hod/HODSubjectAttendance.tsx
"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { Loader2, BookOpen, User, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface AttendanceData {
    subject: {
        id: string;
        code: string;
        name: string;
        program: string;
        semester_number: number;
    };
    teacher: {
        name: string;
        total_classes: number;
    };
    dates: string[];
    students: {
        id: string;
        roll_no: string;
        name: string;
        batch_program: string;
        attendance: Record<string, string>;
        percentage: number;
    }[];
}

const statusBg: Record<string, string> = {
    present: "bg-green-500 text-white",
    absent: "bg-red-500 text-white",
    delay_present: "bg-yellow-400 text-gray-800",
    excused: "bg-blue-400 text-white",
    none: "bg-gray-100 text-gray-400",
};

const statusLabel: Record<string, string> = {
    present: "P",
    absent: "A",
    delay_present: "DP",
    excused: "E",
    none: "-",
};

const getPercentageColor = (p: number) => {
    if (p >= 80) return "text-green-700 bg-green-100";
    if (p >= 70) return "text-yellow-700 bg-yellow-100";
    return "text-red-700 bg-red-100";
};

const formatDate = (d: string) => {
    const date = new Date(d);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const HODSubjectAttendance = ({ subjectId }: { subjectId: string }) => {
    const [data, setData] = useState<AttendanceData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hod/subjects/${subjectId}/attendance`,
                    { headers: getAuthHeaders() }
                );
                if (res.ok) {
                    const json = await res.json();
                    setData(json);
                } else {
                    const errData = await res.json();
                    setError(errData.error || "Failed to load attendance data");
                }
            } catch (err) {
                setError("Failed to fetch attendance data");
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [subjectId]);

    if (loading) return (
        <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="text-blue-500 animate-spin" />
        </div>
    );

    if (error) return (
        <div className="text-center py-20">
            <p className="text-red-500 font-medium">{error}</p>
            <Link href="/dashboard/hod" className="text-blue-500 hover:underline text-sm mt-2 inline-block">Back to Dashboard</Link>
        </div>
    );

    if (!data) return null;

    const subject = data.subject;
    const teacher = data.teacher;
    const dates = data.dates || [];
    const students = data.students || [];

    return (
        <div className="space-y-6">
            {/* Teacher & Subject Header Card */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-indigo-600 to-purple-700 px-6 py-5">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <BookOpen size={18} className="text-indigo-200" />
                                <span className="text-indigo-200 text-xs font-semibold uppercase tracking-wider">Subject Attendance Report</span>
                            </div>
                            <h2 className="text-2xl font-bold text-white">{subject.name}</h2>
                            <p className="text-indigo-200 text-sm mt-1 font-mono">{subject.code}</p>
                        </div>
                        <div className="text-right shrink-0">
                            <div className="bg-white/10 backdrop-blur-sm px-4 py-3 rounded-xl border border-white/20">
                                <p className="text-2xl font-bold text-white">{teacher.total_classes}</p>
                                <p className="text-xs text-indigo-200">Classes Conducted</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="px-6 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-gradient-to-r from-indigo-50/50 to-purple-50/50">
                    <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Teacher</p>
                        <p className="text-sm font-bold text-gray-800 flex items-center gap-1.5 mt-1">
                            <User size={14} className="text-indigo-500" /> {teacher.name}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Program</p>
                        <p className="text-sm font-bold text-gray-800 mt-1">{subject.program || "—"}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Semester</p>
                        <p className="text-sm font-bold text-gray-800 mt-1">Semester {subject.semester_number}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">Total Students</p>
                        <p className="text-sm font-bold text-gray-800 mt-1">{students.length}</p>
                    </div>
                </div>
            </div>

            {/* Excel-like Attendance Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                    <h3 className="font-bold text-gray-800">Student Attendance Sheet</h3>
                    <div className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1"><span className="w-3 h-3 bg-green-500 rounded-sm inline-block" /> Present</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 bg-red-500 rounded-sm inline-block" /> Absent</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 bg-yellow-400 rounded-sm inline-block" /> Delay</span>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm whitespace-nowrap">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200">
                                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider sticky left-0 bg-gray-50 z-10">#</th>
                                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider sticky left-10 bg-gray-50 z-10 min-w-[180px]">Student</th>
                                <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider sticky left-[220px] bg-gray-50 z-10">Roll</th>
                                <th className="text-center px-3 py-3 font-semibold text-gray-600 text-xs uppercase tracking-wider">%</th>
                                {dates.map(d => (
                                    <th key={d} className="text-center px-2 py-3 font-semibold text-gray-500 text-[10px] uppercase tracking-wider min-w-[40px]">
                                        <div className="flex flex-col items-center gap-0.5">
                                            <span>{formatDate(d)}</span>
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {students.length === 0 ? (
                                <tr><td colSpan={4 + dates.length} className="text-center py-12 text-gray-500">No students enrolled</td></tr>
                            ) : students.map((s, idx) => (
                                <tr key={s.id} className="hover:bg-blue-50/20 transition-colors">
                                    <td className="px-4 py-2.5 text-gray-400 font-mono text-xs sticky left-0 bg-white z-10">{idx + 1}</td>
                                    <td className="px-4 py-2.5 font-semibold text-gray-800 text-xs sticky left-10 bg-white z-10">{s.name}</td>
                                    <td className="px-4 py-2.5 sticky left-[220px] bg-white z-10">
                                        <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">{s.roll_no}</span>
                                    </td>
                                    <td className="px-3 py-2.5 text-center">
                                        <span className={`font-bold text-xs px-2 py-1 rounded-lg ${getPercentageColor(s.percentage)}`}>
                                            {s.percentage}%
                                        </span>
                                    </td>
                                    {dates.map(d => {
                                        const status = s.attendance[d] || "none";
                                        return (
                                            <td key={d} className="px-1 py-2.5 text-center">
                                                <span className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-[10px] font-bold ${statusBg[status] || statusBg.none}`}>
                                                    {statusLabel[status] || "-"}
                                                </span>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default HODSubjectAttendance;
