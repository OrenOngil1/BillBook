import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createGroupSchema, type CreateGroupInput } from "@billbook/shared/groups";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { groupsApi } from "../../api/endpoints";
import { useNavigate } from "react-router";

export default function CreateGroupPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { register, handleSubmit, reset, formState: { errors }  } 
        = useForm<CreateGroupInput>({ resolver: zodResolver(createGroupSchema) });
    const { mutate, isPending, error } = useMutation({
        mutationFn: (group: CreateGroupInput) => groupsApi.create(group),
        onSuccess: async ({ id }) => { 
            await queryClient.invalidateQueries({ queryKey: ["groups"] }) 
            return await navigate(`/groups/${id}`);
        }
    });

    const onSubmit = handleSubmit((input) => mutate(input, { onSuccess: () => reset() }));

    return (
        <form aria-label="Create group" noValidate onSubmit={(event) => void onSubmit(event)}>
            {error && <p role="alert">{error.message}</p>}
            <label>
                Name:
                <input 
                    type="text"
                    {...register("name")}
                    aria-invalid={!!errors.name}
                    aria-describedby="group-name-error"
                />
            </label>
            {errors.name && <p id="group-name-error" role="alert">{errors.name.message}</p>}
            <button disabled={isPending}>Create Group</button>
        </form>
    ); 
}