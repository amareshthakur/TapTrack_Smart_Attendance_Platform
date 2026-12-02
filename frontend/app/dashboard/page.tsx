// app/dashboard/page.tsx
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { UserRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

interface User {
  id: string;
  email: string;
  is_email_verified: boolean;
  is_profile_completed: boolean;
  user_role: UserRole;
}

const DashboardRootPage = async () => {
  try {
    // Read cookies for this request
    const cookieStore = await cookies();
    const token = cookieStore.get("access_token")?.value;

    // If there is no token cookie => not logged in
    if (!token) {
      redirect("/login");
    }

    // Fetch minimal user data from Go backend
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/api/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      // Invalid token or user not found, redirect to login
      redirect("/login");
    }

    const user: User = await res.json();

    // Check email verification
    if (!user.is_email_verified) {
      redirect("/login");
    }

    // Check profile completion
    if (!user.is_profile_completed) {
      redirect("/complete-profile");
    }

    // Redirect based on role
    switch (user.user_role) {
      case UserRole.STUDENT:
        redirect("/dashboard/student");
        break;
      case UserRole.TEACHER:
        redirect("/dashboard/teacher");
        break;
      case UserRole.ADMIN:
        redirect("/dashboard/admin");
        break;
      case UserRole.HOD:
      case UserRole.DHOD:
        redirect("/dashboard/hod");
        break;
      default:
        redirect("/login");
    }
  } catch (error: any) {
    // Next.js redirect() throws a NEXT_REDIRECT error internally — re-throw it
    if (error?.digest?.startsWith("NEXT_REDIRECT")) {
      throw error;
    }
    console.error("Dashboard redirect error:", error);
    redirect("/login");
  }
};

export default DashboardRootPage;