"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import DashboardHeader from "./DashboardHeader";
import { getAuthHeaders, fetchMe } from "@/lib/auth";
import { Calendar, Users, BookOpen, GraduationCap, Package, Building2, User, UserPlus, BookMarked, Shield, X } from "lucide-react";

const HODToggle = ({ isHOD, onToggle }: { isHOD: boolean, onToggle: () => void }) => {
    return (
        <button
            onClick={onToggle}
            className="relative flex items-center w-[72px] h-[28px] rounded-full transition-colors duration-400 ease-in-out focus:outline-none pointer-events-auto"
            style={{
                background: isHOD
                    ? 'linear-gradient(90deg, rgba(59,130,246,0.35) 0%, rgba(99,102,241,0.45) 100%)'
                    : 'linear-gradient(90deg, rgba(16,185,129,0.35) 0%, rgba(52,211,153,0.45) 100%)',
                boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.2)',
                border: '1px solid rgba(255,255,255,0.15)',
            }}
            aria-label={isHOD ? "Switch to Teacher view" : "Switch to HOD view"}
        >
            {/* The round circle head */}
            <div
                className="absolute flex items-center justify-center rounded-full shadow-lg transition-all duration-400 ease-in-out"
                style={{
                    width: '36px',
                    height: '36px',
                    top: '50%',
                    transform: `translateY(-50%) translateX(${isHOD ? '38px' : '-2px'})`,
                    background: isHOD
                        ? 'linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)'
                        : 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
                    boxShadow: isHOD
                        ? '0 2px 10px rgba(59,130,246,0.5), 0 0 20px rgba(99,102,241,0.2)'
                        : '0 2px 10px rgba(16,185,129,0.5), 0 0 20px rgba(52,211,153,0.2)',
                    border: '2px solid rgba(255,255,255,0.3)',
                }}
            >
                {isHOD ? (
                    <span className="text-white font-extrabold text-[11px] tracking-tight select-none">HOD</span>
                ) : (
                    <User size={18} className="text-white" strokeWidth={2.5} />
                )}
            </div>
        </button>
    );
};

