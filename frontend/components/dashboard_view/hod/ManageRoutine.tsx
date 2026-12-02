// components/dashboard_view/hod/ManageRoutine.tsx
"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { getInitials } from "@/lib/utils/nameFormatter";
import { Plus, Check, AlertCircle } from "lucide-react";

interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; }
interface Subject { id: string; subject_name: string; subject_code: string; }
interface Teacher { id: string; first_name: string; last_name: string; }
interface Classroom { id: string; room_number: string; block: string; }
interface TeacherSubject { id: string; teacher_id: string; subject_id: string; teacher_name: string; subject_name: string; }

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIMES = [
  "07:00", "07:50", "08:40", "09:30", "10:20", "11:10", "12:00", "12:50", "01:40", "02:30", "03:20", "04:10"
];

const EditToggle = ({ isOn, onToggle }: { isOn: boolean, onToggle: () => void }) => {
  return (
    <div className="flex flex-col items-center justify-center bg-white px-2 py-1.5 rounded-full shadow-sm border border-gray-100">
      <button
        onClick={onToggle}
        className="relative flex items-center w-24 h-9 bg-gray-100 rounded-full transition-colors duration-300 focus:outline-none shadow-inner border border-gray-200 px-1"
      >
        <div
          className={`w-11 h-7 rounded-full shadow-md flex items-center justify-center transition-all duration-300 transform ${isOn ? "translate-x-[44px] bg-green-500 text-white" : "translate-x-0 bg-white text-gray-700 font-medium border border-gray-200"
            }`}
        >
          <span className={`absolute transition-opacity duration-300 text-[11px] font-bold tracking-wider ${isOn ? 'opacity-100' : 'opacity-0'}`}>
            EDIT
          </span>
          <span className={`absolute transition-opacity duration-300 text-[11px] font-bold tracking-wider ${isOn ? 'opacity-0' : 'opacity-100'}`}>
            VIEW
          </span>
        </div>
      </button>
    </div>
  );
};

