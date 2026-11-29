import { useForm } from "react-hook-form";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { loginSchema, type LoginInput } from "@billbook/shared/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { login } from "./authSlice"; 
import { useLocation, useNavigate } from "react-router";

export default function LoginPage() {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { isLoading, error } = useAppSelector((state) => state.auth);
    const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? "/";

    const { register, handleSubmit, reset, formState: { errors } } = 
        useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

    const onSubmit = handleSubmit(async (loginInput) => {
        const result = await dispatch(login(loginInput))
        if (login.fulfilled.match(result)) {
            reset();
            void navigate(from, { replace: true });
        }
        return null;
    });

    return (
        <>
            <h1>Sign in</h1>
            <form aria-label="Sign in" noValidate onSubmit={(event) => void onSubmit(event)}>
                {error && <p role="alert">{error}</p>}
                <label>
                    Email:
                    <input 
                        type="email"
                        autoComplete="username"
                        {...register("email")}  
                        aria-invalid={!!errors.email}
                        aria-describedby="email-error"
                    />
                </label>
                {errors.email && <p id="email-error">{errors.email.message}</p>}
                <label>
                    Password:
                    <input 
                        type="password"
                        autoComplete="current-password"
                        {...register("password")}
                        aria-invalid={!!errors.password}
                        aria-describedby="password-error"
                    />
                </label>
                {errors.password && <p id="password-error">{errors.password.message}</p>}
                <button type="submit" disabled={isLoading}>Sign in</button>
            </form>
        </>
    );
}