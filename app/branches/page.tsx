"use client";

import { useEffect, useMemo, useState } from "react";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import Sidebar from "@/app/components/Sidebar";

function isAdminRole(role: string) {
  return role === "developer" || role === "owner" || role === "super_admin";
}

export default function BranchesPage() {
  const [profile, setProfile] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    branch_code: "",
    branch_name: "",
    city: "",
    province: "",
    full_address: "",
    admin_full_name: "",
    admin_email: "",
    admin_username: "",
    admin_password: "@m1g0sGym!",
  });

  const [editForm, setEditForm] = useState({
    branch_code: "",
    branch_name: "",
    city: "",
    province: "",
    full_address: "",
    is_active: true,
  });

  useEffect(() => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    const user = JSON.parse(localUser);

    if (!isAdminRole(user.role)) {
      window.location.href = "/dashboard";
      return;
    }

    loadData();
  }, []);

  const filteredBranches = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return branches;

    return branches.filter((branch) => {
      return (
        branch.branch_code?.toLowerCase().includes(keyword) ||
        branch.branch_name?.toLowerCase().includes(keyword) ||
        branch.city?.toLowerCase().includes(keyword) ||
        branch.province?.toLowerCase().includes(keyword) ||
        branch.full_address?.toLowerCase().includes(keyword)
      );
    });
  }, [branches, search]);

  const activeBranches = branches.filter((branch) => branch.is_active).length;
  const inactiveBranches = branches.filter((branch) => !branch.is_active).length;

  const loadData = async () => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    const sessionUser = JSON.parse(localUser);

    const { data: profileData } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .select("*")
      .eq("id", sessionUser.id)
      .maybeSingle();

    if (!profileData) {
      localStorage.removeItem("amigos_user");
      window.location.href = "/login";
      return;
    }

    setProfile(profileData);

    const { data: branchData } = await supabase
      .schema("amigos")
      .from("branches")
      .select("*")
      .order("created_at", { ascending: false });

    setBranches(branchData || []);
    setSelectedBranch(branchData?.[0] || null);
  };

  const handleRegisterBranch = async (e: React.FormEvent) => {
    e.preventDefault();

    const { data: newBranch, error: branchError } = await supabase
      .schema("amigos")
      .from("branches")
      .insert({
        branch_code: form.branch_code.trim().toUpperCase(),
        branch_name: form.branch_name,
        city: form.city,
        province: form.province,
        full_address: form.full_address,
        is_active: true,
      })
      .select()
      .single();

    if (branchError) {
      alert(branchError.message);
      return;
    }

    const hashedPassword = await bcrypt.hash(form.admin_password, 10);

    const { error: adminError } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .insert({
        id: crypto.randomUUID(),
        username: form.admin_username.trim().toLowerCase(),
        password_hash: hashedPassword,
        full_name: form.admin_full_name,
        email: form.admin_email,
        role: "branch_admin",
        branch_id: newBranch.id,
        is_active: true,
        created_at: new Date().toISOString(),
      });

    if (adminError) {
      await supabase
        .schema("amigos")
        .from("branches")
        .delete()
        .eq("id", newBranch.id);

      alert(adminError.message);
      return;
    }

    setForm({
      branch_code: "",
      branch_name: "",
      city: "",
      province: "",
      full_address: "",
      admin_full_name: "",
      admin_email: "",
      admin_username: "",
      admin_password: "@m1g0sGym!",
    });

    setShowRegisterModal(false);
    await loadData();
    alert("Branch and branch admin created successfully!");
  };

  const openEditModal = (branch: any) => {
    setSelectedBranch(branch);

    setEditForm({
      branch_code: branch.branch_code || "",
      branch_name: branch.branch_name || "",
      city: branch.city || "",
      province: branch.province || "",
      full_address: branch.full_address || "",
      is_active: branch.is_active,
    });

    setShowEditModal(true);
  };

  const handleUpdateBranch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBranch) return;

    const { error } = await supabase
      .schema("amigos")
      .from("branches")
      .update({
        branch_code: editForm.branch_code.trim().toUpperCase(),
        branch_name: editForm.branch_name,
        city: editForm.city,
        province: editForm.province,
        full_address: editForm.full_address,
        is_active: editForm.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", selectedBranch.id);

    if (error) {
      alert(error.message);
      return;
    }

    setShowEditModal(false);
    await loadData();
    alert("Branch updated successfully!");
  };

  return (
    <main className="flex h-screen overflow-hidden bg-[#050505] text-white">
      <Sidebar active="Branches" />

      <section className="flex flex-1 flex-col overflow-hidden">
        <header className="flex min-h-[70px] flex-col gap-3 border-b border-yellow-400/10 bg-black px-4 py-4 lg:flex-row lg:items-center lg:justify-between lg:px-5">
          <div>
            <h1 className="text-2xl font-black text-white">Branches</h1>
            <p className="mt-1 text-xs text-gray-400">
              Manage gym branches and branch admin accounts.
            </p>
          </div>

          <button
            onClick={() => setShowRegisterModal(true)}
            className="rounded-lg bg-yellow-400 px-4 py-2 text-xs font-black tracking-widest text-black transition hover:bg-yellow-300"
          >
            + CREATE
          </button>
        </header>

        <div className="grid flex-1 gap-4 overflow-y-auto p-3 lg:grid-rows-[64px_190px_1fr] lg:gap-5 lg:p-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
            <StatCard label="Total" value={branches.length} />
            <StatCard label="Active" value={activeBranches} />
            <StatCard label="Inactive" value={inactiveBranches} />
            <StatCard label="Showing" value={filteredBranches.length} />
          </div>

          <div className="rounded-xl border border-yellow-400/15 bg-black p-4">
            {selectedBranch ? (
              <div className="flex h-full flex-col gap-4 lg:flex-row lg:items-center">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-yellow-400/30 bg-yellow-400/10 text-3xl font-black text-yellow-400">
                  {selectedBranch.branch_name?.charAt(0)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-widest text-gray-500">
                    Selected Branch
                  </p>

                  <h2 className="truncate text-2xl font-black text-white">
                    {selectedBranch.branch_name}
                  </h2>

                  <p className="mt-1 text-xs font-bold text-yellow-400">
                    {selectedBranch.branch_code}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                    <MiniInfo label="City" value={selectedBranch.city || "-"} />
                    <MiniInfo
                      label="Province"
                      value={selectedBranch.province || "-"}
                    />
                    <MiniInfo
                      label="Status"
                      value={selectedBranch.is_active ? "Active" : "Inactive"}
                    />
                    <MiniInfo
                      label="Address"
                      value={selectedBranch.full_address || "-"}
                    />
                    <MiniInfo
                      label="Created"
                      value={
                        selectedBranch.created_at
                          ? new Date(selectedBranch.created_at).toLocaleDateString()
                          : "-"
                      }
                    />
                  </div>
                </div>

                <button
                  onClick={() => openEditModal(selectedBranch)}
                  className="rounded-lg border border-yellow-400 px-4 py-2 text-xs font-black tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black"
                >
                  EDIT
                </button>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-gray-500">
                No selected branch yet.
              </div>
            )}
          </div>

          <div className="grid min-h-0 gap-4 lg:grid-cols-[240px_1fr] lg:gap-5">
            <div className="flex h-full min-h-0 flex-col rounded-xl border border-yellow-400/15 bg-black p-4">
              <h2 className="mb-3 text-sm font-black text-white">Filters</h2>

              <input
                type="text"
                placeholder="Search branch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mb-3 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-yellow-400"
              />

              <div className="rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
                <p className="text-[11px] text-gray-500">Logged in as</p>
                <p className="truncate text-xs font-bold text-yellow-400">
                  {profile?.full_name || "-"}
                </p>
              </div>

              <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
                <p className="text-[11px] text-gray-500">Showing</p>
                <p className="text-xs font-bold text-yellow-400">
                  {filteredBranches.length} of {branches.length}
                </p>
              </div>

              <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
                <p className="text-[11px] text-gray-500">Access</p>
                <p className="text-xs font-bold text-yellow-400">
                  Global Admin
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-yellow-400/15 bg-black p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-black text-white">Branch List</h2>

                <p className="text-xs text-gray-500">
                  Total: {filteredBranches.length}
                </p>
              </div>

              <div className="h-[350px] overflow-auto rounded-lg border border-yellow-400/10 lg:h-[270px]">
                <table className="min-w-[900px] w-full border-collapse-separate border-spacing-0 text-xs">
                  <thead className="sticky top-0 z-30 bg-[#080808] text-[10px] uppercase text-gray-500 shadow-[0_2px_0_rgba(250,204,21,0.25)]">
                    <tr>
                      <th className="px-3 py-2 text-left">Code</th>
                      <th className="px-3 py-2 text-left">Branch</th>
                      <th className="px-3 py-2 text-left">City</th>
                      <th className="px-3 py-2 text-left">Province</th>
                      <th className="px-3 py-2 text-left">Address</th>
                      <th className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredBranches.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-3 py-8 text-center text-gray-500"
                        >
                          No branches found.
                        </td>
                      </tr>
                    ) : (
                      filteredBranches.map((branch) => (
                        <tr
                          key={branch.id}
                          onClick={() => setSelectedBranch(branch)}
                          className={`cursor-pointer border-t border-yellow-400/10 hover:bg-yellow-400/10 ${
                            selectedBranch?.id === branch.id
                              ? "bg-yellow-400/10"
                              : ""
                          }`}
                        >
                          <td className="px-3 py-2 font-bold text-yellow-400">
                            {branch.branch_code}
                          </td>
                          <td className="px-3 py-2 font-semibold text-white">
                            {branch.branch_name}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {branch.city || "-"}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {branch.province || "-"}
                          </td>
                          <td className="max-w-[340px] truncate px-3 py-2 text-gray-400">
                            {branch.full_address || "-"}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`rounded-md px-2 py-1 text-[10px] font-black ${
                                branch.is_active
                                  ? "bg-green-900 text-green-300"
                                  : "bg-red-900 text-red-300"
                              }`}
                            >
                              {branch.is_active ? "ACTIVE" : "INACTIVE"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      {showRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-yellow-400/30 bg-black p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-yellow-400">
                  Create Branch
                </h2>
                <p className="text-xs text-gray-400">
                  Add branch details and create its branch admin.
                </p>
              </div>

              <button
                onClick={() => setShowRegisterModal(false)}
                className="rounded-lg border border-yellow-400 px-3 py-1.5 text-xs font-bold text-yellow-400 hover:bg-yellow-400 hover:text-black"
              >
                X
              </button>
            </div>

            <form onSubmit={handleRegisterBranch} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <FormInput
                  placeholder="Branch Code"
                  required
                  value={form.branch_code}
                  onChange={(value) => setForm({ ...form, branch_code: value })}
                />

                <FormInput
                  placeholder="Branch Name"
                  required
                  value={form.branch_name}
                  onChange={(value) => setForm({ ...form, branch_name: value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="City"
                  required
                  value={form.city}
                  onChange={(value) => setForm({ ...form, city: value })}
                />

                <FormInput
                  placeholder="Province"
                  value={form.province}
                  onChange={(value) => setForm({ ...form, province: value })}
                />
              </div>

              <textarea
                placeholder="Full Address"
                value={form.full_address}
                onChange={(e) =>
                  setForm({ ...form, full_address: e.target.value })
                }
                className="h-20 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
              />

              <div className="border-t border-yellow-400/20 pt-4">
                <h3 className="mb-3 text-sm font-black text-yellow-400">
                  Branch Admin Account
                </h3>

                <FormInput
                  placeholder="Admin Full Name"
                  required
                  value={form.admin_full_name}
                  onChange={(value) =>
                    setForm({ ...form, admin_full_name: value })
                  }
                />

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <FormInput
                    type="email"
                    placeholder="Admin Email"
                    required
                    value={form.admin_email}
                    onChange={(value) =>
                      setForm({ ...form, admin_email: value })
                    }
                  />

                  <FormInput
                    placeholder="Admin Username"
                    required
                    value={form.admin_username}
                    onChange={(value) =>
                      setForm({ ...form, admin_username: value })
                    }
                  />
                </div>

                <div className="mt-3">
                  <FormInput
                    type="password"
                    placeholder="Default Password"
                    required
                    value={form.admin_password}
                    onChange={(value) =>
                      setForm({ ...form, admin_password: value })
                    }
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
              >
                CREATE BRANCH & ADMIN
              </button>
            </form>
          </div>
        </div>
      )}

      {showEditModal && selectedBranch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4">
          <div className="w-full max-w-2xl rounded-2xl border border-yellow-400/30 bg-black p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-yellow-400">
                  Edit Branch
                </h2>
                <p className="text-xs text-gray-400">
                  Update branch details and status.
                </p>
              </div>

              <button
                onClick={() => setShowEditModal(false)}
                className="rounded-lg border border-yellow-400 px-3 py-1.5 text-xs font-bold text-yellow-400 hover:bg-yellow-400 hover:text-black"
              >
                X
              </button>
            </div>

            <form onSubmit={handleUpdateBranch} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="Branch Code"
                  required
                  value={editForm.branch_code}
                  onChange={(value) =>
                    setEditForm({ ...editForm, branch_code: value })
                  }
                />

                <FormInput
                  placeholder="Branch Name"
                  required
                  value={editForm.branch_name}
                  onChange={(value) =>
                    setEditForm({ ...editForm, branch_name: value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="City"
                  value={editForm.city}
                  onChange={(value) =>
                    setEditForm({ ...editForm, city: value })
                  }
                />

                <FormInput
                  placeholder="Province"
                  value={editForm.province}
                  onChange={(value) =>
                    setEditForm({ ...editForm, province: value })
                  }
                />
              </div>

              <textarea
                placeholder="Full Address"
                value={editForm.full_address}
                onChange={(e) =>
                  setEditForm({ ...editForm, full_address: e.target.value })
                }
                className="h-20 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
              />

              <select
                value={editForm.is_active ? "active" : "inactive"}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    is_active: e.target.value === "active",
                  })
                }
                className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <button
                type="submit"
                className="w-full rounded-lg bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
              >
                SAVE CHANGES
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value }: { label: string; value: any }) {
  return (
    <div className="rounded-xl border border-yellow-400/15 bg-black p-3">
      <p className="text-[11px] text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-yellow-400">{value}</p>
    </div>
  );
}

function MiniInfo({ label, value }: { label: string; value: any }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className="truncate text-xs font-bold text-white">{value}</p>
    </div>
  );
}

function FormInput({
  type = "text",
  placeholder,
  value,
  required = false,
  onChange,
}: {
  type?: string;
  placeholder: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      required={required}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
    />
  );
}