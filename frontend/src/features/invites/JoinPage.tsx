import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router";
import { inviteParamsSchema } from "@billbook/shared/params";
import { invitesApi } from "../../api/endpoints";
import { useNavigate } from "react-router";

type JoinPromptProps = Readonly<{
    code: string;
}>;

export default function JoinPage() {
   
    const params = inviteParamsSchema.safeParse(useParams()).data;

    if (!params) {
        return <div>Something went wrong</div>;
    }

    return <JoinPrompt code={params.code}/>;
}

function JoinPrompt({ code }: JoinPromptProps) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { data, isPending: isLoading, error: loadError } = useQuery({
        queryKey: ["invite", code],
        queryFn: () => invitesApi.getByCode(code)
    });
    const { mutate, error, isPending } = useMutation({
        mutationFn: (code: string) => invitesApi.join(code),
        onSuccess: async ({ id }) => {
            await queryClient.invalidateQueries({ queryKey: ["groups"] })
            return await navigate(`/groups/${id}`);
        }
    });

    if (isLoading) {
        return <div>Loading...</div>;
    }

    if (loadError) {
        return <div>Something went wrong</div>;
    }
    
    return (
        <>
            <h2>{`Join ${data.name}?`}</h2>
            <button onClick={() => mutate(code)} disabled={isPending}>click here to join</button>
            {error && <p role="alert">{error.message}</p>}
        </>
    );
}