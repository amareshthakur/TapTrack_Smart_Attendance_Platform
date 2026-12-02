import ProtectedRoute from "@/components/auth/ProtectedRoute";
import GlobalHeaderWrapper from "@/components/dashboard/GlobalHeaderWrapper";

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <ProtectedRoute>
            <GlobalHeaderWrapper />
            {children}
        </ProtectedRoute>
    );
}