export default function GlobalHeaderWrapper() {
    const pathname = usePathname();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [name, setName] = useState<string>("");
    const [email, setEmail] = useState<string>("");
    const [roleLabel, setRoleLabel] = useState<string>("User");
    const [identifier, setIdentifier] = useState<string>("—");
    const [branchOrDept, setBranchOrDept] = useState<string>("—");
    const [semester, setSemester] = useState<number | undefined>(undefined);
    const [imageUrl, setImageUrl] = useState<string>("");
    const [userRole, setUserRole] = useState<string>("");
    const [viewMode, setViewMode] = useState<"HOD" | "TEACHER">("HOD");

    // Semester Update State
    const [availableSemesters, setAvailableSemesters] = useState<any[]>([]);
    const [currentSemesterId, setCurrentSemesterId] = useState<string>("");
    const [showUpdateProfileModal, setShowUpdateProfileModal] = useState(false);
    const [semesterUpdating, setSemesterUpdating] = useState(false);
    const [semesterConfirm, setSemesterConfirm] = useState<any | null>(null);

    useEffect(() => {
        const savedMode = localStorage.getItem("hod_view_mode");
        if (savedMode === "TEACHER") {
            setViewMode("TEACHER");
        }
    }, []);

    const toggleViewMode = () => {
        const newMode = viewMode === "HOD" ? "TEACHER" : "HOD";
        setViewMode(newMode);
        localStorage.setItem("hod_view_mode", newMode);
        // Dispatch a storage event so HODDashboard can react without full page reload
        window.dispatchEvent(new StorageEvent("storage", {
            key: "hod_view_mode",
            newValue: newMode,
        }));
    };

    // Determine if it's a student or staff route
    const isStudentRoute = pathname?.startsWith("/dashboard/student");
    const isHODRoute = pathname?.startsWith("/dashboard/hod");
    const isAdminRoute = pathname?.startsWith("/dashboard/admin");
    const isTeacherRoute = pathname?.startsWith("/dashboard/teacher");

    // We only want the hamburger + toggle on the EXACT root dashboard pages
    const pathParts = pathname?.split("/").filter(Boolean) || [];
    const isSubPage = pathParts.length > 2;

    useEffect(() => {
        let isMounted = true;

        const fetchRoleFromMe = async () => {
            const meData = await fetchMe();
            if (meData && isMounted) {
                setUserRole(meData.role || "");
            }
        };

        const fetchDetails = async () => {
            setLoading(true);
            try {
                if (isStudentRoute) {
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/dashboard`, {
                        headers: getAuthHeaders(),
                    });
                    if (res.ok && isMounted) {
                        const data = await res.json();
                        if (data.student) {
                            const fullName = [data.student.first_name, data.student.middle_name, data.student.last_name]
                                .filter(Boolean).join(" ");
                            setName(fullName);
                            setEmail(data.student.email);
                            setRoleLabel("Student");
                            setIdentifier(data.student.roll_no);
                            setBranchOrDept(data.student.program_code);
                            setSemester(data.student.semester_no);
                            setImageUrl(data.student.image_url);
                        }
                    }
                } else {
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/teacher/dashboard`, {
                        headers: getAuthHeaders(),
                    });
                    if (res.ok && isMounted) {
                        const data = await res.json();
                        if (data.teacher) {
                            setName(data.teacher.name || "Admin");
                            setEmail(data.teacher.email || "");
                            setRoleLabel(data.teacher.department || "Administrator");
                            setIdentifier(data.teacher.employee_id || "—");
                            setBranchOrDept(data.teacher.department || "—");
                            setSemester(undefined);
                            setImageUrl(data.teacher.image_url || "");
                        }
                    }
                }
            } catch (err) { }

            // Fetch available semesters for students
            if (isStudentRoute && isMounted) {
                try {
                    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/available-semesters`, {
                        headers: getAuthHeaders(),
                    });
                    if (res.ok) {
                        const data = await res.json();
                        setAvailableSemesters(data.semesters || []);
                        setCurrentSemesterId(data.current_semester_id || "");
                    }
                } catch (err) { }
            }

            if (isMounted) setLoading(false);
        };

        fetchRoleFromMe();
        fetchDetails();

        return () => {
            isMounted = false;
        };
    }, [isStudentRoute]);

    const handleImageUpdate = async (url: string) => {
        try {
            const endpoint = isStudentRoute ? "/v1/api/student/image" : "/v1/api/teacher/image";
            const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${endpoint}`, {
                method: "PUT",
                headers: getAuthHeaders(),
                body: JSON.stringify({ image_url: url }),
            });
            if (res.ok) {
                setImageUrl(url);
            }
        } catch (err) {
            console.error("Failed to update image", err);
        }
    };

    // Use userRole (from /me) or fallback to roleLabel
    // When HOD toggles to Teacher mode, show "Teacher" in the department badge
    const isHOD = userRole.toUpperCase() === "HOD";
    const isDHOD = userRole.toUpperCase() === "DHOD";
    const isHODLike = isHOD || isDHOD;
    const isAdmin = userRole.toUpperCase() === "ADMIN";
    const displayRole = isAdmin
        ? "Administrator"
        : isHODLike
            ? (viewMode === "TEACHER" ? "Teacher" : (isDHOD ? "DHOD" : "HOD"))
            : userRole || roleLabel;

    // Build custom actions based on role and view mode
    let customActions: { label: string; icon: React.ReactNode; onClick: () => void }[] | undefined;

    if (isStudentRoute) {
        customActions = [
            {
                label: "View Class Routine",
                icon: <Calendar size={20} />,
                onClick: () => window.location.href = "/dashboard/student/routines",
            },
            {
                label: "Update Profile",
                icon: <User size={20} />,
                onClick: () => setShowUpdateProfileModal(true),
            }
        ];

        if (userRole && (userRole.toLowerCase() === "cr" || userRole.toLowerCase() === "vcr")) {
            customActions.push({
                label: "Approve Requests",
                icon: <Shield size={20} />,
                onClick: () => router.push("/dashboard/student/cr-requests"),
            });
        }
    } else if (isAdmin && isAdminRoute && !isSubPage) {
        // Admin mode: show all admin management items in the hamburger
        customActions = [
            {
                label: "Manage Students",
                icon: <GraduationCap size={20} />,
                onClick: () => router.push("/dashboard/admin/students"),
            },
            {
                label: "Manage Teachers",
                icon: <Users size={20} />,
                onClick: () => router.push("/dashboard/admin/teachers"),
            },
            {
                label: "Manage Classrooms",
                icon: <Building2 size={20} />,
                onClick: () => router.push("/dashboard/admin/classrooms"),
            },
            {
                label: "Routine",
                icon: <Calendar size={20} />,
                onClick: () => router.push("/dashboard/admin/routines"),
            },
            {
                label: "Assign Subjects",
                icon: <UserPlus size={20} />,
                onClick: () => router.push("/dashboard/admin/assign-subjects"),
            },
            {
                label: "Manage Batch",
                icon: <Package size={20} />,
                onClick: () => router.push("/dashboard/admin/batches"),
            },
            {
                label: "Manage Subjects",
                icon: <BookMarked size={20} />,
                onClick: () => router.push("/dashboard/admin/subjects"),
            },
            {
                label: "Manage HOD / DHOD",
                icon: <Shield size={20} />,
                onClick: () => router.push("/dashboard/admin/manage-roles"),
            },
        ];
    } else if (isHODLike && isHODRoute && !isSubPage) {
        if (viewMode === "HOD") {
            // HOD/DHOD mode: show all management items in the hamburger
            customActions = [
                {
                    label: "Manage Students",
                    icon: <GraduationCap size={20} />,
                    onClick: () => router.push("/dashboard/hod/students"),
                },
                {
                    label: "Manage Teachers",
                    icon: <Users size={20} />,
                    onClick: () => router.push("/dashboard/hod/teachers"),
                },
                {
                    label: "Manage Classrooms",
                    icon: <Building2 size={20} />,
                    onClick: () => router.push("/dashboard/hod/classrooms"),
                },
                {
                    label: "Routine",
                    icon: <Calendar size={20} />,
                    onClick: () => router.push("/dashboard/hod/routines"),
                },
                {
                    label: "Assign Subjects",
                    icon: <UserPlus size={20} />,
                    onClick: () => router.push("/dashboard/hod/assign-subjects"),
                },
                {
                    label: "Manage Batch",
                    icon: <Package size={20} />,
                    onClick: () => router.push("/dashboard/hod/batches"),
                },
                {
                    label: "Manage Subjects",
                    icon: <BookMarked size={20} />,
                    onClick: () => router.push("/dashboard/hod/subjects"),
                },
            ];
        } else {
            // Teacher mode (simulated from HOD dashboard): show teacher-relevant items
            customActions = [
                {
                    label: "Manage Routines",
                    icon: <Calendar size={20} />,
                    onClick: () => router.push("/dashboard/teacher/routines"),
                },
            ];
        }
    } else if (isTeacherRoute && !isSubPage) {
        // Direct Teacher Dashboard
        customActions = [
            {
                label: "Manage Routines",
                icon: <Calendar size={20} />,
                onClick: () => router.push("/dashboard/teacher/routines"),
            },
        ];
    }

    // Build center element: HOD/Teacher toggle (only on root HOD dashboard)
    let centerElement: React.ReactNode | undefined;
    if (isHODLike && isHODRoute && !isSubPage) {
        centerElement = (
            <HODToggle isHOD={viewMode === "HOD"} onToggle={toggleViewMode} />
        );
    }

    return (
        <div className="sticky top-0 z-50 w-full">
            <DashboardHeader
                src={imageUrl}
                alt={name || "user image"}
                name={name || "Loading..."}
                email={email}
                rollNo={identifier}
                semester={semester}
                branch={branchOrDept}
                userRole={displayRole}
                onImageUpdate={handleImageUpdate}
                hideHamburger={isSubPage}
                customActions={customActions}
                centerElement={centerElement}
            />

            {/* UPATE PROFILE MODAL */}
            {showUpdateProfileModal && (
                <div
                    className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all duration-300"
                    onClick={() => setShowUpdateProfileModal(false)}
                >
                    <div
                        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-5 border-b border-gray-100 bg-gray-50/50">
                            <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
                                <GraduationCap size={20} className="text-indigo-600" />
                                Update Profile
                            </h3>
                            <button
                                onClick={() => setShowUpdateProfileModal(false)}
                                className="p-1.5 rounded-lg hover:bg-gray-200 text-gray-500 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Update Semester</label>
                                {availableSemesters.length === 0 ? (
                                    <p className="text-sm text-gray-500">No semesters available for update.</p>
                                ) : (
                                    <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                                        {availableSemesters.map((sem) => {
                                            const isCurrent = sem.id === currentSemesterId;
                                            return (
                                                <button
                                                    key={sem.id}
                                                    onClick={() => {
                                                        if (!isCurrent && sem.is_active) {
                                                            setSemesterConfirm(sem);
                                                            setShowUpdateProfileModal(false);
                                                        }
                                                    }}
                                                    disabled={isCurrent || !sem.is_active}
                                                    className={`w-full px-4 py-3 flex items-center justify-between text-left transition-colors rounded-xl border ${isCurrent
                                                        ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                                                        : sem.is_active
                                                            ? "hover:bg-gray-50 border-gray-200 text-gray-700 cursor-pointer hover:border-indigo-300"
                                                            : "bg-gray-50/50 border-gray-100 text-gray-400 cursor-not-allowed opacity-60"
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${isCurrent
                                                                ? "bg-indigo-100 text-indigo-700"
                                                                : sem.is_active
                                                                    ? "bg-emerald-100 text-emerald-700"
                                                                    : "bg-gray-100 text-gray-400"
                                                                }`}
                                                        >
                                                            {sem.semester_number}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-sm">
                                                                Semester {sem.semester_number}
                                                            </p>
                                                            <p className="text-xs text-gray-500">
                                                                {sem.is_active ? "Active" : "Inactive"}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    {isCurrent && (
                                                        <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-100 px-2.5 py-1 rounded-full">
                                                            <span>Current</span>
                                                        </div>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Semester Change Confirmation Modal */}
            {semesterConfirm && (
                <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200"
                    >
                        <div className="p-6">
                            <div className="flex items-center justify-center w-16 h-16 mx-auto bg-amber-100 text-amber-600 rounded-full mb-4">
                                <GraduationCap size={32} />
                            </div>
                            <h2 className="text-2xl font-bold text-center text-gray-900 mb-2">
                                Update Semester?
                            </h2>
                            <p className="text-center text-gray-600 mb-6">
                                Are you sure you want to switch to{" "}
                                <strong>Semester {semesterConfirm.semester_number}</strong>? Your
                                subjects and routine will change to reflect the new semester.
                            </p>
                            <div className="flex gap-3 mt-6">
                                <button
                                    onClick={() => {
                                        setSemesterConfirm(null);
                                        setShowUpdateProfileModal(true);
                                    }}
                                    disabled={semesterUpdating}
                                    className="flex-1 px-4 py-2.5 bg-gray-100 text-gray-700 font-semibold rounded-xl hover:bg-gray-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={async () => {
                                        setSemesterUpdating(true);
                                        try {
                                            const res = await fetch(
                                                `${process.env.NEXT_PUBLIC_API_URL}/v1/api/student/semester`,
                                                {
                                                    method: "PUT",
                                                    headers: getAuthHeaders(),
                                                    body: JSON.stringify({ semester_id: semesterConfirm.id }),
                                                }
                                            );
                                            if (res.ok) {
                                                window.location.reload();
                                            }
                                        } catch {
                                            // Silently fail for now, or could show toast
                                            setSemesterUpdating(false);
                                        }
                                    }}
                                    disabled={semesterUpdating}
                                    className="flex-1 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 hover:shadow-indigo-300 transition-all active:scale-95 flex items-center justify-center"
                                >
                                    {semesterUpdating ? (
                                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    ) : (
                                        "Yes, Update"
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
