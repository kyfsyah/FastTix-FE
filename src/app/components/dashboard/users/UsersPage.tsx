"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { authService, User } from "@/lib/auth";
import { ManagedUser, RoleItem, userService } from "@/lib/user";
import TableActionMenu from "../common/TableActionMenu";

const FALLBACK_ROLES = ["superadmin", "admin", "customer"];

function roleBadgeClass(role: string): string {
  switch (role.toLowerCase()) {
    case "superadmin":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "admin":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "organizer":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export default function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const usersData = await userService.getAll(undefined, {
        throwOnError: true,
      });
      setUsers(usersData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [usersData, rolesData, profileRes] = await Promise.all([
          userService.getAll(undefined, { throwOnError: true }),
          userService.getRoles(),
          authService.getProfile().catch(() => null),
        ]);

        if (!cancelled) {
          setUsers(usersData);
          setRoles(rolesData);
          setCurrentUser(profileRes?.user ?? authService.getUser());
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load users"
          );
          setCurrentUser(authService.getUser());
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const roleOptions = useMemo(() => {
    if (roles.length > 0) {
      return roles
        .map((r) => r.nama_role.trim().toLowerCase())
        .filter((role) => role !== "organizer");
    }
    return FALLBACK_ROLES;
  }, [roles]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const userRole = (u.role || "").toLowerCase();
      if (userRole === "organizer") {
        return false;
      }
      const matchesRole =
        !roleFilter || userRole === roleFilter.toLowerCase();
      const matchesQuery =
        !q ||
        u.nama.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.no_hp || "").toLowerCase().includes(q);
      return matchesRole && matchesQuery;
    });
  }, [users, search, roleFilter]);

  const callerRole = (currentUser?.role || "").trim().toLowerCase();
  const isCallerSuperadmin = callerRole === "superadmin";

  const handleDelete = async (user: ManagedUser) => {
    if (!window.confirm(`Delete user "${user.nama}" (${user.email})?`)) {
      return;
    }

    setError(null);
    setSuccess(null);

    try {
      setDeletingId(user.id);
      const res = await userService.delete(user.id);
      setSuccess(res.message || "User deleted successfully");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Users</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage registered users and role assignments.
          </p>
        </div>

        <Link
          href="/dashboard/users/new"
          className="inline-flex items-center justify-center px-4 py-2 rounded-md bg-[#1D63E8] hover:bg-[#152D9C] text-white text-sm font-medium transition"
        >
          + Add User
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="w-full sm:w-80 px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8]"
            />
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-md outline-none focus:border-[#1D63E8] bg-white"
            >
              <option value="">All Roles</option>
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Total: {filteredUsers.length} users
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3 px-4 w-16">ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-center w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No users found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = currentUser?.id === user.id;
                  const isTargetSuperadmin =
                    (user.role || "").toLowerCase() === "superadmin";
                  const canEdit = !isTargetSuperadmin || isCallerSuperadmin;
                  const canDelete =
                    !isSelf && (!isTargetSuperadmin || isCallerSuperadmin);

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                        #{user.id}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <span>{user.nama}</span>
                        {isSelf && (
                          <span className="ml-2 inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{user.email}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {user.no_hp || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize ${roleBadgeClass(
                            user.role || "customer"
                          )}`}
                        >
                          {user.role || "customer"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <TableActionMenu
                          label={`Actions for ${user.nama}`}
                          disabled={deletingId === user.id}
                          viewHref={`/dashboard/users/${user.id}`}
                          editHref={`/dashboard/users/${user.id}/edit`}
                          editDisabled={!canEdit}
                          editDisabledTitle="Only superadmin can edit superadmin accounts"
                          onDelete={() => handleDelete(user)}
                          deleteDisabled={!canDelete}
                          deleteDisabledTitle={
                            isSelf
                              ? "You cannot delete your own account"
                              : "Only superadmin can delete superadmin accounts"
                          }
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
