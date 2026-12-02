import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { Filter } from "lucide-react";

export default function RoutineSelector({ role, departmentId, data, onChange }: any) {
    const [programs, setPrograms] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [allClassrooms, setAllClassrooms] = useState<any[]>([]);

    const blocks = Array.from(new Set(allClassrooms.map(c => c.block).filter(Boolean))).sort((a: any, b: any) => a.localeCompare(b));
    const filteredClassrooms = allClassrooms.filter(c => c.block === data.block);

    useEffect(() => {
        let url = `${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs`;
        if (departmentId) {
            url += `?dept_id=${departmentId}`;
        }
        fetch(url, { headers: getAuthHeaders() })
            .then((res) => res.json())
            .then((data) => setPrograms(Array.isArray(data.programs) ? data.programs : []))
            .catch(console.error);
    }, [departmentId]);

    useEffect(() => {
        if (!data.programId) {
            setSemesters([]);
            return;
        }
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${data.programId}`, { headers: getAuthHeaders() })
            .then((res) => res.json())
            .then((resData) => setSemesters(Array.isArray(resData.semesters) ? resData.semesters : []))
            .catch(console.error);
    }, [data.programId]);

    useEffect(() => {
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, { headers: getAuthHeaders() })
            .then((res) => res.json())
            .then((resData) => {
                const list = Array.isArray(resData) ? resData : (resData.classrooms || []);
                setAllClassrooms(list);
            })
            .catch(console.error);
    }, []);

    const handleChange = (updates: Partial<typeof data>) => {
        onChange({ ...data, ...updates });
    };

    const selectCls = "w-full bg-white border border-gray-200 text-gray-800 py-2.5 px-4 rounded-xl shadow-sm hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 font-medium transition-all font-sans";
    const disabledSelectCls = `${selectCls} disabled:opacity-50 disabled:bg-gray-50`;

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 text-indigo-700 font-semibold mb-3">
                <Filter size={18} />
                <span className="text-sm">Filter Routine</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
                {/* Program */}
                <select
                    className={selectCls}
                    value={data.programId}
                    onChange={(e) => handleChange({ programId: e.target.value, batchId: "", semesterId: "" })}
                >
                    <option value="">Program</option>
                    {programs.map((p) => (
                        <option key={p.id} value={p.id}>{p.program_code}</option>
                    ))}
                </select>

                {/* Batch */}
                <select
                    className={disabledSelectCls}
                    value={data.batchId}
                    onChange={(e) => handleChange({ batchId: e.target.value, semesterId: "" })}
                    disabled={!data.programId}
                >
                    <option value="">Batch</option>
                    {Array.from(new Set(semesters
                        .filter((s) => s.program_id === data.programId)
                        .map(s => s.academic_year)
                        .filter(Boolean)
                    )).sort((a: any, b: any) => String(b).localeCompare(String(a))).map(b => (
                        <option key={b as string} value={b as string}>Batch {b as string}</option>
                    ))}
                </select>

                {/* Semester */}
                <select
                    className={disabledSelectCls}
                    value={data.semesterId}
                    onChange={(e) => handleChange({ semesterId: e.target.value })}
                    disabled={!data.batchId}
                >
                    <option value="">Semester</option>
                    {semesters
                        .filter((s) => s.program_id === data.programId && s.academic_year === data.batchId)
                        .map((s) => (
                            <option key={s.id} value={s.id}>Semester {s.semester_number}</option>
                        ))}
                </select>

                {/* Shift */}
                <select
                    className={selectCls}
                    value={data.shift}
                    onChange={(e) => handleChange({ shift: e.target.value })}
                >
                    <option value="">Shift</option>
                    <option value="MORNING">Morning</option>
                    <option value="DAY">Day</option>
                </select>

                {/* Block */}
                <select
                    className={selectCls}
                    value={data.block}
                    onChange={(e) => handleChange({ block: e.target.value, classroomId: "" })}
                >
                    <option value="">Block</option>
                    {blocks.map((b) => (
                        <option key={b} value={b}>{b}</option>
                    ))}
                </select>

                {/* Classroom */}
                <select
                    className={disabledSelectCls}
                    value={data.classroomId}
                    onChange={(e) => {
                        const selected = filteredClassrooms.find((c: any) => c.id === e.target.value);
                        handleChange({ classroomId: e.target.value, classroomName: selected?.room_number || "" });
                    }}
                    disabled={!data.block}
                >
                    <option value="">Room</option>
                    {filteredClassrooms.map((c: any) => (
                        <option key={c.id} value={c.id}>Room {c.room_number}</option>
                    ))}
                </select>
            </div>
        </div>
    );
}
