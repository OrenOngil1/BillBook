import { useForm } from "react-hook-form";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { registerSchema, type RegisterInput } from "@billbook/shared/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import { register as registerUser } from "./authSlice"; 
import { useLocation, useNavigate } from "react-router";

export default function RegisterPage() {
    const dispatch = useAppDispatch();
    const { isLoading, error } = useAppSelector((state) => state.auth);
    const navigate = useNavigate();
    const location = useLocation();
    const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? "/";

    const { register, handleSubmit, reset, formState: { errors } } = 
        useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

    const onSubmit = handleSubmit(async (registerInput) => {
        const result = await dispatch(registerUser(registerInput))
        if (registerUser.fulfilled.match(result)) {
            reset();
            void navigate(from, { replace: true });
        }
        return null;
    });

    return (
        <>
            <h1>Sign up</h1>
            <form aria-label="Sign up" noValidate onSubmit={(event) => void onSubmit(event)}>
                {error && <p role="alert">{error}</p>}
                <label>
                    Email:
                    <input 
                        type="email"
                        autoComplete="email"
                        {...register("email")}  
                        aria-invalid={!!errors.email}
                        aria-describedby="email-error"
                    />
                </label>
                {errors.email && <p id="email-error">{errors.email.message}</p>}
                <label>
                    Username:
                    <input 
                        type="text"
                        {...register("username")}
                        aria-invalid={!!errors.username}
                        aria-describedby="username-error"
                    />
                </label>
                {errors.username && <p id="username-error">{errors.username.message}</p>}
                <label>
                    Password:
                    <input 
                        type="password"
                        autoComplete="new-password"
                        {...register("password")}
                        aria-invalid={!!errors.password}
                        aria-describedby="password-error"
                    />
                </label>
                {errors.password && <p id="password-error">{errors.password.message}</p>}
                <button type="submit" disabled={isLoading}>Sign up!</button>
            </form>
        </>
    );
}