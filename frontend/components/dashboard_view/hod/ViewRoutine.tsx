// components/dashboard_view/hod/ViewRoutine.tsx
"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { Filter, Eye } from "lucide-react";

interface Program { id: string; program_name: string; program_code: string; }
interface Semester { id: string; semester_number: number; academic_year: string; }

const ViewRoutine = ({ deptId }: { deptId: string }) => {
  const [routines, setRoutines] = useState<any[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selectedRoutine, setSelectedRoutine] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchInit = async () => {
      try {
        const pRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/programs?dept_id=${deptId}`, { headers: getAuthHeaders() });
        if (pRes.ok) {
          const pData = await pRes.json();
          setPrograms(pData.programs || []);
        }

        const rRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/routines`, { headers: getAuthHeaders() });
        if (rRes.ok) {
          const rData = await rRes.json();
          // Filter routines by programs of this department (Backend already does this if HOD)
          setRoutines(rData.routines || []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchInit();
  }, [deptId]);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h2 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
          <Filter size={20} className="text-blue-600" />
          Select Routine to View
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {routines.map(r => (
            <button
              key={r.id}
              onClick={() => setSelectedRoutine(r.id)}
              className={`p-4 rounded-xl border text-left transition-all ${
                selectedRoutine === r.id ? "bg-blue-50 border-blue-200 ring-2 ring-blue-100" : "bg-white border-gray-100 hover:border-blue-200"
              }`}
            >
              <div className="font-bold text-gray-800">{r.program_name}</div>
              <div className="text-sm text-gray-500">Semester {r.semester_number} | {r.shift}</div>
            </button>
          ))}
          {routines.length === 0 && !loading && <p className="text-gray-500 italic">No routines found.</p>}
        </div>
      </div>

      {selectedRoutine && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
           <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
            <Eye size={18} className="text-blue-600" />
            Routine Table
          </h3>
          <p className="text-center py-10 text-gray-400 italic">Routine details display logic (similar to Manage Routine but read-only) goes here.</p>
        </div>
      )}
    </div>
  );
};

export default ViewRoutine;
