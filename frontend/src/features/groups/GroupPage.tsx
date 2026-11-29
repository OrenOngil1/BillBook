import { useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { groupsApi } from "../../api/endpoints";
import { DELETED_USER, isActiveUser } from "../../types";
import BalanceEntries from "../../components/BalanceEntries";
import CreateSettlement from "../settlements/CreateSettelment";
import CreateExpense from "../expenses/CreateExpense";
import { useAppSelector } from "../../store/hooks";
import { formatCents } from "../../utils/money";
import { groupParamsSchema } from "@billbook/shared/params";
import { useState } from "react";

type GroupFullDetailsProps = Readonly<{
    id: number
}>;

export default function GroupPage() {
    const params = groupParamsSchema.safeParse(useParams()).data;
    if (!params) {
        return <h1>Group Not Found</h1>;
    }

    return <GroupFullDetails id={params.id} />;
}

function GroupFullDetails({ id }: GroupFullDetailsProps) {
    const userId = useAppSelector((state) => state.auth.user!.id);
    const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");

    const { isPending, error, data } = useQuery({
        queryKey: ["group", id],
        queryFn: () => groupsApi.getById(id)
    });

    if(isPending) {
        return <h1>Loading...</h1>;
    }

    if (error) {
        return <div>{error.message}</div>;
    }

    const { group: groupDetails, balances } = data;
    const { members: membersWithDeletedUsers, expenses, settlements, ...group} = groupDetails;
    const members = membersWithDeletedUsers.filter(isActiveUser);

    const usernameById = new Map(members.map(({ id, username }) => [id, username]));
    const nameOf = (userId: number) => usernameById.get(userId) ?? DELETED_USER;

    const otherMembers = members.filter(({ id }) => id !== userId);

    const inviteUrl = `${window.location.origin}/invites/${group.inviteCode}`;

    const activities = [
        ...expenses.map(({ id, createdAt, payerId, amountCents, currency, description }) => ({
            key: `expense-${id}`,
            createdAt,
            text: `${nameOf(payerId)} paid ${formatCents(amountCents, currency)} for ${description}`,
        })),
        ...settlements.map(({ id, createdAt, userFromId, userToId, amountCents, currency }) => ({
            key: `settlement-${id}`,
            createdAt,
            text: `${nameOf(userFromId)} has settled with ${nameOf(userToId)} for ${formatCents(amountCents, currency)}`,
        })),
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const balancesByMember = balances
        .filter(isActiveUser)
        .sort((a, b) => a.username.localeCompare(b.username) || a.userId - b.userId);

    return (
        <>
            <h1>{group.name}</h1>
            <BalanceEntries records={balancesByMember} />
            {balancesByMember.length > 0 &&
                <details open={false}>
                    <summary>Settle</summary>
                    <CreateSettlement groupId={id} members={otherMembers} />
                </details>}
            <details open={false}>
                <summary>Add expense</summary>
                <CreateExpense groupId={id} members={otherMembers} />
            </details>
            <div>
                <ul aria-label="Activity">
                    {activities.map(({ key, text }) => <li key={key}>{text}</li>)}
                </ul>
            </div>
            <div>
                {"share" in navigator && 
                <button onClick={() => 
                    void navigator.share({ url: inviteUrl }).catch(() => {})}>
                    Invite your friends
                </button>}
                <button onClick={() => 
                    void navigator.clipboard.writeText(inviteUrl)
                        .then(() => setCopyStatus("copied"))
                        .catch(() => setCopyStatus("failed"))
                }>
                    Copy link
                </button>
                <p role="status">
                    {copyStatus === "copied" && "Link copied"}
                    {copyStatus === "failed" && `Couldn't copy, here's the link: ${inviteUrl}`}
                </p>
            </div>
        </>
        
    );
}