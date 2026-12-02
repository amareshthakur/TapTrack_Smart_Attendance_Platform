"use client";

import { useState, useEffect } from "react";
import { Wifi, X, Loader2, CheckCircle, AlertCircle, Plus, Edit2 } from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";
import EditRFIDModal from "./EditRFIDModal";

interface Student {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  roll_no: string;
  rfid_uid?: string;
}

interface RFIDAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function RFIDAssignmentModal({ isOpen, onClose }: RFIDAssignmentModalProps) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [rfidInput, setRfidInput] = useState("");
  const [assigningRFID, setAssigningRFID] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [assignMode, setAssignMode] = useState<"assign" | "edit">("assign");

  // Fetch all students
  const fetchStudents = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/students`, {
        headers: getAuthHeaders(),
      });
      if (response.ok) {
        const data = await response.json();
        const allStudents = data.data || [];
        setStudents(allStudents);
        if (allStudents.length === 0) {
          setMessage({ type: "info", text: "No students found!" });
        }
      } else {
        setMessage({ type: "error", text: "Failed to fetch students" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Error fetching students" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStudents();
      setSelectedStudentId(null);
      setRfidInput("");
      setMessage(null);
      setAssignMode("assign");
    }
  }, [isOpen]);

  // Filter students based on search term and mode
  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      student.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.roll_no.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.email.toLowerCase().includes(searchTerm.toLowerCase());

    if (assignMode === "assign") {
      return matchesSearch && !student.rfid_uid;
    } else {
      return matchesSearch && student.rfid_uid;
    }
  });

  // Assign RFID to selected student
  const handleAssignRFID = async () => {
    if (!selectedStudentId || !rfidInput.trim()) {
      setMessage({ type: "error", text: "Please select a student and enter RFID" });
      return;
    }

    setAssigningRFID(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/rfid/assign`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            student_id: selectedStudentId,
            rfid_uid: rfidInput.trim(),
          }),
        }
      );

      if (response.ok) {
        setMessage({
          type: "success",
          text: `RFID ${rfidInput} successfully assigned to the student`,
        });
        // Remove the student from the list or update them
        setStudents(students.map((s) => 
          s.id === selectedStudentId 
            ? { ...s, rfid_uid: rfidInput.trim() } 
            : s
        ));
        setSelectedStudentId(null);
        setRfidInput("");
        // Auto-close after 2 seconds
        setTimeout(() => onClose(), 2000);
      } else {
        const error = await response.json();
        setMessage({ type: "error", text: error.error || "Failed to assign RFID" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Error assigning RFID" });
    } finally {
      setAssigningRFID(false);
    }
  };

  const handleEditClick = (student: Student) => {
    setEditingStudent(student);
    setShowEditModal(true);
  };

  const handleEditSuccess = () => {
    fetchStudents();
    setSelectedStudentId(null);
  };

  if (!isOpen) return null;

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="sticky top-0 bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-white/20 p-2 rounded-lg">
                <Wifi className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {assignMode === "assign" ? "Assign RFID Code" : "Edit RFID Code"}
                </h2>
                <p className="text-blue-100 text-sm">
                  {assignMode === "assign" 
                    ? "Assign unique RFID codes to students" 
                    : "Edit or correct assigned RFID codes"}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-4">
            {/* Mode Selector */}
            <div className="flex gap-2 border-b">
              <button
                onClick={() => {
                  setAssignMode("assign");
                  setSelectedStudentId(null);
                  setRfidInput("");
                  setMessage(null);
                }}
                className={`px-4 py-2 font-medium border-b-2 transition ${
                  assignMode === "assign"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                <Plus className="w-4 h-4 inline mr-2" />
                Assign New
              </button>
              <button
                onClick={() => {
                  setAssignMode("edit");
                  setSelectedStudentId(null);
                  setRfidInput("");
                  setMessage(null);
                }}
                className={`px-4 py-2 font-medium border-b-2 transition ${
                  assignMode === "edit"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                <Edit2 className="w-4 h-4 inline mr-2" />
                Edit Existing
              </button>
            </div>

            {/* Message */}
            {message && (
              <div
                className={`p-4 rounded-lg flex items-start gap-3 ${
                  message.type === "success"
                    ? "bg-green-50 border border-green-200"
                    : message.type === "error"
                    ? "bg-red-50 border border-red-200"
                    : "bg-blue-50 border border-blue-200"
                }`}
              >
                {message.type === "success" ? (
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                )}
                <span
                  className={`text-sm font-medium ${
                    message.type === "success"
                      ? "text-green-800"
                      : message.type === "error"
                      ? "text-red-800"
                      : "text-blue-800"
                  }`}
                >
                  {message.text}
                </span>
              </div>
            )}

            {/* Search Students */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Search Student
              </label>
              <input
                type="text"
                placeholder="Enter name, email, or roll no..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Students List */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Select Student
              </label>
              <div className="border border-gray-300 rounded-lg max-h-60 overflow-y-auto">
                {loading ? (
                  <div className="p-8 flex flex-col items-center justify-center">
                    <Loader2 className="w-6 h-6 text-blue-600 animate-spin mb-2" />
                    <p className="text-gray-600 text-sm">Loading students...</p>
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-gray-600 text-sm">
                      {assignMode === "assign"
                        ? "All students have RFID assigned!"
                        : "No students with RFID found"}
                    </p>
                  </div>
                ) : (
                  filteredStudents.map((student) => (
                    <div key={student.id} className="border-b last:border-b-0">
                      <button
                        onClick={() => setSelectedStudentId(student.id)}
                        className={`w-full p-3 text-left hover:bg-gray-50 transition ${
                          selectedStudentId === student.id ? "bg-blue-50 border-l-4 border-l-blue-600" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium text-gray-900">
                              {student.first_name} {student.last_name}
                            </p>
                            <p className="text-xs text-gray-500">
                              {student.roll_no} • {student.email}
                            </p>
                            {student.rfid_uid && (
                              <p className="text-xs text-blue-600 mt-1">
                                Current RFID: <span className="font-mono">{student.rfid_uid}</span>
                              </p>
                            )}
                          </div>
                          {selectedStudentId === student.id && (
                            <div className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0">
                              <div className="w-2 h-2 rounded-full bg-white" />
                            </div>
                          )}
                        </div>
                      </button>
                      {assignMode === "edit" && student.rfid_uid && (
                        <button
                          onClick={() => handleEditClick(student)}
                          className="w-full px-4 py-2 text-left text-sm bg-blue-50 text-blue-700 hover:bg-blue-100 transition flex items-center gap-2 border-t border-blue-200"
                        >
                          <Edit2 className="w-4 h-4" />
                          Quick Edit
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* RFID Input - Only for Assign Mode */}
            {assignMode === "assign" && selectedStudentId && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  RFID UID Code
                </label>
                <input
                  type="text"
                  placeholder="Enter RFID code (e.g., 04A1B2C3)"
                  value={rfidInput}
                  onChange={(e) => setRfidInput(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
                <p className="text-xs text-gray-500 mt-1">
                  This is typically displayed on the RFID card or read from the RFID scanner
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex gap-3 justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 transition"
            >
              Cancel
            </button>
            {assignMode === "assign" && (
              <button
                onClick={handleAssignRFID}
                disabled={!selectedStudentId || !rfidInput.trim() || assigningRFID}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
              >
                {assigningRFID ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Assigning...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Assign RFID
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Edit RFID Modal */}
      {editingStudent && (
        <EditRFIDModal
          isOpen={showEditModal}
          onClose={() => {
            setShowEditModal(false);
            setEditingStudent(null);
          }}
          studentId={editingStudent.id}
          currentRFID={editingStudent.rfid_uid || ""}
          studentName={`${editingStudent.first_name} ${editingStudent.last_name}`}
          onSuccess={handleEditSuccess}
        />
      )}
    </>
  );
}
