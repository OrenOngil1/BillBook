import { Route, Routes, BrowserRouter } from "react-router";
import GroupsPage from "../features/groups/GroupsPage";
import GroupPage from "../features/groups/GroupPage";
import ProtectedRoutes from "./ProtectedRouters";
import { RegisterPage } from "../features/auth/RegisterPage";
import { Layout } from "../components/Layout";
import { LoginPage } from "../features/auth/LoginPage";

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
                    </Route>
                </Route>        
                </Route>
            </Routes>
        </BrowserRouter>
    );
}