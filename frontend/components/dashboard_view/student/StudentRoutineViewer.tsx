"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { getInitials } from "@/lib/utils/nameFormatter";
import {
    Calendar,
    Clock,
    MapPin,
    Building2,
    Sun,
    X,
    Loader2,
} from "lucide-react";

/* ─── Period Definitions ─── */
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MORNING_PERIODS = [
    { p: 1, start: "06:05:00", end: "06:50:00" },
    { p: 2, start: "06:50:00", end: "07:35:00" },
    { p: 0, start: "07:35:00", end: "07:50:00", isBreak: true },
    { p: 3, start: "07:50:00", end: "08:35:00" },
    { p: 4, start: "08:35:00", end: "09:20:00" },
    { p: 5, start: "09:20:00", end: "10:05:00" },
    { p: 6, start: "10:05:00", end: "10:50:00" },
    { p: 7, start: "10:50:00", end: "11:35:00" },
];

const DAY_PERIODS = [
    { p: 1, start: "10:05:00", end: "10:50:00" },
    { p: 2, start: "10:50:00", end: "11:35:00" },
    { p: 3, start: "11:35:00", end: "12:20:00" },
    { p: 4, start: "12:20:00", end: "13:05:00" },
    { p: 0, start: "13:05:00", end: "13:50:00", isBreak: true },
    { p: 5, start: "13:50:00", end: "14:35:00" },
    { p: 6, start: "14:35:00", end: "15:20:00" },
    { p: 7, start: "15:20:00", end: "16:05:00" },
    { p: 8, start: "16:05:00", end: "16:50:00" },
    { p: 9, start: "16:50:00", end: "17:35:00" },
];

const SLOT_PALETTE = [
    { from: "#e0f2fe", to: "rgba(255,255,255,0.7)", border: "#7dd3fc", text: "#0c4a6e" },
    { from: "#ede9fe", to: "rgba(255,255,255,0.65)", border: "#a78bfa", text: "#4c1d95" },
    { from: "#ffedd5", to: "rgba(255,255,255,0.7)", border: "#fdba74", text: "#7c2d12" },
    { from: "#fee2e2", to: "rgba(255,255,255,0.7)", border: "#fca5a5", text: "#7f1d1d" },
    { from: "#f1f5f9", to: "rgba(255,255,255,0.8)", border: "#94a3b8", text: "#334155" },
    { from: "#dcfce7", to: "rgba(255,255,255,0.7)", border: "#86efac", text: "#14532d" },
    { from: "#dbeafe", to: "rgba(255,255,255,0.7)", border: "#93c5fd", text: "#1e3a5f" },
    { from: "#e9d5ff", to: "rgba(255,255,255,0.65)", border: "#c084fc", text: "#581c87" },
    { from: "#cffafe", to: "rgba(255,255,255,0.7)", border: "#67e8f9", text: "#164e63" },
    { from: "#d1fae5", to: "rgba(255,255,255,0.7)", border: "#6ee7b7", text: "#064e3b" },
    { from: "#fef3c7", to: "rgba(255,255,255,0.7)", border: "#fcd34d", text: "#78350f" },
    { from: "#e2e8f0", to: "rgba(255,255,255,0.75)", border: "#cbd5e1", text: "#475569" },
];

function hashToIndex(str: string): number {
    if (!str) return 0;
    let h = 0;
    for (let i = 0; i < str.length; i++) {
        h = (h << 5) - h + str.charCodeAt(i);
        h |= 0;
    }
    return Math.abs(h);
}

