'use client';

import { useState } from 'react';
import { getAuthHeaders } from '@/lib/auth';
import { toast } from 'sonner';
import { X, Loader2 } from 'lucide-react';

interface EditRFIDModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  currentRFID: string;
  studentName: string;
  onSuccess: () => void;
}

export default function EditRFIDModal({
  isOpen,
  onClose,
  studentId,
  currentRFID,
  studentName,
  onSuccess,
}: EditRFIDModalProps) {
  const [newRFID, setNewRFID] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEditRFID = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newRFID.trim()) {
      toast.error('Please enter a new RFID code');
      return;
    }

    if (newRFID === currentRFID) {
      toast.error('New RFID code is the same as current code');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/rfid/edit`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
          },
          body: JSON.stringify({
            student_id: studentId,
            new_rfid_uid: newRFID.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        toast.error(data.error || 'Failed to update RFID code');
        return;
      }

      toast.success(`RFID updated successfully for ${studentName}`);
      setNewRFID('');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error updating RFID:', error);
      toast.error('Failed to update RFID code');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-gray-900">Edit RFID Code</h2>
          <button
            onClick={onClose}
            disabled={loading}
            className="text-gray-500 hover:text-gray-700 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mb-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-gray-600">
            <span className="font-semibold">Student:</span> {studentName}
          </p>
          <p className="text-sm text-gray-600 mt-1">
            <span className="font-semibold">Current RFID:</span> {currentRFID || 'Not assigned'}
          </p>
        </div>

        <form onSubmit={handleEditRFID}>
          <div className="mb-4">
            <label htmlFor="newRFID" className="block text-sm font-medium text-gray-700 mb-2">
              New RFID Code
            </label>
            <input
              type="text"
              id="newRFID"
              value={newRFID}
              onChange={(e) => setNewRFID(e.target.value)}
              placeholder="Enter new RFID code"
              disabled={loading}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
              autoFocus
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center gap-2"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Update RFID
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
