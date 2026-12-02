"use client";

import React, { useEffect, useState, useCallback } from "react";
import { ChevronLeft, FileSpreadsheet, Download, Pencil, Save, X, Check, Printer } from "lucide-react";
import Link from "next/link";
import { getAuthHeaders } from "@/lib/auth";
import * as XLSX from "xlsx";

type StudentRecord = {
    id: string;
    roll_no: string;
    name: string;
    batch_program: string;
    attendance: Record<string, string>;
    percentage: number;
};

type SubjectData = {
    id: string;
    code: string;
    name: string;
};

type AttendanceResponse = {
    subject: SubjectData;
    dates: string[];
    students: StudentRecord[];
};

type EditEntry = {
    student_id: string;
    status: string;
};

const STATUS_CYCLE: Record<string, string> = {
    none: "present",
    present: "absent",
    absent: "excused",
    excused: "present",
};

const STATUS_STYLES: Record<string, { display: string; colorClass: string }> = {
    present: { display: "P", colorClass: "text-green-600 font-bold bg-green-50" },
    absent: { display: "A", colorClass: "text-red-600 font-bold bg-red-50" },
    late: { display: "L", colorClass: "text-yellow-600 font-bold bg-yellow-50" },
    excused: { display: "E", colorClass: "text-blue-600 font-bold bg-blue-50" },
    none: { display: "-", colorClass: "text-gray-300" },
};

