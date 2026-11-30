import { useQuery } from "@tanstack/react-query";
import { adminApi } from "../../api/endpoints";
import { DELETED_USER } from "../../types";

export default function AdminGroupsPage() {
    const { data, isPending: isLoading, error: loadError } = useQuery({
        queryKey: ["groups", "admin"],
        queryFn: () => adminApi.getAllGroups()
    });

    if (loadError) {
        return <div>{loadError.message}</div>;
    }

    if (isLoading) {
        return <div>Loading...</div>;
    }

    return (
        <table>
            <thead>
                <tr>
                    <th scope="col">ID</th>
                    <th scope="col">Name</th>
                    <th scope="col">Members</th>
                    <th scope="col">Invite code</th>
                    <th scope="col">Created</th>
                    <th scope="col">Updated</th>
                </tr>
            </thead>
            <tbody>
                {data.map((group) => (
                    <tr key={group.id}>
                        <th scope="row">{group.id}</th>
                        <td>{group.name}</td>
                        <td>{group.members.map((member) => member.username ?? DELETED_USER).join(", ")}</td>
                        <td>{group.inviteCode}</td>
                        <td>{new Date(group.createdAt).toLocaleString()}</td>
                        <td>{new Date(group.updatedAt).toLocaleString()}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
