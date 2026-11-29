import { Outlet, Navigate } from "react-router";
import { useAppSelector } from "../store/hooks";


export default function AdminRoutes() {
    const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);

    if (isLoading) {
        return <div>Loading...</div>;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (user?.role !== "ADMIN") {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}