export default function SubjectAttendanceView({ subjectId, insidePanel }: { subjectId: string; insidePanel?: boolean }) {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<AttendanceResponse | null>(null);

    // Edit mode state
    const [editingDate, setEditingDate] = useState<string | null>(null);
    const [editRecords, setEditRecords] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard/subjects/${subjectId}/attendance`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) throw new Error("Failed to load attendance data.");
            const json = await res.json();
            setData(json);
        } catch (err: any) {
            setError(err.message || "An error occurred");
        } finally {
            setLoading(false);
        }
    }, [subjectId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Start editing a specific date column
    const startEditing = (date: string) => {
        if (!data) return;
        const records: Record<string, string> = {};
        for (const student of data.students) {
            records[student.id] = student.attendance?.[date] || "none";
        }
        setEditRecords(records);
        setEditingDate(date);
        setSaveMessage(null);
    };

    // Toggle a student's status in edit mode
    const toggleStatus = (studentId: string) => {
        setEditRecords(prev => ({
            ...prev,
            [studentId]: STATUS_CYCLE[prev[studentId] || "none"] || "present",
        }));
    };

    // Cancel editing
    const cancelEditing = () => {
        setEditingDate(null);
        setEditRecords({});
        setSaveMessage(null);
    };

    // Save the edited attendance
    const saveAttendance = async () => {
        if (!editingDate || !data) return;
        setSaving(true);
        setSaveMessage(null);
        try {
            const records = Object.entries(editRecords)
                .filter(([_, status]) => status !== "none")
                .map(([student_id, status]) => ({ student_id, status }));

            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard/subjects/${subjectId}/attendance/mark`, {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    subject_id: subjectId,
                    date: editingDate,
                    records,
                }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to save attendance");
            }

            const result = await res.json();
            setSaveMessage(result.message || "Saved successfully!");
            // Refresh data
            await fetchData();
            setEditingDate(null);
            setEditRecords({});
        } catch (err: any) {
            setSaveMessage(`Error: ${err.message}`);
        } finally {
            setSaving(false);
        }
    };

    // Export to Excel
    const exportToExcel = () => {
        if (!data) return;
        const students = data.students || [];
        const dates = data.dates || [];

        // Build header row
        const header = ["SN", "Name", "Roll No", ...dates.map(d => {
            const [_y, m, dd] = d.split("-");
            return `${m}/${dd}`;
        }), "Attendance %"];

        // Build data rows
        const rows = students.map((s, i) => {
            const row: (string | number)[] = [
                i + 1,
                s.name,
                s.roll_no,
                ...dates.map(d => {
                    const st = s.attendance?.[d] || "";
                    if (st === "present") return "P";
                    if (st === "absent") return "A";
                    if (st === "excused") return "E";
                    if (st === "late") return "L";
                    return "-";
                }),
                `${s.percentage}%`,
            ];
            return row;
        });

        const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);

        // Auto-size columns
        ws["!cols"] = header.map((h, i) => ({
            wch: i <= 2 ? Math.max(String(h).length, 12) : 6,
        }));

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Attendance");

        const fileName = `${data.subject.code}_Attendance_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(wb, fileName);
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-500">Loading attendance data...</div>;
    }

    if (error || !data) {
        return (
            <div className="bg-red-50 text-red-600 p-6 rounded-xl border border-red-200">
                <h2 className="text-xl font-bold mb-2">Error</h2>
                <p>{error || "Failed to load"}</p>
                <Link href="/dashboard/teacher" className="mt-4 inline-block text-red-800 hover:underline">
                    &larr; Back to Dashboard
                </Link>
            </div>
        );
    }

    const safeStudents = data.students || [];
    const safeDates = data.dates || [];
    const batchProgramStr = safeStudents.length > 0 ? safeStudents[0].batch_program : "Unknown Batch/Program";

    return (
        <div className={`bg-white overflow-hidden flex flex-col ${insidePanel ? "h-full" : "rounded-2xl shadow-xl border border-gray-100 h-[calc(100vh-4rem)]"}`}>
            {/* Header */}
            <div className="bg-white border-b border-gray-100 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sticky top-0 z-20">
                <div className="flex items-center gap-4">
                    {!insidePanel && (
                        <Link
                            href="/dashboard/teacher"
                            className="p-2 hover:bg-gray-100 rounded-full transition-colors hidden sm:block text-gray-500"
                        >
                            <ChevronLeft size={24} />
                        </Link>
                    )}
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                            <FileSpreadsheet className="text-green-600" />
                            {data.subject.code} - {data.subject.name}
                        </h1>
                        <p className="text-gray-500 text-sm mt-1 font-medium">
                            Attendance Sheet &bull; {batchProgramStr}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {saveMessage && (
                        <span className={`text-sm font-medium ${saveMessage.startsWith("Error") ? "text-red-600" : "text-green-600"}`}>
                            {saveMessage}
                        </span>
                    )}
                    <button
                        onClick={exportToExcel}
                        className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 hover:bg-green-100 font-semibold rounded-lg transition-colors border border-green-200 shadow-xs"
                    >
                        <Download size={18} />
                        Export Excel
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold rounded-lg transition-colors border border-blue-200 shadow-xs"
                    >
                        <Printer size={18} />
                        Print
                    </button>
                </div>
            </div>

            {/* Tip Bar */}
            <div className="bg-indigo-50 border-b border-indigo-100 px-4 py-2 text-sm text-indigo-700 flex items-center gap-2">
                <Pencil size={14} />
                <span>Click on any date column header to edit attendance for that day. Click the cells to toggle P → A → E.</span>
            </div>

            {/* Spreadsheet Table Container */}
            <div className="flex-1 overflow-auto bg-gray-50 p-2 sm:p-6">
                <div className="bg-white shadow-xs rounded-xl border border-gray-200 overflow-hidden">
                    <div className="overflow-x-auto w-full">
                        <table className="w-full text-left border-collapse whitespace-nowrap min-w-max">
                            <thead>
                                <tr className="bg-gray-100 border-b-2 border-gray-300 text-gray-700 font-bold">
                                    <th className="sticky left-0 bg-gray-100 p-3 w-16 text-center border-r border-gray-300 z-10 shadow-[1px_0_0_rgba(0,0,0,0.1)]">SN</th>
                                    <th className="sticky left-16 bg-gray-100 p-3 w-48 border-r border-gray-300 z-10 shadow-[1px_0_0_rgba(0,0,0,0.1)]">Name</th>

                                    {safeDates.map((date) => {
                                        const [_year, month, day] = date.split('-');
                                        const isEditing = editingDate === date;
                                        return (
                                            <th
                                                key={date}
                                                className={`p-3 text-center border-r border-gray-200 min-w-[60px] text-sm cursor-pointer transition-colors ${isEditing ? "bg-indigo-100 text-indigo-800 ring-2 ring-indigo-400 ring-inset" : "hover:bg-blue-50"
                                                    }`}
                                                onClick={() => {
                                                    if (isEditing) {
                                                        cancelEditing();
                                                    } else {
                                                        startEditing(date);
                                                    }
                                                }}
                                                title={isEditing ? "Click to cancel editing" : `Click to edit attendance for ${month}/${day}`}
                                            >
                                                <div className="flex flex-col items-center gap-1">
                                                    <span className="text-xs font-normal text-gray-500">{month}/{day}</span>
                                                    {isEditing ? (
                                                        <Pencil size={12} className="text-indigo-600" />
                                                    ) : (
                                                        <span className="text-[10px] text-gray-400">✎</span>
                                                    )}
                                                </div>
                                            </th>
                                        );
                                    })}

                                    <th className="p-3 text-center bg-blue-50 border-l-2 border-gray-300 sticky right-0 z-10 shadow-[-1px_0_0_rgba(0,0,0,0.1)] text-blue-800">
                                        %
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {safeStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={safeDates.length + 3} className="p-8 text-center text-gray-500 italic">
                                            No students found for this subject.
                                        </td>
                                    </tr>
                                ) : (
                                    safeStudents.map((student, i) => (
                                        <tr key={student.id} className="border-b border-gray-100 hover:bg-blue-50/50 transition-colors group">
                                            <td className="sticky left-0 bg-white group-hover:bg-blue-50/50 p-3 text-center border-r border-gray-200 z-10 font-mono text-gray-500 shadow-[1px_0_0_rgba(0,0,0,0.05)]">
                                                {i + 1}
                                            </td>
                                            <td className="sticky left-16 bg-white group-hover:bg-blue-50/50 p-3 border-r border-gray-200 font-medium text-gray-800 z-10 shadow-[1px_0_0_rgba(0,0,0,0.05)]">
                                                {student.name}
                                                <div className="text-xs text-gray-400 font-normal">{student.roll_no}</div>
                                            </td>

                                            {safeDates.map((date) => {
                                                const isEditing = editingDate === date;
                                                const status = isEditing
                                                    ? (editRecords[student.id] || "none")
                                                    : (student.attendance?.[date] || "none");
                                                const { display, colorClass } = STATUS_STYLES[status] || STATUS_STYLES.none;

                                                return (
                                                    <td
                                                        key={date}
                                                        className={`p-3 text-center border-r border-gray-100 ${colorClass} ${isEditing ? "cursor-pointer hover:ring-2 hover:ring-indigo-300 hover:ring-inset transition-all" : ""
                                                            }`}
                                                        onClick={() => {
                                                            if (isEditing) toggleStatus(student.id);
                                                        }}
                                                        title={isEditing ? `Click to toggle (current: ${status})` : undefined}
                                                    >
                                                        {display}
                                                    </td>
                                                );
                                            })}

                                            <td className="p-3 text-center font-bold sticky right-0 z-10 bg-white group-hover:bg-blue-50/50 border-l-2 border-gray-200 shadow-[-1px_0_0_rgba(0,0,0,0.05)]">
                                                <span className={`px-2 py-1 rounded-full text-xs ${student.percentage >= 80 ? 'bg-green-100 text-green-800' :
                                                    student.percentage >= 70 ? 'bg-yellow-100 text-yellow-800' :
                                                        'bg-red-100 text-red-800'
                                                    }`}>
                                                    {student.percentage}%
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Sticky Bottom Action Bar (visible when editing) */}
            {editingDate && (
                <div className="sticky bottom-0 z-30 bg-white border-t-2 border-indigo-200 p-4 flex items-center justify-between shadow-lg">
                    <div className="flex items-center gap-4 text-sm">
                        <span className="font-semibold text-indigo-800">Editing: {editingDate}</span>
                        <span className="text-gray-500">Click cells to toggle status</span>
                        <div className="flex items-center gap-2 ml-4">
                            <span className="inline-block w-6 h-6 text-center leading-6 bg-green-50 text-green-600 font-bold rounded text-xs">P</span>
                            <span className="inline-block w-6 h-6 text-center leading-6 bg-red-50 text-red-600 font-bold rounded text-xs">A</span>
                            <span className="inline-block w-6 h-6 text-center leading-6 bg-blue-50 text-blue-600 font-bold rounded text-xs">E</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={cancelEditing}
                            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 hover:bg-gray-200 font-medium rounded-lg transition-colors"
                            disabled={saving}
                        >
                            <X size={16} />
                            Cancel
                        </button>
                        <button
                            onClick={saveAttendance}
                            disabled={saving}
                            className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white hover:bg-indigo-700 font-semibold rounded-lg transition-colors disabled:opacity-50 shadow-md"
                        >
                            {saving ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save size={16} />
                                    Save Attendance
                                </>
                            )}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