/* ─── Helpers ─── */
function normalizeTimeToHHMMSS(t: any): string {
    if (t == null) return "";
    if (typeof t === "string") {
        const parts = t.trim().split(":");
        if (parts.length >= 2) {
            const h = parseInt(parts[0], 10) || 0;
            const m = parseInt(parts[1], 10) || 0;
            const s = parts.length >= 3 ? parseInt(parts[2], 10) || 0 : 0;
            return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
        }
        return "";
    }
    if (typeof t === "object" && typeof t.microseconds === "number") {
        const totalSeconds = Math.floor(t.microseconds / 1_000_000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
    if (typeof t === "object" && "Microseconds" in t && typeof (t as { Microseconds: number }).Microseconds === "number") {
        const totalSeconds = Math.floor((t as { Microseconds: number }).Microseconds / 1_000_000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
    return "";
}

function to12Hour(time24: string) {
    const [h, m] = time24.split(":");
    let hours = parseInt(h, 10);
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    return `${hours}:${m} ${ampm}`;
}

function getSlotColor(slot: any) {
    return SLOT_PALETTE[hashToIndex(String(slot?.teacher_subject_id ?? "")) % SLOT_PALETTE.length];
}

/* ─── Types ─── */
type ViewMode = "week" | "today";

interface StudentRoutineViewerProps {
    semesterId: string;
    onClose: () => void;
    initialMode?: ViewMode;
}

export default function StudentRoutineViewer({
    semesterId,
    onClose,
    initialMode = "week",
}: StudentRoutineViewerProps) {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [routine, setRoutine] = useState<any>(null);
    const [slots, setSlots] = useState<any[]>([]);
    const [viewMode, setViewMode] = useState<ViewMode>(() => {
        // Default to Today on small screens — week grid is hard to use on mobile
        if (typeof window !== "undefined" && window.innerWidth < 640) return "today";
        return initialMode;
    });

    /* Fetch routines for both shifts, pick whichever exists */
    const fetchRoutine = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            // Try MORNING first, then DAY
            for (const shift of ["MORNING", "DAY"]) {
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${semesterId}&shift=${shift}`,
                    { headers: getAuthHeaders() }
                );
                if (res.ok) {
                    const data = await res.json();
                    if (data.routine) {
                        setRoutine(data.routine);
                        setSlots(data.slots || []);
                        setLoading(false);
                        return;
                    }
                }
            }
            setRoutine(null);
            setSlots([]);
        } catch (err: any) {
            setError("Failed to load routine");
        } finally {
            setLoading(false);
        }
    }, [semesterId]);



    useEffect(() => {
        fetchRoutine();
        const onVisible = () => { if (document.visibilityState === "visible") fetchRoutine(); };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [fetchRoutine]);

    /* Determine today's day index (0=Sunday,...6=Saturday) */
    const todayDayIndex = useMemo(() => {
        const d = new Date().getDay(); // 0=Sunday
        return d;
    }, []);

    const todayName = useMemo(() => {
        return DAYS[todayDayIndex] || "Saturday";
    }, [todayDayIndex]);

    const isMorning = routine?.shift === "MORNING";
    const periods = isMorning ? MORNING_PERIODS : DAY_PERIODS;

    /* Slot processing (reused from TimetableGrid logic) */
    const processSlotsForDay = (dayIndex: number) => {
        const daySlots = slots
            .filter((s: any) => s.day_of_week === dayIndex)
            .sort((a: any, b: any) => {
                const aTime = normalizeTimeToHHMMSS(a.start_time);
                const bTime = normalizeTimeToHHMMSS(b.start_time);
                return aTime.localeCompare(bTime);
            });

        const segments: { start: string; end: string; slot: any }[] = [];
        for (const s of daySlots) {
            const sStart = normalizeTimeToHHMMSS(s.start_time);
            const sEnd = normalizeTimeToHHMMSS(s.end_time);
            const last = segments[segments.length - 1];
            if (last && last.slot.teacher_subject_id === s.teacher_subject_id && last.end >= sStart) {
                last.end = sEnd > last.end ? sEnd : last.end;
            } else {
                segments.push({ start: sStart, end: sEnd, slot: s });
            }
        }
        return { segments };
    };

    const getPeriodSlotInfo = (dayIndex: number, periodIndex: number) => {
        const p = periods[periodIndex];
        if (!p) return null;
        const { segments } = processSlotsForDay(dayIndex);
        const pStart = normalizeTimeToHHMMSS(p.start);
        const pEnd = normalizeTimeToHHMMSS(p.end);
        for (const seg of segments) {
            if (seg.start < pEnd && seg.end > pStart) {
                const periodIndices = periods
                    .map((_, i) => i)
                    .filter((i) => seg.start < normalizeTimeToHHMMSS(periods[i].end) && seg.end > normalizeTimeToHHMMSS(periods[i].start));
                const firstPeriodIndex = periodIndices[0] ?? -1;
                const span = periodIndices.length;
                if (periodIndex === firstPeriodIndex) return { slot: seg.slot, span };
                return { continuation: true as const };
            }
        }
        if ((p as any).isBreak) return "break" as const;
        return null;
    };

    /* Shift info from slots */
    const shiftLabel = routine?.shift === "MORNING" ? "Morning Shift" : "Day Shift";
    const blockName = slots.length > 0 ? slots[0]?.block : null;
    const roomNumber = slots.length > 0 ? slots[0]?.room_number : null;

    /* Days to show based on view mode */
    const visibleDays = viewMode === "today"
        ? (todayDayIndex < DAYS.length ? [todayDayIndex] : [])
        : DAYS.map((_, i) => i);

    /* ─── Today card view (beautiful card layout) ─── */
    const renderTodayCards = () => {
        if (todayDayIndex >= DAYS.length) {
            return (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                    <div className="w-20 h-20 bg-gradient-to-br from-emerald-100 to-teal-100 rounded-full flex items-center justify-center">
                        <Sun size={40} className="text-emerald-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">It&apos;s Saturday!</h3>
                    <p className="text-gray-500">No classes today. Enjoy your weekend! 🎉</p>
                </div>
            );
        }

        const { segments } = processSlotsForDay(todayDayIndex);
        if (segments.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-full flex items-center justify-center">
                        <Calendar size={40} className="text-blue-500" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">No Classes Today</h3>
                    <p className="text-gray-500">You don&apos;t have any scheduled classes for {todayName}.</p>
                </div>
            );
        }

        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {segments.map((seg, idx) => {
                    const color = getSlotColor(seg.slot);
                    const teacherName = [
                        seg.slot.teacher_first_name,
                        typeof seg.slot.teacher_middle_name === "object"
                            ? seg.slot.teacher_middle_name?.String
                            : seg.slot.teacher_middle_name,
                        seg.slot.teacher_last_name,
                    ].filter(Boolean).join(" ");

                    return (
                        <div
                            key={idx}
                            className="rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1"
                            style={{
                                background: `linear-gradient(135deg, ${color.from}, ${color.to})`,
                                borderColor: color.border,
                            }}
                        >
                            {/* Color bar */}
                            <div className="h-1.5" style={{ backgroundColor: color.border }} />
                            <div className="p-5">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <p className="text-xs font-bold tracking-wider uppercase opacity-70" style={{ color: color.text }}>
                                            {seg.slot.subject_code}
                                        </p>
                                        <h4 className="text-lg font-bold mt-0.5" style={{ color: color.text }}>
                                            {seg.slot.subject_name}
                                        </h4>
                                    </div>
                                    <div className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/60 backdrop-blur-sm" style={{ color: color.text }}>
                                        {getInitials(teacherName)}
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-3 mt-4">
                                    <div className="flex items-center gap-1.5 text-sm" style={{ color: color.text }}>
                                        <Clock size={14} className="opacity-70" />
                                        <span className="font-medium">{to12Hour(seg.start)} – {to12Hour(seg.end)}</span>
                                    </div>
                                    {seg.slot.room_number && (
                                        <div className="flex items-center gap-1.5 text-sm" style={{ color: color.text }}>
                                            <MapPin size={14} className="opacity-70" />
                                            <span className="font-medium">Room {seg.slot.room_number}</span>
                                        </div>
                                    )}
                                    {seg.slot.block && (
                                        <div className="flex items-center gap-1.5 text-sm" style={{ color: color.text }}>
                                            <Building2 size={14} className="opacity-70" />
                                            <span className="font-medium">Block {seg.slot.block}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    /* ─── Full week timetable grid ─── */
    const renderWeekGrid = () => {
        if (!routine) return null;
        return (
            <div className="w-full overflow-x-auto text-sm rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="min-w-[800px]">
                    {/* Header */}
                    <div className="flex bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
                        <div className="w-24 py-3 px-3 font-bold text-gray-700 border-r border-gray-200 shrink-0 text-xs">
                            Day / Time
                        </div>
                        {periods.map((p: any, i: number) => (
                            <div key={i} className="flex-1 py-2 px-1.5 border-r border-gray-200 text-center min-w-[100px]">
                                {p.isBreak ? (
                                    <div className="font-semibold text-gray-500 uppercase text-[10px]">Break</div>
                                ) : (
                                    <div className="font-semibold text-gray-700 text-xs">Period {p.p}</div>
                                )}
                                <div className="text-[10px] text-gray-500 flex items-center justify-center gap-0.5 mt-0.5">
                                    <Clock size={10} />
                                    {to12Hour(p.start)}–{to12Hour(p.end)}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Rows */}
                    {visibleDays.map((dayIndex) => {
                        const isToday = dayIndex === todayDayIndex;
                        return (
                            <div
                                key={dayIndex}
                                className={`flex border-b border-gray-100 group last:border-b-0 ${isToday ? "bg-blue-50/30" : ""}`}
                            >
                                <div className={`w-24 py-2.5 px-3 font-semibold border-r border-gray-200 flex items-center shrink-0 text-xs ${isToday ? "text-blue-700 bg-blue-50" : "text-gray-700 bg-gray-50/50"}`}>
                                    {DAYS[dayIndex]}
                                    {isToday && <span className="ml-1 w-1.5 h-1.5 bg-blue-500 rounded-full inline-block" />}
                                </div>

                                {periods.map((_p: any, i: number) => {
                                    const info = getPeriodSlotInfo(dayIndex, i);

                                    if (info === "break") {
                                        return (
                                            <div key={i} className="flex-1 border-r border-gray-100 min-w-[100px] min-h-[3rem] bg-[repeating-linear-gradient(45deg,#f8fafc,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)]" />
                                        );
                                    }

                                    if (typeof info === "object" && info !== null && "continuation" in info) {
                                        return <div key={i} className="flex-[0_0_0] min-w-0 overflow-hidden border-r border-gray-100" aria-hidden />;
                                    }

                                    if (typeof info === "object" && info !== null && "slot" in info) {
                                        const { slot, span } = info;
                                        const flexSpan = span || 1;
                                        const color = getSlotColor(slot);
                                        return (
                                            <div key={i} style={{ flex: `${flexSpan} 1 0%` }} className="min-w-0 p-1.5 border-r border-gray-100">
                                                <div
                                                    className="h-full min-h-[3rem] w-full rounded-lg border border-gray-200/60 flex flex-col justify-center relative overflow-hidden transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                                                    style={{
                                                        background: `linear-gradient(to bottom right, ${color.from}, ${color.to})`,
                                                        borderLeftColor: color.border,
                                                        borderLeftWidth: "4px",
                                                        boxShadow: `0 1px 3px rgba(0,0,0,0.08)`,
                                                    }}
                                                >
                                                    <div className="absolute top-0 right-0 w-8 h-8 rounded-bl-full opacity-30" style={{ backgroundColor: color.border }} aria-hidden />
                                                    <div className="relative z-10 px-2 py-1">
                                                        <p className="font-semibold text-gray-900 text-[11px] truncate leading-tight" title={slot.subject_name}>
                                                            {slot.subject_name}
                                                        </p>
                                                        <p className="text-[10px] text-gray-600 mt-0.5">
                                                            {getInitials(
                                                                [
                                                                    slot.teacher_first_name,
                                                                    typeof slot.teacher_middle_name === "object"
                                                                        ? slot.teacher_middle_name?.String
                                                                        : slot.teacher_middle_name,
                                                                    slot.teacher_last_name,
                                                                ]
                                                                    .filter(Boolean)
                                                                    .join(" ")
                                                            )}
                                                        </p>
                                                        {slot.room_number && (
                                                            <p className="text-[9px] text-gray-500 mt-0.5 flex items-center gap-0.5">
                                                                <MapPin size={8} /> {slot.room_number}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div key={i} className="flex-1 p-1.5 border-r border-gray-100 min-w-[100px] min-h-[3rem] group-hover:bg-gray-50/80 transition-colors relative rounded-sm" />
                                    );
                                })}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div
                className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-6xl max-h-[95vh] sm:max-h-[90vh] overflow-hidden flex flex-col"
                style={{ animation: "fadeInUp 0.3s ease-out forwards" }}
            >
                {/* Header — two rows on mobile, single row on sm+ */}
                <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 px-4 sm:px-6 py-4">
                    {/* Row 1: icon + title + close */}
                    <div className="flex items-center justify-between mb-2 sm:mb-0">
                        <div className="flex items-center gap-2 sm:gap-3">
                            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center shrink-0">
                                <Calendar size={18} className="text-white sm:hidden" />
                                <Calendar size={22} className="text-white hidden sm:block" />
                            </div>
                            <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">Class Routine</h2>
                        </div>
                        {/* Close button always in row 1 */}
                        <button
                            onClick={onClose}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white hover:bg-white/30 transition-colors shrink-0"
                        >
                            <X size={16} />
                        </button>
                    </div>

                    {/* Row 2: info badges + mode toggle */}
                    <div className="flex items-center justify-between gap-2 flex-wrap mt-2">
                        <div className="flex items-center gap-2 sm:gap-3 text-white/80 text-xs sm:text-sm flex-wrap">
                            {shiftLabel && (
                                <span className="flex items-center gap-1">
                                    <Sun size={11} />
                                    {shiftLabel}
                                </span>
                            )}
                            {blockName && (
                                <span className="flex items-center gap-1">
                                    <Building2 size={11} />
                                    Block {blockName}
                                </span>
                            )}
                            {roomNumber && (
                                <span className="flex items-center gap-1">
                                    <MapPin size={11} />
                                    Room {roomNumber}
                                </span>
                            )}
                        </div>
                        {/* Mode toggle */}
                        <div className="flex bg-white/20 backdrop-blur-sm rounded-xl p-0.5 shrink-0">
                            <button
                                onClick={() => setViewMode("week")}
                                className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                                    viewMode === "week" ? "bg-white text-indigo-700 shadow-sm" : "text-white/90 hover:bg-white/10"
                                }`}
                            >
                                Full Week
                            </button>
                            <button
                                onClick={() => setViewMode("today")}
                                className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                                    viewMode === "today" ? "bg-white text-indigo-700 shadow-sm" : "text-white/90 hover:bg-white/10"
                                }`}
                            >
                                Today
                            </button>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <Loader2 size={40} className="text-indigo-500 animate-spin" />
                            <p className="text-gray-500 font-medium">Loading your routine...</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
                                <X size={40} className="text-red-400" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-800">Failed to Load</h3>
                            <p className="text-gray-500">{error}</p>
                            <button
                                onClick={fetchRoutine}
                                className="px-5 py-2 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 transition-colors"
                            >
                                Retry
                            </button>
                        </div>
                    ) : !routine || slots.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center">
                                <Calendar size={40} className="text-gray-300" />
                            </div>
                            <h3 className="text-xl font-bold text-gray-800">No Routine Available</h3>
                            <p className="text-gray-500">No class routine has been configured for your current semester yet.</p>
                        </div>
                    ) : viewMode === "today" ? (
                        <div>
                            <div className="mb-5">
                                <h3 className="text-lg font-bold text-gray-800">
                                    {todayName}&apos;s Schedule
                                </h3>
                                <p className="text-sm text-gray-500 mt-0.5">
                                    {new Date().toLocaleDateString("en-US", {
                                        weekday: "long",
                                        year: "numeric",
                                        month: "long",
                                        day: "numeric",
                                    })}
                                </p>
                            </div>
                            {renderTodayCards()}
                        </div>
                    ) : (
                        renderWeekGrid()
                    )}
                </div>
            </div>

            {/* Animation keyframes */}
            <style jsx>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
        </div>
    );
}
