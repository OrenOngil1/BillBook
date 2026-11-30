import { Outlet, Navigate } from "react-router";
import { useAppSelector } from "../store/hooks";

// Mounted inside ProtectedRoutes, so the user is signed in by the time this runs.
// UX only: the backend's authorize("ADMIN") is what actually protects the data.
export default function AdminRoutes() {
    const user = useAppSelector((state) => state.auth.user);

    if (user?.role !== "ADMIN") {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}