const ManageRoutine = ({ deptId }: { deptId: string }) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [selections, setSelections] = useState({
    program: "",
    batch: "",
    semester: "",
    shift: "",
    block: "",
    classroom: ""
  });

  const [data, setData] = useState({
    programs: [] as Program[],
    semesters: [] as Semester[],
    batches: [] as string[],
    classrooms: [] as Classroom[],
    blocks: [] as string[],
    teacherSubjects: [] as TeacherSubject[],
    routineSlots: [] as any[]
  });

  const [routineId, setRoutineId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ day: number, startTimeIdx: number } | null>(null);

  useEffect(() => {
    const fetchInit = async () => {
      const pRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${deptId}`, { headers: getAuthHeaders() });
      if (pRes.ok) {
        const pData = await pRes.json();
        setData(prev => ({ ...prev, programs: pData.programs || [] }));
      }
      const cRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/classrooms`, { headers: getAuthHeaders() });
      if (cRes.ok) {
        const cData = await cRes.json();
        const rooms = cData.classrooms || [];
        const blocks = Array.from(new Set(rooms.map((r: any) => r.block))) as string[];
        setData(prev => ({ ...prev, classrooms: rooms, blocks }));
      }
    };
    fetchInit();
  }, [deptId]);

  useEffect(() => {
    if (selections.program) {
      const fetchSems = async () => {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/semesters?program_id=${selections.program}`, { headers: getAuthHeaders() });
        if (res.ok) {
          const sData = await res.json();
          const sems = sData.semesters || [];
          const batches = Array.from(new Set(sems.map((s: any) => s.academic_year))) as string[];
          setData(prev => ({ ...prev, semesters: sems, batches }));
        }
      };
      fetchSems();
    }
  }, [selections.program]);

  const canShowRoutine = !!(selections.program && selections.batch && selections.semester && selections.shift && selections.block && selections.classroom);

  useEffect(() => {
    if (canShowRoutine) {
      const fetchTS = async () => {
        try {
          const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/admin/subject-teachers`, { headers: getAuthHeaders() });
          if (res.ok) {
            const tsData = await res.json();
            const mapped = (tsData.teachers || []).map((t: any) => ({
              id: t.teacher_subject_id,
              teacher_id: t.teacher_id,
              subject_id: t.subject_id,
              teacher_name: [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" "),
              subject_name: t.subject_name
            }));
            setData(prev => ({ ...prev, teacherSubjects: mapped }));
          }
        } catch (err) { console.error(err); }
      };
      fetchTS();
    }
  }, [canShowRoutine]);

  const handleAddSlot = (teacherSubjectId: string) => {
    if (!modal) return;
    const ts = data.teacherSubjects.find(t => t.id === teacherSubjectId);
    if (!ts) return;

    const newSlot = {
      day: modal.day,
      startTimeIdx: modal.startTimeIdx,
      startTime: TIMES[modal.startTimeIdx],
      endTime: TIMES[modal.startTimeIdx + 1],
      teacherSubjectId,
      teacherName: ts.teacher_name,
      subjectName: ts.subject_name
    };

    setData(prev => ({
      ...prev,
      routineSlots: [...prev.routineSlots, newSlot]
    }));
    setModal(null);
  };

  const getSlot = (day: number, timeIdx: number) => {
    return data.routineSlots.find(s => s.day === day && s.startTimeIdx === timeIdx);
  };

  const handleConfirm = async () => {
    // 1. Get or Create Routine ID
    let currentRoutineId = routineId;
    if (!currentRoutineId) {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ semester_id: selections.semester, shift: selections.shift })
        });
        const rData = await res.json();
        if (res.ok) {
          currentRoutineId = rData.id;
          setRoutineId(rData.id);
        } else {
          alert(rData.error);
          return;
        }
      } catch (err) { console.error(err); return; }
    }

    // 2. Submit Slots
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines/confirm`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          routine_id: currentRoutineId,
          slots: data.routineSlots.map(s => ({
            routine_id: currentRoutineId,
            day_of_week: s.day,
            start_time: s.startTime,
            end_time: s.endTime,
            teacher_subject_id: s.teacherSubjectId,
            classroom_id: selections.classroom,
            is_permanent: true
          }))
        })
      });
      if (res.ok) {
        alert("Routine confirmed successfully!");
      } else {
        const errData = await res.json();
        alert(errData.error || "Conflict detected");
      }
    } catch (err) { console.error(err); }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <h2 className="text-xl font-bold text-gray-800">Routine Selection</h2>
          <EditToggle isOn={isEditMode} onToggle={() => setIsEditMode(!isEditMode)} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <select
            className="p-2 border rounded-xl"
            value={selections.program}
            onChange={e => setSelections({ ...selections, program: e.target.value, batch: "", semester: "" })}
          >
            <option value="">Select Program</option>
            {data.programs.map(p => <option key={p.id} value={p.id}>{p.program_code}</option>)}
          </select>
          <select
            className="p-2 border rounded-xl"
            disabled={!selections.program}
            value={selections.batch}
            onChange={e => setSelections({ ...selections, batch: e.target.value, semester: "" })}
          >
            <option value="">Select Batch</option>
            {data.batches.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <select
            className="p-2 border rounded-xl"
            disabled={!selections.batch}
            value={selections.semester}
            onChange={e => setSelections({ ...selections, semester: e.target.value })}
          >
            <option value="">Select Semester</option>
            {data.semesters.filter(s => s.academic_year === selections.batch).map(s => (
              <option key={s.id} value={s.id}>Semester {s.semester_number}</option>
            ))}
          </select>
          <select
            className="p-2 border rounded-xl"
            value={selections.shift}
            onChange={e => setSelections({ ...selections, shift: e.target.value })}
          >
            <option value="">Select Shift</option>
            <option value="Morning">Morning</option>
            <option value="Day">Day</option>
          </select>
          <select
            className="p-2 border rounded-xl"
            value={selections.block}
            onChange={e => setSelections({ ...selections, block: e.target.value, classroom: "" })}
          >
            <option value="">Select Block</option>
            {data.blocks.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
          <select
            className="p-2 border rounded-xl"
            disabled={!selections.block}
            value={selections.classroom}
            onChange={e => setSelections({ ...selections, classroom: e.target.value })}
          >
            <option value="">Select Classroom</option>
            {data.classrooms.filter(c => c.block === selections.block).map(c => (
              <option key={c.id} value={c.id}>{c.room_number}</option>
            ))}
          </select>
        </div>
      </div>

      {canShowRoutine && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 overflow-x-auto relative">
          <table className="w-full border-collapse min-w-[800px]">
            <thead>
              <tr>
                <th className="border p-2 bg-gray-50">Time / Day</th>
                {DAYS.map(d => <th key={d} className="border p-2 bg-gray-50">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {TIMES.slice(0, -1).map((t, idx) => (
                <tr key={t}>
                  <td className="border p-2 font-mono text-xs whitespace-nowrap bg-gray-50">{t} - {TIMES[idx + 1]}</td>
                  {DAYS.map((d, dIdx) => {
                    const slot = getSlot(dIdx + 1, idx);
                    return (
                      <td key={d} className="border p-1 text-center h-20 min-w-[120px] relative">
                        {slot ? (
                          <div className="bg-blue-100 text-blue-800 p-2 rounded-lg text-xs font-bold h-full flex flex-col justify-center">
                            <div>{slot.subjectName}</div>
                            <div className="text-[10px] opacity-70 mt-1">{getInitials(slot.teacherName)}</div>
                          </div>
                        ) : isEditMode ? (
                          <button
                            onClick={() => setModal({ day: dIdx + 1, startTimeIdx: idx })}
                            className="text-blue-400 hover:text-blue-600 p-2 rounded-full hover:bg-blue-50 transition-colors"
                          >
                            <Plus size={18} />
                          </button>
                        ) : (
                          <span className="text-gray-300 select-none">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {modal && (
            <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in duration-200">
                <h3 className="text-xl font-bold mb-4">Add Subject</h3>
                <p className="text-sm text-gray-500 mb-6">
                  {DAYS[modal.day - 1]} at {TIMES[modal.startTimeIdx]} - {TIMES[modal.startTimeIdx + 1]}
                </p>
                <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                  {data.teacherSubjects.map(ts => (
                    <button
                      key={ts.id}
                      onClick={() => handleAddSlot(ts.id)}
                      className="w-full text-left p-3 rounded-xl border border-gray-100 hover:border-blue-300 hover:bg-blue-50 transition-all flex justify-between items-center group"
                    >
                      <div>
                        <div className="font-bold text-gray-800">{ts.subject_name}</div>
                        <div className="text-xs text-gray-500">{ts.teacher_name}</div>
                      </div>
                      <Plus size={16} className="text-blue-400 group-hover:text-blue-600" />
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setModal(null)}
                  className="mt-6 w-full p-3 bg-gray-100 rounded-xl font-bold text-gray-600 hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {isEditMode && (
            <div className="mt-8 flex justify-center">
              <button
                onClick={handleConfirm}
                className="bg-green-600 text-white px-12 py-3 rounded-2xl font-bold shadow-lg hover:bg-green-700 transition-all flex items-center gap-2"
              >
                <Check size={20} />
                Confirm Routine
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ManageRoutine;
