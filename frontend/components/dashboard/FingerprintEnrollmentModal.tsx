"use client";

import { useState, useEffect } from "react";
import { Fingerprint, X, Loader2, CheckCircle, AlertCircle, Camera } from "lucide-react";
import { getAuthHeaders } from "@/lib/auth";

interface FingerprintEnrollmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EnrollmentStatus {
  fingerprint_enrolled: boolean;
  rfid_uid?: string;
  first_name: string;
  last_name: string;
  message: string;
}

export default function FingerprintEnrollmentModal({
  isOpen,
  onClose,
  onSuccess,
}: FingerprintEnrollmentModalProps) {
  const [status, setStatus] = useState<EnrollmentStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [fingerprintID, setFingerprintID] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Fetch current enrollment status
  const fetchEnrollmentStatus = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/enrollment-status`,
        {
          headers: getAuthHeaders(),
        }
      );
      if (response.ok) {
        const data = await response.json();
        setStatus(data);
        setMessage(null);
      } else {
        setMessage({ type: "error", text: "Failed to fetch enrollment status" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Error fetching status" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchEnrollmentStatus();
      setFingerprintID("");
    }
  }, [isOpen]);

  // Enroll fingerprint
  const handleEnrollFingerprint = async () => {
    if (!fingerprintID.trim()) {
      setMessage({ type: "error", text: "Please enter a fingerprint ID" });
      return;
    }

    setEnrolling(true);
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/api/hardware/fingerprint/enroll`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            fingerprint_id: fingerprintID.trim(),
          }),
        }
      );

      if (response.ok) {
        setMessage({
          type: "success",
          text: "Fingerprint successfully enrolled!",
        });
        setFingerprintID("");
        // Refresh status
        setTimeout(() => {
          fetchEnrollmentStatus();
          onSuccess?.();
        }, 1500);
      } else {
        const error = await response.json();
        setMessage({ type: "error", text: error.error || "Failed to enroll fingerprint" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "Error enrolling fingerprint" });
    } finally {
      setEnrolling(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Fingerprint className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Enroll Fingerprint</h2>
              <p className="text-purple-100 text-sm">Backup attendance method</p>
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
          {/* Loading State */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-8">
              <Loader2 className="w-8 h-8 text-purple-600 animate-spin mb-3" />
              <p className="text-gray-600 text-sm">Checking enrollment status...</p>
            </div>
          ) : (
            <>
              {/* Status Message */}
              {status && (
                <div
                  className={`p-4 rounded-lg flex items-start gap-3 ${
                    status.fingerprint_enrolled
                      ? "bg-green-50 border border-green-200"
                      : "bg-blue-50 border border-blue-200"
                  }`}
                >
                  {status.fingerprint_enrolled ? (
                    <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  )}
                  <span
                    className={`text-sm font-medium ${
                      status.fingerprint_enrolled ? "text-green-800" : "text-blue-800"
                    }`}
                  >
                    {status.message}
                  </span>
                </div>
              )}

              {/* Error/Success Messages */}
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

              {/* If not enrolled, show enrollment form */}
              {status && !status.fingerprint_enrolled && (
                <>
                  {/* Info Box */}
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 text-sm mb-2 flex items-center gap-2">
                      <Camera className="w-4 h-4" />
                      How to Enroll:
                    </h3>
                    <ol className="text-xs text-gray-700 space-y-1 list-decimal list-inside">
                      <li>Go to the attendance device</li>
                      <li>Scan your RFID card ({status.rfid_uid})</li>
                      <li>Follow device instructions to scan fingerprint</li>
                      <li>The device will provide a fingerprint ID</li>
                      <li>Enter that ID below to complete enrollment</li>
                    </ol>
                  </div>

                  {/* Fingerprint ID Input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Fingerprint ID
                    </label>
                    <input
                      type="text"
                      placeholder="Enter fingerprint ID from device"
                      value={fingerprintID}
                      onChange={(e) => setFingerprintID(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      The device will display this after you scan your fingerprint
                    </p>
                  </div>
                </>
              )}

              {/* If enrolled, show success state */}
              {status && status.fingerprint_enrolled && (
                <div className="py-4 text-center">
                  <div className="w-16 h-16 bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <p className="text-gray-900 font-semibold mb-1">Fingerprint Enrolled</p>
                  <p className="text-gray-500 text-sm">
                    You can now use either your RFID or fingerprint for attendance
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        {!loading && status && !status.fingerprint_enrolled && (
          <div className="bg-gray-50 border-t border-gray-200 px-6 py-4 flex gap-3 justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 transition"
            >
              Close
            </button>
            <button
              onClick={handleEnrollFingerprint}
              disabled={!fingerprintID.trim() || enrolling}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 text-white font-medium hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center gap-2"
            >
              {enrolling ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Enrolling...
                </>
              ) : (
                <>
                  <Fingerprint className="w-4 h-4" />
                  Enroll
                </>
              )}
            </button>
          </div>
        )}

        {/* Close Button for Enrolled State */}
        {!loading && status && status.fingerprint_enrolled && (
          <div className="bg-gray-50 border-t border-gray-200 px-6 py-4 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-600 to-emerald-600 text-white font-medium hover:shadow-lg transition"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
