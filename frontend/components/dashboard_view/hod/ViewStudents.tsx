// components/dashboard_view/hod/ViewStudents.tsx
"use client";

import { useState, useEffect } from "react";
import { getAuthHeaders } from "@/lib/auth";
import { UserCog, Check } from "lucide-react";

interface Student {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  roll_no: string;
  role: string;
  program_name: string;
  batch: string;
  semester_number: number;
}

const ViewStudents = ({ deptId }: { deptId: string }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [pendingChanges, setPendingChanges] = useState<Record<string, string>>({});

  const fetchStudents = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/users/students`, {
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        setStudents(data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleRoleChange = (studentId: string, newRole: string) => {
    setPendingChanges(prev => ({ ...prev, [studentId]: newRole }));
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      for (const [userId, role] of Object.entries(pendingChanges)) {
        await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/users/assign-role`, {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({ user_id: userId, role })
        });
      }
      alert("Roles updated successfully!");
      setPendingChanges({});
      fetchStudents();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-800">Department Students</h2>
        {Object.keys(pendingChanges).length > 0 && (
          <button 
            onClick={handleConfirm}
            className="bg-green-600 text-white px-6 py-2 rounded-xl font-bold shadow-md hover:bg-green-700 transition-all flex items-center gap-2"
          >
            <Check size={20} />
            Confirm Changes
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 text-gray-600 uppercase text-xs font-semibold">
              <tr>
                <th className="px-6 py-4">Roll No</th>
                <th className="px-6 py-4">Name</th>
                <th className="px-6 py-4">Program</th>
                <th className="px-6 py-4">Semester</th>
                <th className="px-6 py-4">Current Role</th>
                <th className="px-6 py-4">Manage Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-10">Loading students...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-10 text-gray-500 italic">No students found in your department.</td></tr>
              ) : students.map(student => (
                <tr key={student.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 font-mono">{student.roll_no}</td>
                  <td className="px-6 py-4 font-medium text-gray-800">{student.first_name} {student.last_name}</td>
                  <td className="px-6 py-4">{student.program_name}</td>
                  <td className="px-6 py-4">Semester {student.semester_number}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                      student.role === "cr" ? "bg-purple-100 text-purple-700" : 
                      student.role === "vcr" ? "bg-blue-100 text-blue-700" : 
                      "bg-gray-100 text-gray-600"
                    }`}>
                      {student.role.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <select 
                      className="p-1 border rounded-md text-xs"
                      value={pendingChanges[student.id] || student.role}
                      onChange={e => handleRoleChange(student.id, e.target.value)}
                    >
                      <option value="student">Student</option>
                      <option value="cr">CR</option>
                      <option value="vcr">VCR</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ViewStudents;
