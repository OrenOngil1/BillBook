import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createExpenseSchema, type CreateExpenseInput } from "@billbook/shared/groups";
import { CURRENCIES, type ActiveUser, type Member } from "../../types";
import { groupsApi } from "../../api/endpoints";
import { toCents } from "../../utils/money";
import { useAppSelector } from "../../store/hooks";

type CreateExpenseProps = Readonly<{
    groupId: number;
    members: ActiveUser<Member>[];
}>;

export default function CreateExpense({ groupId, members }: CreateExpenseProps) {
    const userId = useAppSelector((state) => state.auth.user!.id);
    const queryClient = useQueryClient();

    const { mutate, error, isPending } = useMutation({
        mutationFn: ({ expense, shares }: CreateExpenseInput) => {
            const payerShare = expense.amountCents - shares.reduce((acc, shr) => acc + shr.amountCents, 0);
            if (payerShare < 0) {
                throw new Error("You can't add a payment where you pay a negative amount");
            } else if (payerShare > 0) {
                shares.push({ owerId: userId, amountCents: payerShare })
            }
            return groupsApi.createExpense(groupId, { expense, shares });
        },
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: ["group", groupId] })
    });
    
    const { register, handleSubmit, reset, formState: { errors } } =
        useForm<CreateExpenseInput>({ resolver: zodResolver(createExpenseSchema) });

    const onSubmit = handleSubmit((expense) => mutate(expense, { onSuccess: () => reset() }));

    return (
        <form aria-label="Create expense" noValidate onSubmit={(event) => void onSubmit(event)}>
            {error && <p role="alert">{error.message}</p>}
            <label>
                Description
                <input
                    type="text"
                    {...register("expense.description")}
                    aria-invalid={!!errors.expense?.description}
                    aria-describedby="expense-description-error"
                />
            </label>
            {errors.expense?.description && <p id="expense-description-error">{errors.expense.description.message}</p>}
            <label>
                amount
                <input
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    step={0.01}
                    {...register("expense.amountCents", { setValueAs: toCents })}
                    aria-invalid={!!errors.expense?.amountCents}
                    aria-describedby="expense-amount-error"
                />
            </label>
            {errors.expense?.amountCents && <p id="expense-amount-error">{errors.expense.amountCents.message}</p>}
            <label>
                Currency
                <select {...register("expense.currency")}>
                    {CURRENCIES.map((currency) =>
                        <option key={currency} value={currency}>{currency}</option>)}
                </select>
            </label>
            <fieldset>
                <legend>How much does everyone pay?</legend>
                <ul>
                    {members.map(({ id, username }, i) => {
                        const shareError = errors.shares?.[i]?.amountCents;
                        return <li key={id}>
                            <input type="hidden" value={id} {...register(`shares.${i}.owerId`, { valueAsNumber: true })} />
                            <label>
                                {`${username}:`}
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0.01}
                                    step={0.01}
                                    {...register(`shares.${i}.amountCents`, { setValueAs: toCents })}
                                    aria-invalid={!!shareError}
                                    aria-describedby={`expense-share-${id}-error`}
                                />
                            </label>
                            {shareError && <p id={`expense-share-${id}-error`}>{shareError.message}</p>}
                        </li>;
                    })}
                </ul>
            </fieldset>
            <button type="submit" disabled={isPending}>Add expense</button>
        </form>
    );
}
