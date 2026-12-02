"use client";
import { useEffect, useState } from "react";
import StudentRoutineViewer from "@/components/dashboard_view/student/StudentRoutineViewer";
import { getAuthHeaders } from "@/lib/auth";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

export default function StudentRoutinePage() {
    const [semesterId, setSemesterId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/dashboard`, {
            headers: getAuthHeaders(),
        })
            .then((r) => r.json())
            .then((data) => {
                setSemesterId(data?.student?.semester_id ?? null);
            })
            .catch(() => setSemesterId(null))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="min-h-screen bg-slate-50">
            <div className="bg-white border-b border-gray-100 px-4 sm:px-6 lg:px-8 py-3 shadow-sm">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/student" className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-blue-600 transition-colors">
                        <ArrowLeft size={16} />
                        Dashboard
                    </Link>
                    <span className="text-gray-300">/</span>
                    <span className="text-sm font-semibold text-gray-800">My Routine</span>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-24">
                    <Loader2 size={32} className="text-indigo-500 animate-spin" />
                </div>
            ) : !semesterId ? (
                <div className="flex items-center justify-center py-24">
                    <p className="text-gray-500">Could not load your semester. Please go back and try again.</p>
                </div>
            ) : (
                /* Render inline (not as a modal) — full page version */
                <RoutinePageContent semesterId={semesterId} />
            )}
        </div>
    );
}

function RoutinePageContent({ semesterId }: { semesterId: string }) {
    /* We reuse StudentRoutineViewer but render it as full-page (no overlay) */
    const [show, setShow] = useState(true);

    if (!show) {
        /* Redirect back if closed */
        if (typeof window !== "undefined") window.location.href = "/dashboard/student";
        return null;
    }

    return (
        <div className="relative">
            {/* Inline variant: remove the fixed overlay wrapper */}
            <style>{`
                /* Override the modal overlay so it fills the page instead */
                .routine-page-wrap > div:first-child {
                    position: static !important;
                    background: transparent !important;
                    backdrop-filter: none !important;
                    padding: 0 !important;
                }
                .routine-page-wrap > div:first-child > div {
                    max-height: none !important;
                    border-radius: 0 !important;
                    box-shadow: none !important;
                }
            `}</style>
            <div className="routine-page-wrap">
                <StudentRoutineViewer
                    semesterId={semesterId}
                    onClose={() => setShow(false)}
                    initialMode="week"
                />
            </div>
        </div>
    );
}
