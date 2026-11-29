import { Link } from "react-router";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logout } from "../features/auth/authSlice";


export default function Navigation() {
    const { isLoading, isAuthenticated } = useAppSelector((state) => state.auth);
    const dispatch = useAppDispatch();

    return (
        <nav>
            {isLoading ? null :
            isAuthenticated ?
                <>
                    <Link to="/">Home</Link>
                    <button onClick={() => void dispatch(logout())}>Sign out</button>
                </>
                :
                <>
                    <Link to="/register">Sign up</Link>
                    <Link to="/login">Sign in</Link>
                </>
            }
        </nav>      
    );
}