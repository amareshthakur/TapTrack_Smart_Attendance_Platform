"use client";

import React, { useEffect, useState, useCallback } from "react";
import { getAuthHeaders } from "@/lib/auth";
import {
    ShieldCheck,
    CalendarClock,
    CheckCircle2,
    XCircle,
    Clock,
    MapPin,
    Loader2,
    Calendar as CalendarIcon,
    AlertCircle
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { getInitials } from "@/lib/utils/nameFormatter";

export default function CRApprovalDashboard() {
    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/routine-requests`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                const data = await res.json();
                setRequests(data || []);
            } else {
                setError("Failed to fetch routine requests.");
            }
        } catch (err) {
            setError("Network error fetching requests.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const handleAction = async (slotId: string, status: "APPROVED" | "REJECTED") => {
        setActionLoading(slotId);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/routine-requests/${slotId}/approve`, {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify({ status })
            });

            if (res.ok) {
                // Refresh list
                await fetchRequests();
            } else {
                console.error("Failed to approve/reject slot");
                alert("Failed to process request. Please try again.");
            }
        } catch (err) {
            console.error(err);
        } finally {
            setActionLoading(null);
        }
    };

    function normalizeTimeToHHMMSS(t: any): string {
        if (t == null) return "";
        if (typeof t === "string") {
            const parts = t.trim().split(":");
            if (parts.length >= 2) {
                const h = parseInt(parts[0], 10) || 0;
                const m = parseInt(parts[1], 10) || 0;
                return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
            }
            return "";
        }
        if (typeof t === "object" && typeof t.microseconds === "number") {
            const totalSeconds = Math.floor(t.microseconds / 1_000_000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
        }
        if (typeof t === "object" && "Microseconds" in t) {
            const totalSeconds = Math.floor((t as any).Microseconds / 1_000_000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
        }
        return "";
    }

    function to12Hour(time24: string) {
        if (!time24) return "";
        const [h, m] = time24.split(":");
        let hours = parseInt(h, 10);
        const ampm = hours >= 12 ? "PM" : "AM";
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${hours}:${m} ${ampm}`;
    }

    const formatTeacherName = (req: any) => {
        const parts = [
            req.teacher_first_name,
            typeof req.teacher_middle_name === 'object' ? req.teacher_middle_name?.String : req.teacher_middle_name,
            req.teacher_last_name
        ];
        return parts.filter(Boolean).join(" ");
    };

    return (
        <div className="px-4 py-8 sm:px-6 lg:px-8 max-w-7xl mx-auto min-h-screen">
            {/* Header Area */}
            <div className="mb-8 p-8 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-2xl shadow-lg relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white shadow-sm ring-1 ring-white/20">
                            <ShieldCheck size={28} />
                        </div>
                        <div>
                            <h1 className="text-3xl font-extrabold text-white tracking-tight">CR Approvals</h1>
                            <p className="text-emerald-50 mt-1 font-medium flex items-center gap-2">
                                Review and approve class rescheduling requests
                            </p>
                        </div>
                    </div>
                    {requests.length > 0 && !loading && (
                        <div className="flex items-center gap-2 bg-white/20 backdrop-blur-md px-4 py-2 rounded-xl text-white font-bold tracking-wide border border-white/20 shadow-sm">
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-pulse" />
                            {requests.length} Pending
                        </div>
                    )}
                </div>
            </div>

            {/* Content Area */}
            {loading ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <Loader2 size={40} className="text-emerald-500 animate-spin" />
                    <p className="text-gray-500 font-medium tracking-wide">Fetching requests...</p>
                </div>
            ) : error ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-2 shadow-inner">
                        <AlertCircle size={32} />
                    </div>
                    <p className="text-gray-800 font-bold text-lg">{error}</p>
                    <button
                        onClick={fetchRequests}
                        className="px-6 py-2.5 bg-gray-900 text-white rounded-xl hover:bg-gray-800 transition-colors shadow-sm font-semibold"
                    >
                        Try Again
                    </button>
                </div>
            ) : requests.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 gap-5 bg-white rounded-2xl border border-gray-100 shadow-sm">
                    <div className="w-24 h-24 bg-gradient-to-br from-gray-50 to-gray-100 rounded-full flex items-center justify-center border border-gray-200 shadow-inner">
                        <CheckCircle2 size={48} className="text-emerald-400" />
                    </div>
                    <div className="text-center">
                        <h3 className="text-2xl font-bold text-gray-800 mb-2">All Caught Up!</h3>
                        <p className="text-gray-500 max-w-sm mx-auto">
                            There are no pending class schedule requests from teachers at this time.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {requests.map((req) => {
                        const isPermanent = req.is_permanent;
                        const sTime = to12Hour(normalizeTimeToHHMMSS(req.start_time));
                        const eTime = to12Hour(normalizeTimeToHHMMSS(req.end_time));
                        const teacherName = formatTeacherName(req);

                        let dateStr = "Routine Pattern";
                        if (!isPermanent && req.specific_date) {
                            try {
                                dateStr = format(parseISO(req.specific_date), "MMM d, yyyy");
                            } catch (e) { }
                        }

                        return (
                            <div
                                key={req.id}
                                className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300 overflow-hidden flex flex-col group"
                            >
                                <div className="px-6 py-4 flex items-center justify-between border-b border-gray-50 bg-gray-50/50">
                                    <div className="flex items-center gap-2.5">
                                        <div className={`px-3 py-1 text-xs font-bold rounded-full border ${isPermanent ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-blue-50 text-blue-700 border-blue-200"}`}>
                                            {isPermanent ? "PERMANENT CHANGE" : "TEMPORARY CHANGE"}
                                        </div>
                                    </div>
                                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
                                        Pending
                                    </p>
                                </div>

                                <div className="p-6 flex-1">
                                    <div className="flex gap-4">
                                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-100 to-purple-100 text-indigo-700 flex items-center justify-center font-bold text-sm shrink-0 shadow-inner border border-white">
                                            {getInitials(teacherName)}
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-gray-900 group-hover:text-emerald-600 transition-colors">
                                                {req.subject_name}
                                            </h3>
                                            <p className="text-sm font-medium text-gray-500 mb-4">
                                                {teacherName}
                                            </p>

                                            <div className="space-y-3">
                                                <div className="flex items-center gap-3 text-sm text-gray-700">
                                                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center border border-gray-100 shrink-0">
                                                        <CalendarIcon size={16} className="text-gray-400" />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold">{isPermanent ? "Weekly on " + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][req.day_of_week] : dateStr}</p>
                                                        <p className="text-xs text-gray-500">{isPermanent ? "Affects the master routine" : "One-time reschedule"}</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-3 text-sm text-gray-700">
                                                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center border border-gray-100 shrink-0">
                                                        <Clock size={16} className="text-gray-400" />
                                                    </div>
                                                    <p className="font-semibold">{sTime} - {eTime}</p>
                                                </div>

                                                {req.room_number && (
                                                    <div className="flex items-center gap-3 text-sm text-gray-700">
                                                        <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center border border-gray-100 shrink-0">
                                                            <MapPin size={16} className="text-gray-400" />
                                                        </div>
                                                        <p className="font-semibold">Block {req.block} • Room {req.room_number}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-end gap-3 mt-auto">
                                    <button
                                        onClick={() => handleAction(req.id, "REJECTED")}
                                        disabled={actionLoading === req.id}
                                        className="px-5 py-2.5 rounded-xl font-bold text-sm bg-white border border-gray-200 text-gray-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-all flex items-center gap-2 disabled:opacity-50"
                                    >
                                        <XCircle size={18} />
                                        Reject
                                    </button>
                                    <button
                                        onClick={() => handleAction(req.id, "APPROVED")}
                                        disabled={actionLoading === req.id}
                                        className="px-5 py-2.5 rounded-xl font-bold text-sm bg-gray-900 border border-transparent text-white hover:bg-emerald-600 transition-all flex items-center gap-2 disabled:opacity-50 shadow-sm hover:shadow-md"
                                    >
                                        {actionLoading === req.id ? (
                                            <Loader2 size={18} className="animate-spin" />
                                        ) : (
                                            <CheckCircle2 size={18} />
                                        )}
                                        Approve
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
