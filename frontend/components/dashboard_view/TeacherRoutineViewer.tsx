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
    BookOpen,
    Users,
    GraduationCap,
    Grid,
    Settings2
} from "lucide-react";
import TimetableGrid from "../routine/TimetableGrid";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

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
    if (typeof t === "object" && "Microseconds" in t) {
        const totalSeconds = Math.floor((t as any).Microseconds / 1_000_000);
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

type TabType = "MINE" | "ALL";
type ViewMode = "WEEK" | "TODAY";

export default function TeacherRoutineViewer() {
    const [activeTab, setActiveTab] = useState<TabType>("MINE");
    const [viewMode, setViewMode] = useState<ViewMode>("WEEK");

    // "Mine" state
    const [mySlots, setMySlots] = useState<any[]>([]);
    const [myFilterShift, setMyFilterShift] = useState<string>("ALL");
    const [loadingMine, setLoadingMine] = useState(true);

    // "All" state
    const [allRoutines, setAllRoutines] = useState<any[]>([]);
    const [selectedRoutineForView, setSelectedRoutineForView] = useState<any | null>(null);
    const [classSlots, setClassSlots] = useState<any[]>([]);
    const [loadingAll, setLoadingAll] = useState(true);

    const [error, setError] = useState<string | null>(null);

    const [changeModalOpen, setChangeModalOpen] = useState(false);
    const [selectedSlotForChange, setSelectedSlotForChange] = useState<any>(null);
    const [changeForm, setChangeForm] = useState({
        type: "CANCEL", // "CANCEL" | "RESCHEDULE"
        isPermanent: false,
        specificDate: "",
        dayOfWeek: 0,
        startTime: "",
        endTime: ""
    });
    const [submittingChange, setSubmittingChange] = useState(false);

    const openChangeModal = (slot: any) => {
        setSelectedSlotForChange(slot);
        setChangeForm({
            type: "CANCEL",
            isPermanent: false,
            specificDate: "",
            dayOfWeek: slot.day_of_week ?? 0,
            startTime: normalizeTimeToHHMMSS(slot.start_time),
            endTime: normalizeTimeToHHMMSS(slot.end_time)
        });
        setChangeModalOpen(true);
    };

    const submitRoutineChange = async () => {
        if (!selectedSlotForChange) return;
        setSubmittingChange(true);
        setError(null);

        try {
            const payload = {
                routine_id: selectedSlotForChange.routine_id,
                teacher_subject_id: selectedSlotForChange.teacher_subject_id,
                classroom_id: selectedSlotForChange.classroom_id,
                day_of_week: Number(changeForm.dayOfWeek),
                start_time: changeForm.startTime,
                end_time: changeForm.endTime,
                is_permanent: changeForm.isPermanent,
                specific_date: changeForm.isPermanent ? null : changeForm.specificDate,
                is_cancellation: changeForm.type === "CANCEL"
            };

            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/teacher/request-change`, {
                method: "POST",
                headers: getAuthHeaders(),
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert("Request submitted successfully. It is now pending CR approval.");
                setChangeModalOpen(false);
                fetchMyRoutine();
            } else {
                const data = await res.json();
                alert(`Error: ${data.error || "Failed to submit request"}`);
            }
        } catch (err) {
            console.error("Error submitting routine change", err);
            alert("Network error. Please try again.");
        } finally {
            setSubmittingChange(false);
        }
    };

    const fetchMyRoutine = useCallback(async () => {
        setLoadingMine(true);
        setError(null);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/teacher/mine`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                const data = await res.json();
                setMySlots(data || []);
            } else {
                setError("Failed to fetch your routine.");
            }
        } catch (err) {
            setError("Network error fetching routine.");
        } finally {
            setLoadingMine(false);
        }
    }, []);

    const fetchAllRoutines = useCallback(async () => {
        setLoadingAll(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/teacher/all`, {
                headers: getAuthHeaders(),
            });
            if (res.ok) {
                const data = await res.json();
                setAllRoutines(data || []);
            }
        } catch (err) {
            console.error("Failed to fetch involved routines", err);
        } finally {
            setLoadingAll(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === "MINE") {
            fetchMyRoutine();
        } else if (activeTab === "ALL" && allRoutines.length === 0) {
            fetchAllRoutines();
        }
    }, [activeTab, fetchMyRoutine, fetchAllRoutines, allRoutines.length]);

    const fetchClassRoutine = async (routine: any) => {
        setLoadingAll(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines?semester_id=${routine.semester_id}&shift=${routine.shift || "MORNING"}`, {
                headers: getAuthHeaders()
            });
            if (res.ok) {
                const data = await res.json();
                setClassSlots(data.slots || []);
                setSelectedRoutineForView(routine);
            }
        } catch (err) {
            console.error("Failed to fetch class routine slots", err);
        } finally {
            setLoadingAll(false);
        }
    };

    /* Common Time Grid processing for 'My Routine' */
    const processMySlotsForDay = (dayIndex: number, shift: string) => {
        const daySlots = mySlots
            .filter((s: any) => {
                if (s.day_of_week !== dayIndex) return false;
                if (shift !== "ALL" && s.shift !== shift) return false;
                return true;
            })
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

    const todayDayIndex = useMemo(() => new Date().getDay(), []);
    const todayName = useMemo(() => DAYS[todayDayIndex] || "Saturday", [todayDayIndex]);
    const visibleDays = viewMode === "TODAY" ? (todayDayIndex < DAYS.length ? [todayDayIndex] : []) : DAYS.map((_, i) => i);

    // Dynamic periods for My Routine: combine Morning and Day if shift==="ALL"
    // To keep the grid simple, if shift==="ALL" and mode==="WEEK", we might have a massive grid.
    // Let's standardise the week grid based on standard hours, or just stack them in cards.
    // A Card-based daily feed is often better for a Teacher's consolidated view.

    const renderMyRoutineCards = (dayIndex: number, dayName: string) => {
        const { segments } = processMySlotsForDay(dayIndex, myFilterShift);
        if (segments.length === 0) return null;

        return (
            <div key={dayIndex} className="mb-8">
                <div className="flex items-center gap-3 mb-4">
                    <div className="h-8 w-1.5 bg-indigo-500 rounded-full" />
                    <h3 className="text-xl font-bold text-gray-800">{dayName}</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {segments.map((seg, idx) => {
                        const color = getSlotColor(seg.slot);
                        return (
                            <div
                                key={idx}
                                className="rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 relative"
                                style={{
                                    background: `linear-gradient(135deg, ${color.from}, ${color.to})`,
                                    borderColor: color.border,
                                }}
                            >
                                <div className="h-1.5" style={{ backgroundColor: color.border }} />
                                <div className="p-5">
                                    <div className="flex justify-between items-start mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-white/70 shadow-sm" style={{ color: color.text }}>
                                                {seg.slot.program_name} • Sem {seg.slot.semester_number}
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider opacity-70" style={{ color: color.text }}>
                                            {seg.slot.shift}
                                        </span>
                                    </div>

                                    <h4 className="text-lg font-bold mb-1" style={{ color: color.text }}>
                                        {seg.slot.subject_name}
                                    </h4>
                                    <p className="text-xs font-semibold mb-4 opacity-80" style={{ color: color.text }}>
                                        {seg.slot.subject_code}
                                    </p>

                                    <div className="flex flex-wrap gap-x-4 gap-y-2 mt-auto">
                                        <div className="flex items-center gap-1.5 text-sm" style={{ color: color.text }}>
                                            <Clock size={14} className="opacity-70" />
                                            <span className="font-medium">{to12Hour(seg.start)} – {to12Hour(seg.end)}</span>
                                        </div>
                                        {seg.slot.room_number && (
                                            <div className="flex items-center gap-1.5 text-sm" style={{ color: color.text }}>
                                                <MapPin size={14} className="opacity-70" />
                                                <span className="font-medium">{seg.slot.block}-{seg.slot.room_number}</span>
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        onClick={(e) => { e.stopPropagation(); openChangeModal(seg.slot); }}
                                        className="absolute bottom-4 right-4 p-2.5 rounded-xl bg-white/70 hover:bg-white text-indigo-700 transition-all shadow-sm hover:shadow border border-white/50"
                                        title="Request Change"
                                    >
                                        <Settings2 size={16} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    const renderMyRoutineContent = () => {
        if (loadingMine) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 size={40} className="text-indigo-500 animate-spin" />
                    <p className="text-gray-500 font-medium">Loading your schedule...</p>
                </div>
            );
        }

        if (error) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                        <X size={32} className="text-red-500" />
                    </div>
                    <p className="text-red-500 font-medium">{error}</p>
                    <button onClick={fetchMyRoutine} className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 transition-colors">Retry</button>
                </div>
            );
        }

        if (mySlots.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center">
                        <Calendar size={40} className="text-gray-300" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">No Scheduled Classes</h3>
                    <p className="text-gray-500">You don't have any classes assigned to you currently.</p>
                </div>
            );
        }

        const daysToRender = viewMode === "TODAY"
            ? (todayDayIndex < DAYS.length ? [todayDayIndex] : [])
            : [0, 1, 2, 3, 4, 5];

        const renderedDays = daysToRender.map(d => renderMyRoutineCards(d, DAYS[d])).filter(Boolean);

        if (renderedDays.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center">
                        <Sun size={40} className="text-blue-400" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">Free Time</h3>
                    <p className="text-gray-500">You have no classes {viewMode === "TODAY" ? "today" : "this week"}.</p>
                </div>
            );
        }

        return (
            <div className="py-2">
                {/* Filter / Controls for My Routine */}
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                    <div className="flex bg-gray-100/80 p-1 rounded-xl">
                        <button
                            onClick={() => setViewMode("TODAY")}
                            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${viewMode === "TODAY" ? "bg-white text-indigo-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}
                        >
                            Today
                        </button>
                        <button
                            onClick={() => setViewMode("WEEK")}
                            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${viewMode === "WEEK" ? "bg-white text-indigo-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}
                        >
                            Full Week
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-500">Shift:</span>
                        <select
                            className="bg-gray-50 border border-gray-200 text-gray-800 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block px-3 py-2 outline-none"
                            value={myFilterShift}
                            onChange={(e) => setMyFilterShift(e.target.value)}
                        >
                            <option value="ALL">All Shifts</option>
                            <option value="MORNING">Morning</option>
                            <option value="DAY">Day</option>
                        </select>
                    </div>
                </div>

                {renderedDays}
            </div>
        );
    };

    const renderAllRoutinesContent = () => {
        if (loadingAll && allRoutines.length === 0 && !selectedRoutineForView) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <Loader2 size={40} className="text-indigo-500 animate-spin" />
                    <p className="text-gray-500 font-medium">Loading routines...</p>
                </div>
            );
        }

        if (selectedRoutineForView) {
            return (
                <div className="animate-in fade-in zoom-in-95 duration-200">
                    <div className="flex items-center justify-between mb-6 bg-gray-50 p-4 rounded-xl border border-gray-200">
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setSelectedRoutineForView(null)}
                                className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors"
                            >
                                <X size={16} />
                            </button>
                            <div>
                                <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                                    <BookOpen size={18} className="text-indigo-600" />
                                    {selectedRoutineForView.program_name} - {selectedRoutineForView.academic_year}
                                </h3>
                                <p className="text-sm font-medium text-gray-500">
                                    Semester {selectedRoutineForView.semester_number} • {selectedRoutineForView.shift || "Morning"} Shift
                                </p>
                            </div>
                        </div>
                    </div>

                    {loadingAll ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <Loader2 size={40} className="text-indigo-500 animate-spin" />
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                            <TimetableGrid
                                slots={classSlots}
                                // To make it read-only
                                onAddSlot={() => { }}
                                onDeleteSlot={() => { }}
                                isEditMode={false}
                                routineShift={selectedRoutineForView.shift || "MORNING"}
                            />
                        </div>
                    )}
                </div>
            );
        }

        if (allRoutines.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center">
                        <Users size={40} className="text-gray-300" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">No Department Routines</h3>
                    <p className="text-gray-500">You are not currently involved in any active routines.</p>
                </div>
            );
        }

        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-in fade-in duration-300">
                {allRoutines.map((routine, idx) => (
                    <button
                        key={idx}
                        onClick={() => fetchClassRoutine(routine)}
                        className="text-left bg-white border border-gray-200 hover:border-indigo-300 p-5 rounded-2xl transition-all duration-300 hover:shadow-lg group flex flex-col h-full relative overflow-hidden"
                    >
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity" />

                        <div className="flex items-start justify-between mb-4">
                            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                <GraduationCap size={24} />
                            </div>
                            <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-bold tracking-wide">
                                {routine.shift || "MORNING"}
                            </span>
                        </div>

                        <h4 className="text-xl font-bold text-gray-900 mb-1 group-hover:text-indigo-700 transition-colors">
                            {routine.program_name}
                        </h4>
                        <div className="flex items-center gap-2 text-sm text-gray-500 font-medium mb-4">
                            <span>Batch {routine.academic_year}</span>
                            <span>•</span>
                            <span>Semester {routine.semester_number}</span>
                        </div>

                        <div className="mt-auto pt-4 border-t border-gray-100 flex items-center justify-between text-sm text-indigo-600 font-semibold group-hover:translate-x-1 transition-transform">
                            View Full Routine &rarr;
                        </div>
                    </button>
                ))}
            </div>
        );
    };

    const renderChangeModal = () => {
        if (!changeModalOpen || !selectedSlotForChange) return null;

        return (
            <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
                    <div className="flex items-center justify-between p-5 border-b border-gray-100 bg-gray-50/50">
                        <h3 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                            <Clock size={20} className="text-indigo-600" />
                            Request Schedule Change
                        </h3>
                        <button
                            onClick={() => setChangeModalOpen(false)}
                            className="p-1 rounded-lg hover:bg-gray-200 text-gray-500 transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="p-5 space-y-5">
                        <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-xl flex items-center gap-3">
                            <BookOpen size={20} className="text-indigo-600 shrink-0" />
                            <div>
                                <p className="text-sm font-bold text-indigo-900">{selectedSlotForChange.subject_name}</p>
                                <p className="text-xs text-indigo-700">Currently: {DAYS[selectedSlotForChange.day_of_week]} • {to12Hour(normalizeTimeToHHMMSS(selectedSlotForChange.start_time))} - {to12Hour(normalizeTimeToHHMMSS(selectedSlotForChange.end_time))}</p>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Request Type</label>
                            <div className="flex gap-3">
                                <label className={`flex-1 flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all ${changeForm.type === "CANCEL" ? "border-red-500 bg-red-50 text-red-700" : "border-gray-200 text-gray-500 hover:border-gray-300"}`}>
                                    <input type="radio" name="reqType" value="CANCEL" checked={changeForm.type === "CANCEL"} onChange={(e) => setChangeForm(prev => ({ ...prev, type: e.target.value }))} className="hidden" />
                                    <X className="mb-1" size={24} />
                                    <span className="font-bold text-sm">Cancel Class</span>
                                </label>
                                <label className={`flex-1 flex flex-col items-center justify-center p-3 rounded-xl border-2 cursor-pointer transition-all ${changeForm.type === "RESCHEDULE" ? "border-indigo-500 bg-indigo-50 text-indigo-700" : "border-gray-200 text-gray-500 hover:border-gray-300"}`}>
                                    <input type="radio" name="reqType" value="RESCHEDULE" checked={changeForm.type === "RESCHEDULE"} onChange={(e) => setChangeForm(prev => ({ ...prev, type: e.target.value }))} className="hidden" />
                                    <Calendar className="mb-1" size={24} />
                                    <span className="font-bold text-sm">Reschedule</span>
                                </label>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Duration</label>
                            <div className="flex bg-gray-100 p-1 rounded-xl">
                                <button
                                    onClick={() => setChangeForm(prev => ({ ...prev, isPermanent: false }))}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${!changeForm.isPermanent ? "bg-white text-gray-900 shadow-sm border border-gray-200" : "text-gray-500"}`}
                                >
                                    Temporary (One-time)
                                </button>
                                <button
                                    onClick={() => setChangeForm(prev => ({ ...prev, isPermanent: true }))}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-colors ${changeForm.isPermanent ? "bg-white text-gray-900 shadow-sm border border-gray-200" : "text-gray-500"}`}
                                >
                                    Permanent
                                </button>
                            </div>
                        </div>

                        {!changeForm.isPermanent && (
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Specific Date</label>
                                <input
                                    type="date"
                                    value={changeForm.specificDate}
                                    onChange={(e) => setChangeForm(prev => ({ ...prev, specificDate: e.target.value }))}
                                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                                <p className="text-xs text-gray-500 mt-1">Select the exact date you want to cancel or reschedule.</p>
                            </div>
                        )}

                        {changeForm.type === "RESCHEDULE" && (
                            <div className="space-y-4 border-t border-gray-100 pt-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">New Day of Week</label>
                                    <select
                                        value={changeForm.dayOfWeek}
                                        onChange={(e) => setChangeForm(prev => ({ ...prev, dayOfWeek: Number(e.target.value) }))}
                                        className="w-full border border-gray-300 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                                    >
                                        {DAYS.map((day, idx) => (
                                            <option key={idx} value={idx}>{day}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">Start Time</label>
                                        <input
                                            type="time"
                                            value={changeForm.startTime}
                                            onChange={(e) => setChangeForm(prev => ({ ...prev, startTime: e.target.value }))}
                                            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-1.5">End Time</label>
                                        <input
                                            type="time"
                                            value={changeForm.endTime}
                                            onChange={(e) => setChangeForm(prev => ({ ...prev, endTime: e.target.value }))}
                                            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 outline-none"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                        <button disabled={submittingChange} onClick={() => setChangeModalOpen(false)} className="px-5 py-2.5 text-gray-600 font-semibold hover:bg-gray-200 rounded-xl transition-colors">
                            Cancel
                        </button>
                        <button
                            disabled={submittingChange || (!changeForm.isPermanent && !changeForm.specificDate)}
                            onClick={submitRoutineChange}
                            className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center gap-2 shadow-sm"
                        >
                            {submittingChange && <Loader2 size={16} className="animate-spin" />}
                            Submit Request
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="px-4 py-8 sm:px-6 lg:px-8 max-w-[1600px] mx-auto min-h-screen">
            {/* Header Area */}
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Routines</h1>
                    <p className="text-gray-500 mt-1.5 font-medium flex items-center gap-2">
                        <Grid size={16} /> Manage and view your class schedules
                    </p>
                </div>
            </div>

            {/* Main Tabs */}
            <div className="bg-white rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 overflow-hidden mb-6">
                <div className="flex border-b border-gray-100 bg-gray-50/50">
                    <button
                        onClick={() => { setActiveTab("MINE"); setSelectedRoutineForView(null); }}
                        className={`flex-1 sm:flex-none px-6 py-4 font-semibold text-sm transition-all border-b-2 relative ${activeTab === "MINE"
                            ? "text-indigo-600 border-indigo-600 bg-white"
                            : "text-gray-500 border-transparent hover:text-gray-800 hover:bg-gray-100/50"
                            }`}
                    >
                        <span className="flex items-center justify-center gap-2">
                            <Calendar size={18} className={activeTab === "MINE" ? "text-indigo-600" : "text-gray-400"} />
                            Your Routine
                        </span>
                        {activeTab === "MINE" && (
                            <div className="absolute top-0 left-0 w-full h-0.5 bg-indigo-600" />
                        )}
                    </button>
                    <button
                        onClick={() => setActiveTab("ALL")}
                        className={`flex-1 sm:flex-none px-6 py-4 font-semibold text-sm transition-all border-b-2 relative ${activeTab === "ALL"
                            ? "text-indigo-600 border-indigo-600 bg-white"
                            : "text-gray-500 border-transparent hover:text-gray-800 hover:bg-gray-100/50"
                            }`}
                    >
                        <span className="flex items-center justify-center gap-2">
                            <BookOpen size={18} className={activeTab === "ALL" ? "text-indigo-600" : "text-gray-400"} />
                            Class Routines
                        </span>
                        {activeTab === "ALL" && (
                            <div className="absolute top-0 left-0 w-full h-0.5 bg-indigo-600" />
                        )}
                    </button>
                </div>

                <div className="p-4 sm:p-6 lg:p-8 min-h-[500px] bg-white">
                    {activeTab === "MINE" ? renderMyRoutineContent() : renderAllRoutinesContent()}
                </div>
            </div>

            {renderChangeModal()}
        </div>
    );
}
