import { Route, Routes, BrowserRouter, Navigate } from "react-router";
import AdminRoutes from "./AdminRoutes";
import AdminUsersPage from "../features/admin/AdminUsersPage";
import AdminGroupsPage from "../features/admin/AdminGroupsPage";
import GroupsPage from "../features/groups/GroupsPage";
import GroupPage from "../features/groups/GroupPage";
import ProtectedRoutes from "./ProtectedRouters";
import RegisterPage from "../features/auth/RegisterPage";
import Layout from "../components/Layout";
import LoginPage from "../features/auth/LoginPage";
import JoinPage from "../features/invites/JoinPage";
import CreateGroupPage from "../features/groups/CreateGroup";

export default function AppRouter() {
    return (
        <BrowserRouter>
            <Routes>
                <Route element={<Layout />}>
                
                    <Route path="register" element={<RegisterPage />} />
                    <Route path="login" element={<LoginPage />} />

                    <Route element={<ProtectedRoutes />}>
                        <Route path="/" element={<GroupsPage />}/>
                        <Route path="groups">
                            <Route path=":id" element={<GroupPage />} />
                            <Route path="create" element={<CreateGroupPage />} />
                        </Route>
                        <Route path="invites/:code" element={<JoinPage />} />
                        <Route path="admin" element={<AdminRoutes />}>
                            <Route index element={<Navigate to="users" replace />} />
                            <Route path="users" element={<AdminUsersPage />} />
                            <Route path="groups" element={<AdminGroupsPage />} />
                        </Route>
                    </Route>

                </Route>
            </Routes>
        </BrowserRouter>
    );
}