"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fetchMe, getCachedMe } from "@/lib/auth";
import { AlertCircle, ArrowLeft } from "lucide-react";

function isPathAllowed(role: string, pathname: string): boolean {
    if (!role) return true;
    const r = role.toUpperCase();
    if (r === "HOD" || r === "DHOD") {
        if (pathname.includes("/dashboard/admin") || pathname.includes("/dashboard/student") || pathname.includes("/dashboard/teacher")) {
            return false;
        }
        if (pathname !== "/dashboard/hod" && pathname.startsWith("/dashboard/hod")) {
            if (typeof localStorage !== "undefined" && localStorage.getItem("hod_view_mode") === "TEACHER") {
                return false;
            }
        }
    } else if (r === "ADMIN") {
        if (pathname.includes("/dashboard/hod") || pathname.includes("/dashboard/student") || pathname.includes("/dashboard/teacher")) {
            return false;
        }
    } else if (r === "TEACHER") {
        if (pathname.includes("/dashboard/admin") || pathname.includes("/dashboard/hod") || pathname.includes("/dashboard/student")) {
            return false;
        }
    } else if (r === "STUDENT" || r === "CR" || r === "VCR") {
        if (pathname.includes("/dashboard/admin") || pathname.includes("/dashboard/hod") || pathname.includes("/dashboard/teacher")) {
            return false;
        }
    }
    return true;
}

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();

    // Seed from cache so the first paint has the answer already (no flicker).
    const cached = typeof window !== "undefined" ? getCachedMe() : null;
    const [denied, setDenied] = useState<boolean>(
        cached?.role ? !isPathAllowed(cached.role, pathname) : false
    );

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const me = await fetchMe();
            if (cancelled) return;
            if (!me) {
                router.replace("/login");
                return;
            }
            setDenied(!isPathAllowed(me.role || "", pathname));
        })();
        return () => { cancelled = true; };
    }, [pathname, router]);

    if (denied) {
        return (
            <div className="min-h-screen bg-linear-to-b from-red-50 to-gray-50 flex items-center justify-center p-4">
                <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-red-100">
                    <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <AlertCircle size={40} className="text-red-500" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-800 mb-2">Access Denied</h1>
                    <p className="text-gray-500 mb-8">
                        You do not have permission to view the requested dashboard area based on your current role.
                    </p>
                    <button
                        onClick={() => router.back()}
                        className="w-full bg-linear-to-r from-red-500 to-red-600 text-white font-bold py-3.5 rounded-xl shadow-lg hover:shadow-xl hover:from-red-600 hover:to-red-700 transition-all flex items-center justify-center gap-2"
                    >
                        <ArrowLeft size={18} />
                        Go Back
                    </button>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
