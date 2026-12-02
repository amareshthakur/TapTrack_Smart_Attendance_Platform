import { useState, useRef, useEffect } from "react";
import ImageContainer from "./ImageContainer";
import ImageUpload from "./ImageUpload";
import { GraduationCap, X, Menu, Upload, LogOut, Info, Settings, Users, BookOpen, Layers, Calendar, Building2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { logout } from "@/lib/auth";

/** Convert a string to Title Case */
const toTitleCase = (str: string) =>
  str
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

interface DashboardHeaderProps {
  src?: string;
  alt?: string;
  name?: string;
  email?: string;
  rollNo?: string;
  semester?: number;
  branch?: string;
  userRole?: string;
  onImageUpdate?: (url: string) => Promise<void>;
  customActions?: { label: string; icon: React.ReactNode; onClick: () => void }[];
  centerElement?: React.ReactNode;
  hideHamburger?: boolean;
}

const CustomImage = ({ src, alt, tailcs, stylus, onExpand, priority }: any) => {
  return (
    <div
      className="relative group cursor-pointer"
      onClick={onExpand}
    >
      <div className="absolute -inset-1 bg-linear-to-r from-blue-500 to-purple-500 rounded-full blur opacity-0 group-hover:opacity-30 transition-opacity duration-300"></div>
      <ImageContainer src={src} alt={alt} tailcs={tailcs} stylus={stylus} priority={priority} />
    </div>
  );
};

/* ──────────────────────────────────────────────────────────
   Legend Modal
────────────────────────────────────────────────────────── */
const LegendModal = ({ onClose }: { onClose: () => void }) => (
  <div
    className="fixed inset-0 z-[200] flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
    <div
      className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 z-10 animate-in fade-in zoom-in duration-200"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-5">
        <h3 className="font-bold text-gray-800 text-lg flex items-center gap-2">
          <Info size={18} className="text-blue-600" />
          Attendance Legend
        </h3>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
        >
          <X size={18} />
        </button>
      </div>

      <div className="space-y-3 mb-5">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Status Codes
        </p>
        {[
          { code: "P", label: "Present", desc: "Marked on time", weight: "1.0", bg: "bg-green-100", text: "text-green-700", border: "border-green-300", dot: "bg-green-500" },
          { code: "DP", label: "Delay Present", desc: "After 45 min of class start", weight: "0.7", bg: "bg-yellow-100", text: "text-yellow-700", border: "border-yellow-300", dot: "bg-yellow-500" },
          { code: "A", label: "Absent", desc: "Did not attend", weight: "0.0", bg: "bg-red-100", text: "text-red-700", border: "border-red-300", dot: "bg-red-500" },
        ].map(({ code, label, desc, weight, bg, text, border, dot }) => (
          <div key={code} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors">
            <div
              className={`w-10 h-10 rounded-xl ${bg} border ${border} flex items-center justify-center flex-shrink-0 shadow-sm`}
            >
              <span className={`font-bold text-xs ${text}`}>{code}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-800">{label}</span>
                <div className={`w-2 h-2 rounded-full ${dot}`} />
              </div>
              <span className="text-xs text-gray-500">{desc}</span>
            </div>
            <div className="flex flex-col items-end flex-shrink-0">
              <span className="text-xs font-mono font-bold text-gray-600">
                ×{weight}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Attendance %
        </p>
        {[
          { dot: "bg-green-500", label: "Good", range: "≥ 80%" },
          { dot: "bg-yellow-500", label: "Warning", range: "70–79%" },
          { dot: "bg-red-500", label: "Critical", range: "< 70%" },
        ].map(({ dot, label, range }) => (
          <div key={label} className="flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full ${dot} flex-shrink-0`} />
            <span className="text-sm font-medium text-gray-800 flex-1">
              {label}
            </span>
            <span className="text-xs text-gray-500 font-mono">{range}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

/* ──────────────────────────────────────────────────────────
   Sidebar
────────────────────────────────────────────────────────── */
const Sidebar = ({ isOpen, onClose, onImageUpdate, currentImage, customActions }: any) => {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [showLegend, setShowLegend] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
      />

      {/* Sidebar Panel */}
      <div
        ref={sidebarRef}
        className={`fixed top-0 left-0 h-full w-72 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        {/* Sidebar Header */}
        <div className="px-5 py-4 flex items-center justify-between bg-gradient-to-br from-blue-800 via-indigo-800 to-purple-900 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-white/15 rounded-lg flex items-center justify-center">
              <Menu size={18} />
            </div>
            <span className="font-bold text-lg tracking-tight">Menu</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {/* Upload Photo */}
          {onImageUpdate && (
            <>
              <ImageUpload
                onImageUpdate={async (url) => {
                  await onImageUpdate(url);
                  onClose();
                }}
                currentImage={currentImage}
                className="w-full"
              >
                <div className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-50 text-gray-700 transition-all duration-200 cursor-pointer group">
                  <div className="w-9 h-9 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center group-hover:bg-blue-200 transition-colors shrink-0">
                    <Upload size={18} />
                  </div>
                  <span className="font-semibold text-sm">Update Photo</span>
                </div>
              </ImageUpload>
              {customActions && customActions.length > 0 && (
                <div className="my-2 mx-3 border-t border-gray-100" />
              )}
            </>
          )}

          {/* Custom Actions */}
          {customActions && customActions.length > 0 && (
            <>
              <p className="px-3 pt-1 pb-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Navigation</p>
              {customActions.map((action: any, index: number) => (
                <button
                  key={index}
                  onClick={() => {
                    action.onClick();
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 transition-all duration-200 cursor-pointer group"
                >
                  <div className="w-9 h-9 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center group-hover:bg-indigo-100 transition-colors shrink-0">
                    {action.icon}
                  </div>
                  <span className="font-semibold text-sm">{action.label}</span>
                </button>
              ))}
              <div className="my-2 mx-3 border-t border-gray-100" />
            </>
          )}

          {/* Legend */}
          <p className="px-3 pt-1 pb-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Info</p>
          <button
            onClick={() => setShowLegend(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-50 text-gray-700 hover:text-blue-700 transition-all duration-200 cursor-pointer group"
          >
            <div className="w-9 h-9 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center group-hover:bg-blue-100 transition-colors shrink-0">
              <Info size={18} />
            </div>
            <span className="font-semibold text-sm">Legend</span>
          </button>
        </div>

        {/* Fixed Logout at Bottom */}
        <div className="shrink-0 border-t border-gray-100 px-3 py-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-red-50 text-red-600 transition-all duration-200 cursor-pointer group"
          >
            <div className="w-9 h-9 bg-red-50 text-red-500 rounded-lg flex items-center justify-center group-hover:bg-red-100 transition-colors shrink-0">
              <LogOut size={18} />
            </div>
            <span className="font-semibold text-sm">Logout</span>
          </button>
        </div>
      </div>

      {/* Legend Modal (renders outside sidebar panel so z-index stacks above) */}
      {showLegend && <LegendModal onClose={() => setShowLegend(false)} />}
    </>
  );
};

/* ──────────────────────────────────────────────────────────
   DashboardHeader
────────────────────────────────────────────────────────── */
const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  src,
  alt = "user image",
  name = "—",
  email = "—",
  rollNo = "—",
  semester,
  branch = "—",
  userRole,
  onImageUpdate,
  customActions,
  centerElement,
  hideHamburger = false,
}) => {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const defaultImageStyle = {
    objectFit: "contain" as const,
    width: "100%",
    height: "100%",
  };

  return (
    <>
      <header className="w-full bg-linear-to-br from-blue-800 via-indigo-800 to-purple-900 text-white shadow-xl relative overflow-visible">
        <div className="absolute inset-0 bg-linear-to-br from-blue-600/5 via-transparent to-purple-600/5"></div>
        <div className="absolute top-0 left-0 right-0 h-px bg-linear-to-r from-transparent via-white/20 to-transparent"></div>

        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex justify-between items-center gap-4 sm:gap-6 relative z-10">

          {/* Left Group: Menu + Logo + Name Info */}
          <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
            {/* Hamburger Menu - Left Side */}
            {!hideHamburger && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors text-white shrink-0"
              >
                <Menu size={24} />
              </button>
            )}

            {/* WRC Logo */}
            <div className="shrink-0 hover:scale-105 transition-transform duration-300 hidden sm:block md:cursor-pointer">
              <CustomImage
                src="/wrc-logo.png"
                alt="WRC Institution Logo"
                tailcs="object-contain w-full h-full p-1.5 sm:p-2"
                stylus={defaultImageStyle}
                onExpand={() => {
                  if (!userRole) return;
                  const roleLower = userRole.toLowerCase();
                  if (roleLower === "administrator") router.push("/dashboard/admin");
                  else if (roleLower === "hod") router.push("/dashboard/hod");
                  else if (roleLower === "teacher") router.push("/dashboard/teacher");
                  else if (roleLower === "student") router.push("/dashboard/student");
                  else router.push("/dashboard/" + roleLower);
                }}
                priority={true}
              />
            </div>

            {/* Name and Roll Info */}
            <div className="flex flex-col min-w-0 py-1 flex-1">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white drop-shadow-sm truncate">
                {name}
              </h1>
              <div className="text-xs sm:text-sm text-blue-200 font-medium truncate mb-1.5">
                {email}
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center px-3 py-1 bg-linear-to-r from-blue-700/90 to-blue-800/90 rounded-full text-xs font-semibold border border-blue-500/30 shadow-md">
                  <span className="font-mono tracking-tight">{rollNo}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Center: HOD/Teacher Toggle */}
          {centerElement && (
            <div className="flex items-center justify-center shrink-0 mx-2">
              {centerElement}
            </div>
          )}

          {/* Right Group: Department + User Image */}
          <div className="flex items-center gap-3 sm:gap-6 flex-1 justify-end min-w-0">
            <div className="hidden sm:flex items-center shrink-0">
              {semester ? (
                // For students: show graduation cap with semester and branch
                <div className="flex items-center gap-3 p-2 sm:p-3 bg-linear-to-r from-white/5 to-white/10 backdrop-blur-sm rounded-xl border border-white/15 shadow-inner hover:from-white/8 hover:to-white/12 transition-all duration-200">
                  <div className="hidden sm:flex items-center justify-center w-10 h-10 rounded-lg bg-linear-to-br from-indigo-500/30 to-purple-500/30">
                    <GraduationCap size={20} className="text-indigo-200" />
                  </div>

                  <div className="min-w-0 space-y-0.5 text-right sm:text-left">
                    <div className="text-sm sm:text-lg font-bold text-white">
                      {`${semester}th Semester`}
                    </div>
                    <div className="text-xs sm:text-sm text-blue-200/90 font-medium max-w-[120px] sm:max-w-[200px] truncate">
                      {branch}
                    </div>
                  </div>
                </div>
              ) : (
                // For teachers: show department in a clean badge format
                <div className="flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-linear-to-r from-white/10 to-white/15 backdrop-blur-sm rounded-xl border border-white/20 shadow-inner hover:from-white/12 hover:to-white/18 transition-all duration-200">
                  <div className="flex flex-col items-end sm:items-start gap-1">
                    <span className="text-[10px] sm:text-xs text-blue-200/70 font-medium tracking-wide uppercase">
                      Department{userRole ? ` : ${userRole.toUpperCase()}` : ""}
                    </span>
                    <span className="text-xs sm:text-base font-bold text-white max-w-[120px] sm:max-w-xs truncate">
                      {toTitleCase(branch)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 hover:scale-105 transition-transform duration-300">
              <CustomImage
                src={src}
                alt={alt}
                onExpand={() => setIsModalOpen(true)}
                priority={true}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Sidebar Component */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onImageUpdate={onImageUpdate}
        currentImage={src}
        customActions={customActions}
      />

      {/* Full Screen Image Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 transition-all duration-300"
          onClick={() => setIsModalOpen(false)}
        >
          <div className="absolute top-4 right-4 z-[110]">
            <button
              onClick={() => setIsModalOpen(false)}
              className="p-2 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 rounded-full transition-colors"
            >
              <X size={28} />
            </button>
          </div>

          <div
            className="relative w-full h-full flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {src ? (
              <img
                src={src}
                alt={alt}
                className="max-w-full max-h-[90vh] object-contain drop-shadow-2xl rounded-lg animate-in fade-in zoom-in duration-300"
              />
            ) : (
              <div className="w-full h-full max-w-md max-h-md bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center animate-in fade-in zoom-in duration-300">
                <GraduationCap className="w-32 h-32 md:w-64 md:h-64 text-white/50" />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default DashboardHeader;
