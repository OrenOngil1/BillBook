import { Route, Routes, BrowserRouter } from "react-router";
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
                    </Route>        
                </Route>
            </Routes>
        </BrowserRouter>
    );
}