// components/dashboard/AttendanceCard.tsx
"use client";
import React, { useState } from "react";
import ClientPieChart from "@/components/dashboard/ClientPieChart";
import { BookOpen, User, X, CheckCircle2, Clock, XCircle, Loader2 } from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";

export type SubjectAttendance = {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  teacher: string;
  totalClasses: number;
  present: number;
  delayedPresent: number;
  absent: number;
  weightedScore: number;
  maxPossibleScore: number;
  attendancePercentage: number;
  status: "good" | "warning" | "critical";
};

type AttendanceRecord = {
  date: string;
  status: string;
  scan_time?: string;
};

interface AttendanceCardProps {
  subject: SubjectAttendance;
}

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  present: { icon: <CheckCircle2 size={14} />, color: "text-green-700", bg: "bg-green-50" },
  late:    { icon: <Clock size={14} />,        color: "text-amber-700", bg: "bg-amber-50" },
  absent:  { icon: <XCircle size={14} />,      color: "text-red-700",   bg: "bg-red-50"   },
  excused: { icon: <CheckCircle2 size={14} />, color: "text-blue-700",  bg: "bg-blue-50"  },
};

const AttendanceCard: React.FC<AttendanceCardProps> = ({ subject }) => {
  const [showDetail, setShowDetail] = useState(false);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const chartData = [
    { name: "P",  value: subject.present,        color: "#10B981" },
    { name: "DP", value: subject.delayedPresent,  color: "#F59E0B" },
    { name: "A",  value: subject.absent,          color: "#EF4444" },
  ];

  const getStatusBadge = () => {
    switch (subject.status) {
      case "good":     return { bg: "bg-green-100",  text: "text-green-800",  border: "border-green-200",  icon: "✓" };
      case "warning":  return { bg: "bg-yellow-100", text: "text-yellow-800", border: "border-yellow-200", icon: "⚠" };
      default:         return { bg: "bg-red-100",    text: "text-red-800",    border: "border-red-200",    icon: "✗" };
    }
  };

  const statusBadge = getStatusBadge();

  const openDetail = async () => {
    setShowDetail(true);
    if (records.length > 0) return;
    setLoadingRecords(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/attendance/records?subject_id=${subject.subjectId}`,
        { headers: getAuthHeaders() }
      );
      if (res.ok) {
        const data = await res.json();
        setRecords(data.records || []);
      }
    } catch { /* leave empty */ }
    finally { setLoadingRecords(false); }
  };

  const formatDate = (d: string) => {
    if (!d) return "—";
    const date = new Date(d);
    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  };

  return (
    <>
      <div
        onClick={openDetail}
        className="bg-white rounded-xl shadow-md border border-gray-100 hover:shadow-lg hover:border-blue-200 transition-all duration-300 h-full cursor-pointer"
      >
        <div className="p-4 h-full flex flex-col">
          <div className="flex items-start justify-between mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <BookOpen size={16} className="text-blue-600 shrink-0" />
                <h3 className="font-bold text-gray-800 truncate">{subject.subjectCode}</h3>
              </div>
              <p className="text-sm text-gray-600 truncate mb-1">{subject.subjectName}</p>
              <div className="flex items-center gap-1 text-xs text-gray-500">
                <User size={12} className="shrink-0" />
                <span className="truncate">{subject.teacher}</span>
              </div>
            </div>
            <div className={`${statusBadge.bg} ${statusBadge.text} ${statusBadge.border} px-2 py-1 rounded-full text-xs font-medium border shrink-0 ml-2`}>
              {statusBadge.icon} {subject.status.toUpperCase()}
            </div>
          </div>

          <div className="flex-1 grid grid-cols-2 gap-3 mb-3">
            <div className="h-28 w-full flex items-center justify-center">
              <ClientPieChart data={chartData} />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs text-gray-600">Classes:</span>
                <span className="font-bold text-gray-800">{subject.totalClasses}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-green-600">Score:</span>
                <span className="font-bold text-green-700">
                  {subject.weightedScore}/{subject.maxPossibleScore}
                </span>
              </div>
              <div className="bg-gray-50 p-2 rounded-lg">
                <div className="text-xs font-medium text-gray-700 mb-1">Attendance Count</div>
                <div className="grid grid-cols-3 gap-1 text-xs text-gray-600">
                  <div>P: {subject.present}</div>
                  <div>DP: {subject.delayedPresent}</div>
                  <div>A: {subject.absent}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-gray-600">Attendance:</span>
              <span className={`font-bold text-lg ${subject.attendancePercentage >= 80 ? "text-green-600" : subject.attendancePercentage >= 70 ? "text-yellow-600" : "text-red-600"}`}>
                {subject.attendancePercentage.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${subject.attendancePercentage >= 80 ? "bg-green-500" : subject.attendancePercentage >= 70 ? "bg-yellow-500" : "bg-red-500"}`}
                style={{ width: `${Math.min(subject.attendancePercentage, 100)}%` }}
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-1.5 text-center">Tap to see class-by-class details</p>
          </div>
        </div>
      </div>

      {/* Detail Modal */}
      {showDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={() => setShowDetail(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-blue-600 uppercase tracking-wide">{subject.subjectCode}</p>
                <h3 className="font-bold text-gray-900 text-lg">{subject.subjectName}</h3>
              </div>
              <button onClick={() => setShowDetail(false)} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors">
                <X size={16} className="text-gray-600" />
              </button>
            </div>

            {/* Summary row */}
            <div className="grid grid-cols-3 divide-x divide-gray-100 border-b border-gray-100">
              {[
                { label: "Present", value: subject.present, color: "text-green-600" },
                { label: "Late",    value: subject.delayedPresent, color: "text-amber-600" },
                { label: "Absent",  value: subject.absent,  color: "text-red-600" },
              ].map(({ label, value, color }) => (
                <div key={label} className="py-3 flex flex-col items-center">
                  <span className={`text-2xl font-bold ${color}`}>{value}</span>
                  <span className="text-xs text-gray-500 mt-0.5">{label}</span>
                </div>
              ))}
            </div>

            {/* Records list */}
            <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
              {loadingRecords ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 size={28} className="text-blue-500 animate-spin" />
                  <p className="text-sm text-gray-500">Loading records…</p>
                </div>
              ) : records.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2">
                  <p className="text-gray-500 font-medium">No classes recorded yet</p>
                  <p className="text-xs text-gray-400">Records appear once attendance is marked</p>
                </div>
              ) : (
                records.map((rec, i) => {
                  const cfg = STATUS_CONFIG[rec.status] ?? STATUS_CONFIG.absent;
                  return (
                    <div key={i} className="flex items-center justify-between px-5 py-3 hover:bg-gray-50">
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center ${cfg.bg} ${cfg.color}`}>
                          {cfg.icon}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-800">{formatDate(rec.date)}</p>
                          {rec.scan_time && (
                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <Clock size={10} /> Scanned at {rec.scan_time}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className={`text-xs font-bold capitalize px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.color}`}>
                        {rec.status}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AttendanceCard;
