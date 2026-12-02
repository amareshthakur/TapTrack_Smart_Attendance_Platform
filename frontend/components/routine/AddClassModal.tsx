"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { X } from "lucide-react";

export default function AddClassModal({ isOpen, onClose, routine, period, dayIndex, role, onSlotAdded, slot }: any) {
    const [subjects, setSubjects] = useState<any[]>([]);
    const [classrooms, setClassrooms] = useState<any[]>([]);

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
        if (typeof t === "object" && ("Microseconds" in t) && typeof (t as any).Microseconds === "number") {
            const totalSeconds = Math.floor((t as any).Microseconds / 1_000_000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
        }
        return "";
    };

    const [formData, setFormData] = useState({
        teacher_subject_id: "",
        classroom_id: "",
        is_permanent: true,
        specific_date: "",
        start_time: period?.start || "",
        end_time: period?.end || "",
        day_of_week: dayIndex !== undefined ? dayIndex : 0,
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (isOpen) {
            // Fetch available subjects for this program and semester
            const query = `program_id=${routine.program_id || ""}&semester_id=${routine.semester_id || ""}`;
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/subject-teachers?${query}`, { headers: getAuthHeaders() })
                .then((res) => res.json())
                .then((data) => {
                    const list = Array.isArray(data) ? data : (data.teachers || []);
                    setSubjects(list);
                })
                .catch(console.error);

            // Fetch available classrooms
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, { headers: getAuthHeaders() })
                .then((res) => res.json())
                .then((data) => {
                    const list = Array.isArray(data) ? data : (data.classrooms || data.data || []);
                    setClassrooms(list);
                })
                .catch(console.error);

            if (slot) {
                setFormData({
                    teacher_subject_id: slot.teacher_subject_id,
                    classroom_id: slot.classroom_id || "",
                    is_permanent: slot.is_permanent,
                    specific_date: slot.specific_date ? new Date(slot.specific_date).toISOString().split('T')[0] : "",
                    start_time: normalizeTimeToHHMMSS(slot.start_time),
                    end_time: normalizeTimeToHHMMSS(slot.end_time),
                    day_of_week: slot.day_of_week ?? (dayIndex !== undefined ? dayIndex : 0),
                });
            } else {
                setFormData({
                    teacher_subject_id: "",
                    classroom_id: routine.classroomId || "",
                    is_permanent: true,
                    specific_date: "",
                    start_time: period?.start || "",
                    end_time: period?.end || "",
                    day_of_week: dayIndex !== undefined ? dayIndex : 0,
                });
            }
        }
    }, [isOpen, routine.program_id, routine.semester_id, period, slot]);

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            let endpoint = (role === "ADMIN" || role === "HOD") ? "/v1/api/routines/slots" : "/v1/api/routines/teacher/proposals";
            let method = "POST";

            if (slot && (role === "ADMIN" || role === "HOD")) {
                endpoint = `/v1/api/routines/slots/${slot.id}`;
                method = "PUT";
            }

            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${endpoint}`, {
                method: method,
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    routine_id: routine.id,
                    day_of_week: formData.day_of_week,
                    start_time: formData.start_time || period.start,
                    end_time: formData.end_time || period.end,
                    teacher_subject_id: formData.teacher_subject_id,
                    classroom_id: formData.classroom_id || routine.classroomId || undefined,
                    is_permanent: formData.is_permanent,
                    specific_date: formData.is_permanent ? undefined : formData.specific_date,
                }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Failed to save slot");
            }

            onSlotAdded();
            onClose();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden transform animate-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between p-5 border-b border-indigo-100 bg-gradient-to-r from-indigo-50/50 to-white">
                    <h3 className="font-bold text-indigo-950 text-xl tracking-tight">
                        {slot ? "Edit Class Slot" : (role === "ADMIN" || role === "HOD") ? "Add Class Slot" : "Propose Schedule Update"}
                    </h3>
                    <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-xl hover:bg-indigo-50 transition-colors">
                        <X size={22} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    {error && (
                        <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Assign Subject & Teacher</label>
                        <select
                            required
                            className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium appearance-none hover:border-indigo-300"
                            value={formData.teacher_subject_id}
                            style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%239CA3AF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '0.65em auto' }}
                            onChange={(e) => setFormData({ ...formData, teacher_subject_id: e.target.value })}
                        >
                            <option value="">Select subject assignment</option>
                            {subjects.map((s) => (
                                <option key={s.assignment_id} value={s.assignment_id}>
                                    {s.subject_name} • {[s.first_name, s.middle_name, s.last_name].filter(Boolean).join(" ")}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Assign Classroom</label>
                        <select
                            required
                            className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium appearance-none hover:border-indigo-300"
                            value={formData.classroom_id}
                            style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%239CA3AF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '0.65em auto' }}
                            onChange={(e) => setFormData({ ...formData, classroom_id: e.target.value })}
                        >
                            <option value="">Select a classroom</option>
                            {classrooms.map((c) => (
                                <option key={c.id} value={c.id}>
                                    Room {c.room_number} ({c.block}) {c.device_id ? `[Device: ${c.device_id}]` : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    {(role === "ADMIN" || role === "HOD") && (
                        <>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Day of Week</label>
                                <select
                                    required
                                    className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium appearance-none hover:border-indigo-300"
                                    value={formData.day_of_week}
                                    style={{ backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%239CA3AF%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")', backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem top 50%', backgroundSize: '0.65em auto' }}
                                    onChange={(e) => setFormData({ ...formData, day_of_week: parseInt(e.target.value, 10) })}
                                >
                                    {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, idx) => (
                                        <option key={idx} value={idx}>{day}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-4">
                            <div className="flex-1">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Start Time</label>
                                <input
                                    type="time"
                                    step="1"
                                    required
                                    className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium hover:border-indigo-300"
                                    value={formData.start_time}
                                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                                />
                            </div>
                            <div className="flex-1">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">End Time</label>
                                <input
                                    type="time"
                                    step="1"
                                    required
                                    className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium hover:border-indigo-300"
                                    value={formData.end_time}
                                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                                />
                            </div>
                        </div>
                        </>
                    )}

                    {role === "TEACHER" && (
                        <>
                            <div className="flex items-center gap-3 mt-4 bg-gray-50 p-3.5 rounded-xl border border-gray-100">
                                <input
                                    type="checkbox"
                                    id="is_permanent"
                                    checked={formData.is_permanent}
                                    onChange={(e) => setFormData({ ...formData, is_permanent: e.target.checked })}
                                    className="w-5 h-5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 transition-colors"
                                />
                                <label htmlFor="is_permanent" className="text-sm font-semibold text-gray-700 select-none">Make this a Permanent Change</label>
                            </div>

                            {!formData.is_permanent && (
                                <div className="mt-4">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Specific Date</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full bg-white border border-gray-200 p-3.5 rounded-xl text-gray-800 shadow-sm focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/20 transition-all font-medium hover:border-indigo-300"
                                        value={formData.specific_date}
                                        onChange={(e) => setFormData({ ...formData, specific_date: e.target.value })}
                                    />
                                </div>
                            )}
                        </>
                    )}

                    <div className="pt-6 flex gap-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="flex-1 px-5 py-3 border-2 border-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-colors focus:ring-4 focus:ring-gray-100 outline-none"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading || !formData.teacher_subject_id}
                            className="flex-1 px-5 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-md hover:bg-indigo-700 hover:shadow-lg transition-all focus:ring-4 focus:ring-indigo-500/30 outline-none disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-md disabled:hover:bg-indigo-600 disabled:hover:translate-y-0 active:scale-95"
                        >
                            {loading ? "Saving..." : slot ? "Update Slot" : (role === "ADMIN" || role === "HOD") ? "Add Slot" : "Submit Proposal"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
