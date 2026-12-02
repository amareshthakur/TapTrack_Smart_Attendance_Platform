// app/dashboard/teacher/subject/[id]/page.tsx
import SubjectAttendanceView from "@/components/dashboard_view/SubjectAttendanceView";

export default async function SubjectAttendancePage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = await params;
    const id = resolvedParams.id;

    return (
        <div className="min-h-screen bg-linear-to-b from-blue-50 to-gray-50 p-4 sm:p-6 lg:p-8">
            <SubjectAttendanceView subjectId={id} />
        </div>
    );
}
