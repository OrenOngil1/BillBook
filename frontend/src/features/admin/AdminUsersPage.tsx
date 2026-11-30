import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "../../api/endpoints";
import { DELETED_USER, type AdminUser } from "../../types";

export default function AdminUsersPage() {
    const queryClient = useQueryClient();
    const { data, isPending: isLoading, error: loadError } = useQuery({
        queryKey: ["users"],
        queryFn: () => adminApi.getAllUsers()
    });
    const { mutate, error: deleteError } = useMutation({
        mutationFn: (id: number) => adminApi.deleteUserById(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["users"] })
    });

    if (loadError) {
        return <div>{loadError.message}</div>;
    }

    if (isLoading) {
        return <div>Loading...</div>;
    }

    function onDelete(user: AdminUser) {
        if (confirm(`Delete ${user.username}? They will no longer be able to sign in.`)) {
            mutate(user.id);
        }
    }

    return (
        <>
            {deleteError && <p role="alert">{deleteError.message}</p>}
            <table>
                <thead>
                    <tr>
                        <th scope="col">ID</th>
                        <th scope="col">Username</th>
                        <th scope="col">Email</th>
                        <th scope="col">Role</th>
                        <th scope="col">Created</th>
                        <th scope="col">Updated</th>
                        <th scope="col">Deleted</th>
                        <th scope="col">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map((user) => (
                        <tr key={user.id}>
                            <th scope="row">{user.id}</th>
                            <td>{user.username ?? DELETED_USER}</td>
                            <td>{user.email}</td>
                            <td>{user.role}</td>
                            <td>{new Date(user.createdAt).toLocaleString()}</td>
                            <td>{new Date(user.updatedAt).toLocaleString()}</td>
                            <td>{user.deletedAt && new Date(user.deletedAt).toLocaleString()}</td>
                            <td>
                                <button disabled={user.deletedAt !== null} onClick={() => onDelete(user)}>
                                    Delete
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}
