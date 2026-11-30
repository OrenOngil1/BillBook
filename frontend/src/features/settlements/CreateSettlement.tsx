import { useQueryClient, useMutation } from "@tanstack/react-query";
import { groupsApi } from "../../api/endpoints";
import { CURRENCIES, type ActiveUser, type Member } from "../../types";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createSettlementSchema, type CreateSettlementInput } from "@billbook/shared/groups";
import { toCents } from "../../utils/money";

type CreateSettlementProps = Readonly<{
    groupId: number;
    members: ActiveUser<Member>[];
}>;

export default function CreateSettlement({ groupId,  members }: CreateSettlementProps) {
    const queryClient = useQueryClient();
    const { mutate, error, isPending } = useMutation({
        mutationFn: (settlement: CreateSettlementInput) => 
            groupsApi.createSettlement(groupId, settlement),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ["group", groupId] })
    });
    const { register, handleSubmit, reset, formState: { errors } } =
        useForm<CreateSettlementInput>({ resolver: zodResolver(createSettlementSchema) });

    const onSubmit = handleSubmit((settlement) => mutate(settlement, { onSuccess: () => reset() }));

    return <form aria-label="Create settlement" noValidate onSubmit={(event) => void onSubmit(event)}>
        {error && <p role="alert">{error.message}</p>}
        <label>
            Settle with:
            <select
                {...register("userToId", { valueAsNumber: true })}
                aria-invalid={!!errors.userToId}
                aria-describedby="settlement-user-error"
            >
                {members.map(({ id, username }) =>
                    <option key={id} value={id}>{username}</option>)}
            </select>
        </label>
        {errors.userToId && <p id="settlement-user-error">{errors.userToId.message}</p>}
        <label>
            for:
            <input
                type="number"
                inputMode="decimal"
                min={0.01}
                step={0.01}
                {...register("amountCents", { setValueAs: toCents })}
                aria-invalid={!!errors.amountCents}
                aria-describedby="settlement-amount-error"
            />
        </label>
        {errors.amountCents && <p id="settlement-amount-error">{errors.amountCents.message}</p>}
        <label>
            in:
            <select {...register("currency")}>
                {CURRENCIES.map((currency) =>
                    <option key={currency} value={currency}>{currency}</option>)}
            </select>
        </label>
        <button type="submit" disabled={isPending}>Settle up</button>
    </form>
}
