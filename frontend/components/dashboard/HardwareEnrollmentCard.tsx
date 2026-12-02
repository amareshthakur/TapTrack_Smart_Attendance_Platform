"use client";

import { useState, useEffect } from "react";
import { Fingerprint, Wifi, CheckCircle2, Edit2, Loader2 } from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";
import FingerprintEnrollmentModal from "./FingerprintEnrollmentModal";

interface EnrollmentStatus {
  fingerprint_enrolled: boolean;
  rfid_uid?: string;
  fingerprint_id?: string;
  first_name: string;
  last_name: string;
  message: string;
}

export default function HardwareEnrollmentCard() {
  const [status, setStatus] = useState<EnrollmentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFingerprintModal, setShowFingerprintModal] = useState(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/enrollment-status`,
        { headers: getAuthHeaders() }
      );
      if (res.ok) setStatus(await res.json());
    } catch { }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchStatus(); }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-6">
      <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
    </div>
  );

  if (!status) return null;

  const rfidDone = Boolean(status.rfid_uid);
  const fpDone = status.fingerprint_enrolled;

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-700">Device Setup</h2>
          <button
            onClick={fetchStatus}
            className="text-xs text-gray-400 hover:text-gray-600 transition"
          >
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-100">
          {/* RFID */}
          <div className="px-5 py-4 flex items-center gap-4">
            <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
              <Wifi className="w-4 h-4 text-blue-500" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-800">RFID Card</p>
              {rfidDone ? (
                <p className="text-xs text-green-600 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={12} /> {status.rfid_uid}
                </p>
              ) : (
                <p className="text-xs text-gray-400 mt-0.5">Not assigned — contact admin</p>
              )}
            </div>
          </div>

          {/* Fingerprint */}
          <div className="px-5 py-4 flex items-center gap-4">
            <div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center shrink-0">
              <Fingerprint className="w-4 h-4 text-purple-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-800">Fingerprint</p>
              {fpDone ? (
                <p className="text-xs text-green-600 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={12} /> Enrolled
                </p>
              ) : rfidDone ? (
                <button
                  onClick={() => setShowFingerprintModal(true)}
                  className="mt-1 flex items-center gap-1.5 text-xs font-medium text-purple-600 hover:text-purple-800 transition"
                >
                  <Edit2 size={11} /> Enroll now
                </button>
              ) : (
                <p className="text-xs text-gray-400 mt-0.5">Requires RFID first</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <FingerprintEnrollmentModal
        isOpen={showFingerprintModal}
        onClose={() => setShowFingerprintModal(false)}
        onSuccess={fetchStatus}
      />
    </>
  );
}
