"use client";

import { useState, useMemo } from "react";
import { Clock, Trash2, Calendar } from "lucide-react";
import AddClassModal from "./AddClassModal";
import { getAuthHeaders } from "@/lib/auth";
import { getInitials } from "@/lib/utils/nameFormatter";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const MORNING_PERIODS = [
    { p: 1, start: "06:05:00", end: "06:50:00" },
    { p: 2, start: "06:50:00", end: "07:35:00" },
    { p: 0, start: "07:35:00", end: "07:50:00", isBreak: true }, // Break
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
    { p: 0, start: "13:05:00", end: "13:50:00", isBreak: true }, // Break
    { p: 5, start: "13:50:00", end: "14:35:00" },
    { p: 6, start: "14:35:00", end: "15:20:00" },
    { p: 7, start: "15:20:00", end: "16:05:00" },
    { p: 8, start: "16:05:00", end: "16:50:00" },
    { p: 9, start: "16:50:00", end: "17:35:00" },
];

/** Slot palette: light blue, light purple, light orange, light red, gray, light green — no pink. Gradient from tint to white, like the previous style. */
const SLOT_PALETTE = [
    { from: "#e0f2fe", to: "rgba(255,255,255,0.7)", border: "#7dd3fc", shadow: "0 1px 3px rgba(14,165,233,0.18)" },
    { from: "#ede9fe", to: "rgba(255,255,255,0.65)", border: "#a78bfa", shadow: "0 1px 3px rgba(109,40,217,0.18)" },
    { from: "#ffedd5", to: "rgba(255,255,255,0.7)", border: "#fdba74", shadow: "0 1px 3px rgba(234,88,12,0.15)" },
    { from: "#fee2e2", to: "rgba(255,255,255,0.7)", border: "#fca5a5", shadow: "0 1px 3px rgba(239,68,68,0.15)" },
    { from: "#f1f5f9", to: "rgba(255,255,255,0.8)", border: "#94a3b8", shadow: "0 1px 3px rgba(100,116,139,0.2)" },
    { from: "#dcfce7", to: "rgba(255,255,255,0.7)", border: "#86efac", shadow: "0 1px 3px rgba(22,163,74,0.18)" },
    { from: "#dbeafe", to: "rgba(255,255,255,0.7)", border: "#93c5fd", shadow: "0 1px 3px rgba(37,99,235,0.18)" },
    { from: "#e9d5ff", to: "rgba(255,255,255,0.65)", border: "#c084fc", shadow: "0 1px 3px rgba(126,34,206,0.18)" },
    { from: "#cffafe", to: "rgba(255,255,255,0.7)", border: "#67e8f9", shadow: "0 1px 3px rgba(6,182,212,0.18)" },
    { from: "#d1fae5", to: "rgba(255,255,255,0.7)", border: "#6ee7b7", shadow: "0 1px 3px rgba(5,150,105,0.18)" },
    { from: "#fef3c7", to: "rgba(255,255,255,0.7)", border: "#fcd34d", shadow: "0 1px 3px rgba(217,119,6,0.15)" },
    { from: "#e2e8f0", to: "rgba(255,255,255,0.75)", border: "#cbd5e1", shadow: "0 1px 3px rgba(71,85,105,0.18)" },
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

export default function TimetableGrid({ routine, slots, role, onSlotUpdate, selectorData, isManageMode = false }: any) {
    const [modalOpen, setModalOpen] = useState(false);
    const [modalData, setModalData] = useState<any>(null);
    const [mobileDay, setMobileDay] = useState(() => new Date().getDay());

    const routineWithClassroom = { ...routine, classroomId: selectorData?.classroomId };

    const isMorning = routine.shift === "MORNING";
    const periods = isMorning ? MORNING_PERIODS : DAY_PERIODS;

    /** Normalize any time value from API or period to HH:MM:SS for reliable comparison. */
    const normalizeTimeToHHMMSS = (t: any): string => {
        if (t == null) return "";
        if (typeof t === "string") {
            const parts = t.trim().split(":");
            if (parts.length >= 2) {
                const h = parseInt(parts[0], 10) || 0;
                const m = parseInt(parts[1], 10) || 0;
                const s = parts.length >= 3 ? (parseInt(parts[2], 10) || 0) : 0;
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
        if (typeof t === "object" && ("Microseconds" in t) && typeof (t as { Microseconds: number }).Microseconds === "number") {
            const totalSeconds = Math.floor((t as { Microseconds: number }).Microseconds / 1_000_000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
        }
        return "";
    };

    // Process slots: merge adjacent same (subject, teacher) into segments for visual colspan
    const processSlotsForDay = (dayIndex: number): { segments: { start: string; end: string; slot: any }[] } => {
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

    // For a (day, periodIndex), return: { slot, span } if this period starts a (possibly merged) slot; { continuation: true } if part of merged; null if empty; 'break' if break (and no session covers it)
    // When a session is placed in the break period, that cell is part of the slot (no break pattern) — break pattern only shows when no slot covers that time.
    const getPeriodSlotInfo = (dayIndex: number, periodIndex: number): { slot: any; span: number } | { continuation: true } | null | "break" => {
        const p = periods[periodIndex];
        const { segments } = processSlotsForDay(dayIndex);
        const pStart = normalizeTimeToHHMMSS(p.start);
        const pEnd = normalizeTimeToHHMMSS(p.end);
        for (const seg of segments) {
            if (seg.start < pEnd && seg.end > pStart) {
                // Include all periods (including break) that fall within this segment so merged slot spans correctly and break vanishes when covered
                const periodIndices = periods
                    .map((_, i) => i)
                    .filter((i) => seg.start < normalizeTimeToHHMMSS(periods[i].end) && seg.end > normalizeTimeToHHMMSS(periods[i].start));
                const firstPeriodIndex = periodIndices[0] ?? -1;
                const span = periodIndices.length;
                if (periodIndex === firstPeriodIndex) return { slot: seg.slot, span };
                return { continuation: true };
            }
        }
        if (p.isBreak) return "break";
        return null;
    };

    const to12Hour = (time24: string) => {
        const [h, m] = time24.split(':');
        let hours = parseInt(h, 10);
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${hours}:${m} ${ampm}`;
    };



    /** Deterministic color for a slot (same teacher_subject_id => same color everywhere, no DB). */
    const getSlotColor = (slot: any) => SLOT_PALETTE[hashToIndex(String(slot?.teacher_subject_id ?? "")) % SLOT_PALETTE.length];

    return (
        <div className="w-full flex flex-col gap-4">
            {isManageMode && (role === "ADMIN" || role === "HOD") && (
                <div className="flex justify-end">
                    <button
                        onClick={() => {
                            setModalData({ period: { start: "10:00", end: "11:00" }, dayIndex: mobileDay });
                            setModalOpen(true);
                        }}
                        className="w-full sm:w-auto bg-indigo-600 text-white px-4 py-2.5 rounded-xl shadow-md hover:bg-indigo-700 hover:shadow-lg transition-all active:scale-95 font-bold flex items-center justify-center gap-2 text-sm"
                    >
                        + Add Custom Slot
                    </button>
                </div>
            )}

            {/* ── Mobile day view (hidden on sm+) ── */}
            <div className="block sm:hidden rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                {/* Day selector tabs */}
                <div className="flex gap-1 p-2 bg-gray-50 border-b border-gray-200 overflow-x-auto">
                    {DAYS.map((day, i) => {
                        const isToday = i === new Date().getDay();
                        return (
                            <button
                                key={i}
                                onClick={() => setMobileDay(i)}
                                className={`relative shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    mobileDay === i
                                        ? "bg-indigo-600 text-white shadow-sm"
                                        : "bg-white text-gray-600 border border-gray-200"
                                }`}
                            >
                                {day.slice(0, 3)}
                                {isToday && (
                                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-blue-400 rounded-full border border-white" />
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Period cards for selected day */}
                <div className="p-3 space-y-2">
                    {(() => {
                        const { segments } = processSlotsForDay(mobileDay);

                        // Build display items: slots + uncovered breaks + (manage mode) empty non-break periods
                        type MobileItem =
                            | { type: "slot"; seg: { start: string; end: string; slot: any } }
                            | { type: "break"; start: string; end: string }
                            | { type: "empty"; period: (typeof periods)[0] };

                        const items: MobileItem[] = [];

                        for (const p of periods) {
                            const pStart = normalizeTimeToHHMMSS(p.start);
                            const pEnd = normalizeTimeToHHMMSS(p.end);
                            const covered = segments.some(s => s.start < pEnd && s.end > pStart);
                            if (p.isBreak) {
                                if (!covered) items.push({ type: "break", start: p.start, end: p.end });
                            } else if (!covered && isManageMode) {
                                items.push({ type: "empty", period: p });
                            }
                        }
                        for (const seg of segments) {
                            items.push({ type: "slot", seg });
                        }
                        items.sort((a, b) => {
                            const t = (x: MobileItem) =>
                                x.type === "slot" ? x.seg.start
                                    : x.type === "break" ? normalizeTimeToHHMMSS(x.start)
                                        : normalizeTimeToHHMMSS(x.period.start);
                            return t(a).localeCompare(t(b));
                        });

                        const hasSlots = items.some(i => i.type === "slot");
                        if (!hasSlots) {
                            return (
                                <div className="py-10 text-center text-gray-400">
                                    <Calendar size={32} className="mx-auto mb-2 opacity-40" />
                                    <p className="text-sm font-medium">No classes on {DAYS[mobileDay]}</p>
                                    {isManageMode && (role === "ADMIN" || role === "HOD") && (
                                        <p className="text-xs mt-1 text-indigo-500">Tap a period above or use "+ Add Custom Slot"</p>
                                    )}
                                </div>
                            );
                        }

                        return items.map((item, idx) => {
                            if (item.type === "break") {
                                return (
                                    <div key={`brk-${idx}`} className="flex items-center gap-2 py-1">
                                        <div className="flex-1 h-px bg-gray-200" />
                                        <span className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider whitespace-nowrap">
                                            Break · {to12Hour(item.start)}
                                        </span>
                                        <div className="flex-1 h-px bg-gray-200" />
                                    </div>
                                );
                            }

                            if (item.type === "slot") {
                                const { seg } = item;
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
                                        key={`slot-${idx}`}
                                        className={`rounded-xl border-l-4 p-3 flex items-start gap-3 shadow-sm ${
                                            isManageMode && (role === "ADMIN" || role === "HOD") ? "cursor-pointer active:scale-[0.98]" : ""
                                        }`}
                                        style={{
                                            background: `linear-gradient(135deg, ${color.from}, ${color.to})`,
                                            borderLeftColor: color.border,
                                            boxShadow: color.shadow,
                                        }}
                                        onClick={() => {
                                            if (isManageMode && (role === "ADMIN" || role === "HOD")) {
                                                const matchPeriod = periods.find(p => !p.isBreak && normalizeTimeToHHMMSS(p.start) === seg.start) || periods[0];
                                                setModalData({ period: matchPeriod, dayIndex: mobileDay, slot: seg.slot });
                                                setModalOpen(true);
                                            }
                                        }}
                                    >
                                        <div className="flex-1 min-w-0">
                                            <p className="font-bold text-gray-900 text-sm leading-tight">{seg.slot.subject_name}</p>
                                            <p className="text-xs text-gray-600 mt-0.5">{getInitials(teacherName)}</p>
                                            <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1">
                                                <Clock size={10} />
                                                {to12Hour(seg.start)} – {to12Hour(seg.end)}
                                            </p>
                                        </div>
                                        {seg.slot.status === "PROPOSED" && (
                                            <span className="shrink-0 w-2 h-2 bg-yellow-400 rounded-full mt-1 animate-pulse" />
                                        )}
                                        {(role === "CR" || role === "VCR" || role === "HOD" || role === "ADMIN") && seg.slot.status === "PROPOSED" && !isManageMode && (
                                            <div className="flex gap-1 shrink-0">
                                                <button
                                                    onClick={async (e) => {
                                                        e.stopPropagation();
                                                        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/proposals/${seg.slot.id}/approve`, { method: "PUT", headers: getAuthHeaders() });
                                                        if (res.ok) onSlotUpdate();
                                                        else { const err = await res.json().catch(() => ({})); alert((err as any).error || "Failed"); }
                                                    }}
                                                    className="bg-green-500 text-white text-[10px] px-2 py-1 rounded-lg shadow"
                                                >Approve</button>
                                                <button
                                                    onClick={async (e) => {
                                                        e.stopPropagation();
                                                        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/proposals/${seg.slot.id}/reject`, { method: "PUT", headers: getAuthHeaders() });
                                                        if (res.ok) onSlotUpdate();
                                                        else { const err = await res.json().catch(() => ({})); alert((err as any).error || "Failed"); }
                                                    }}
                                                    className="bg-red-500 text-white text-[10px] px-2 py-1 rounded-lg shadow"
                                                >Reject</button>
                                            </div>
                                        )}
                                        {(role === "ADMIN" || role === "HOD") && isManageMode && (
                                            <button
                                                onClick={async (e) => {
                                                    e.stopPropagation();
                                                    if (confirm("Delete this class slot?")) {
                                                        const res = await fetch(
                                                            `${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/slots/${seg.slot.id}`,
                                                            { method: "DELETE", headers: getAuthHeaders() }
                                                        );
                                                        if (res.ok) onSlotUpdate();
                                                        else { const err = await res.json().catch(() => ({})); alert((err as any).error || "Failed"); }
                                                    }
                                                }}
                                                className="shrink-0 bg-red-100 text-red-600 p-1.5 rounded-lg hover:bg-red-200 transition-colors"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        )}
                                    </div>
                                );
                            }

                            // Empty period (manage mode only)
                            return (
                                <button
                                    key={`empty-${idx}`}
                                    className="w-full rounded-xl border border-dashed border-gray-200 p-3 flex items-center justify-between bg-gray-50/50 hover:bg-gray-100 transition-colors"
                                    onClick={() => {
                                        setModalData({ period: item.period, dayIndex: mobileDay });
                                        setModalOpen(true);
                                    }}
                                >
                                    <p className="text-xs text-gray-400">
                                        Period {item.period.p} · {to12Hour(item.period.start)}–{to12Hour(item.period.end)}
                                    </p>
                                    <span className="text-xs text-indigo-500 font-semibold">+ Add</span>
                                </button>
                            );
                        });
                    })()}
                </div>
            </div>

            {/* ── Desktop grid (hidden on mobile) ── */}
            <div className="hidden sm:block w-full overflow-x-auto text-sm rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="min-w-[720px]">
                    {/* Header Row */}
                    <div className="flex bg-gray-50/80 border-b border-gray-200">
                        <div className="w-20 py-3 px-2 font-bold text-gray-700 border-r border-gray-200 shrink-0 text-xs">Day / Time</div>
                        {periods.map((p, i) => (
                            <div key={i} className="flex-1 py-2 px-1.5 border-r border-gray-200 text-center min-w-[88px]">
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

                    {/* Days Rows */}
                    {DAYS.map((day, dayIndex) => (
                        <div key={day} className="flex border-b border-gray-100 group last:border-b-0">
                            <div className="w-20 py-2.5 px-2 font-semibold text-gray-700 bg-gray-50/50 border-r border-gray-200 flex items-center shrink-0 text-xs">
                                {day}
                            </div>
                            {periods.map((p, i) => {
                                const info = getPeriodSlotInfo(dayIndex, i);

                                if (info === "break") {
                                    if (isManageMode) {
                                        return (
                                            <div key={i} className="flex-1 p-1.5 border-r border-gray-100 min-w-[88px] relative bg-[repeating-linear-gradient(45deg,#f8fafc,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)] min-h-[3rem]">
                                                {(role === "ADMIN" || role === "HOD" || role === "TEACHER") && (
                                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 bg-white/60 rounded">
                                                        <button
                                                            onClick={() => { setModalData({ period: p, dayIndex }); setModalOpen(true); }}
                                                            className="bg-indigo-600 text-white text-[10px] px-2.5 py-1.5 rounded-md shadow hover:bg-indigo-700 font-semibold"
                                                        >+ Add</button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    }
                                    return <div key={i} className="flex-1 border-r border-gray-100 min-w-[88px] min-h-[3rem] bg-[repeating-linear-gradient(45deg,#f8fafc,#f8fafc_8px,#f1f5f9_8px,#f1f5f9_16px)]" />;
                                }

                                if (typeof info === "object" && info !== null && "continuation" in info) {
                                    return <div key={i} className="flex-[0_0_0] min-w-0 overflow-hidden border-r border-gray-100" aria-hidden />;
                                }

                                if (typeof info === "object" && info !== null && "slot" in info) {
                                    const { slot, span } = info;
                                    const color = getSlotColor(slot);
                                    return (
                                        <div key={i} style={{ flex: `${span || 1} 1 0%` }} className="min-w-0 p-1.5 border-r border-gray-100">
                                            <div
                                                onClick={() => {
                                                    if (isManageMode && (role === "ADMIN" || role === "HOD")) {
                                                        setModalData({ period: p, dayIndex, slot });
                                                        setModalOpen(true);
                                                    }
                                                }}
                                                className={`h-full min-h-[3rem] w-full rounded-lg border border-gray-200/60 flex flex-col justify-center relative overflow-hidden transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 group/card ${isManageMode && (role === "ADMIN" || role === "HOD") ? "cursor-pointer" : ""}`}
                                                style={{
                                                    background: `linear-gradient(to bottom right, ${color.from}, ${color.to})`,
                                                    borderLeftColor: color.border,
                                                    borderLeftWidth: "4px",
                                                    boxShadow: color.shadow,
                                                }}
                                            >
                                                <div className="absolute top-0 right-0 w-8 h-8 rounded-bl-full opacity-30" style={{ backgroundColor: color.border }} aria-hidden />
                                                <div className="relative z-10 px-2 py-1">
                                                    <p className="font-semibold text-gray-900 text-[11px] truncate leading-tight" title={slot.subject_name}>{slot.subject_name}</p>
                                                    <p className="text-[10px] text-gray-600 mt-0.5">
                                                        {getInitials([slot.teacher_first_name, typeof slot.teacher_middle_name === "object" ? slot.teacher_middle_name?.String : slot.teacher_middle_name, slot.teacher_last_name].filter(Boolean).join(" "))}
                                                    </p>
                                                </div>
                                                {slot.status === "PROPOSED" && (
                                                    <div className="absolute top-2 right-2 flex space-x-1">
                                                        <span className="relative flex h-2 w-2">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75" />
                                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-500" />
                                                        </span>
                                                    </div>
                                                )}
                                                {(role === "CR" || role === "VCR" || role === "HOD" || role === "ADMIN") && slot.status === "PROPOSED" && (
                                                    <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center gap-2 opacity-0 hover:opacity-100 transition rounded-lg">
                                                        <button onClick={async () => { const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/proposals/${slot.id}/approve`, { method: "PUT", headers: getAuthHeaders() }); if (res.ok) onSlotUpdate(); else { const e = await res.json().catch(() => ({})); alert((e as any).error || "Failed"); }}} className="bg-green-500 text-white text-[10px] px-2 py-1 rounded shadow hover:bg-green-600">Approve</button>
                                                        <button onClick={async () => { const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/cr/proposals/${slot.id}/reject`, { method: "PUT", headers: getAuthHeaders() }); if (res.ok) onSlotUpdate(); else { const e = await res.json().catch(() => ({})); alert((e as any).error || "Failed"); }}} className="bg-red-500 text-white text-[10px] px-2 py-1 rounded shadow hover:bg-red-600">Reject</button>
                                                    </div>
                                                )}
                                                {(role === "ADMIN" || role === "HOD") && isManageMode && (
                                                    <button
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            if (confirm("Delete this class slot?")) {
                                                                const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/slots/${slot.id}`, { method: "DELETE", headers: getAuthHeaders() });
                                                                if (res.ok) onSlotUpdate();
                                                                else { const err = await res.json().catch(() => ({})); alert((err as any).error || "Failed"); }
                                                            }
                                                        }}
                                                        className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-md shadow hover:bg-red-600 z-20 opacity-90 hover:opacity-100"
                                                        title="Delete slot"
                                                    >
                                                        <Trash2 size={12} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={i} className="flex-1 p-1.5 border-r border-gray-100 min-w-[88px] min-h-[3rem] group-hover:bg-gray-50/80 transition-colors relative rounded-sm">
                                        {(role === "ADMIN" || role === "HOD" || role === "TEACHER") && isManageMode && (
                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity duration-200 bg-white/60 rounded">
                                                <button
                                                    onClick={() => { setModalData({ period: p, dayIndex }); setModalOpen(true); }}
                                                    className="bg-indigo-600 text-white text-[10px] px-2.5 py-1.5 rounded-md shadow hover:bg-indigo-700 font-semibold"
                                                >+ Add</button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>

            <AddClassModal
                isOpen={modalOpen}
                onClose={() => { setModalOpen(false); setModalData(null); }}
                routine={routineWithClassroom}
                period={modalData?.period}
                dayIndex={modalData?.dayIndex}
                role={role}
                onSlotAdded={onSlotUpdate}
                slot={modalData?.slot}
            />
        </div>
    );
}
