"use client";

import { useEffect, useMemo, useState } from "react";
import bcrypt from "bcryptjs";
import { supabase } from "@/lib/supabase";
import Sidebar from "@/app/components/Sidebar";

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function isAdminRole(role: string) {
  return role === "developer" || role === "owner" || role === "super_admin";
}

function canAccessEmployeesRole(role: string) {
  return isAdminRole(role) || role === "branch_admin";
}

export default function EmployeesPage() {
  const today = getTodayDate();

  const [profile, setProfile] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    contact_number: "",
    email: "",
    username: "",
    password: "@m1g0sGym!",
    role: "Employee",
    position: "Employee",
    hire_date: today,
  });

  const [editForm, setEditForm] = useState({
    branch_id: "",
    is_active: true,
    role: "",
    position: "",
  });

  useEffect(() => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    const user = JSON.parse(localUser);

    if (!canAccessEmployeesRole(user.role)) {
      window.location.href = "/dashboard";
      return;
    }

    loadInitialData();
  }, []);

  useEffect(() => {
    if (profile) loadEmployees();
  }, [profile, selectedBranch]);

  const isGlobalUser =
    profile?.role === "super_admin" ||
    profile?.role === "owner" ||
    profile?.role === "developer";

  const filteredEmployees = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return employees;

    return employees.filter((employee) => {
      return (
        employee.full_name?.toLowerCase().includes(keyword) ||
        employee.employee_code?.toLowerCase().includes(keyword) ||
        employee.username?.toLowerCase().includes(keyword) ||
        employee.position?.toLowerCase().includes(keyword) ||
        employee.email?.toLowerCase().includes(keyword)
      );
    });
  }, [employees, search]);

  const activeEmployees = employees.filter((employee) => employee.is_active)
    .length;

  const inactiveEmployees = employees.filter((employee) => !employee.is_active)
    .length;

  const branchAdmins = employees.filter(
    (employee) => employee.position === "Branch Admin" || employee.role === "Branch Admin"
  ).length;

  const loadInitialData = async () => {
    const localUser = localStorage.getItem("amigos_user");

    if (!localUser) {
      window.location.href = "/login";
      return;
    }

    const sessionUser = JSON.parse(localUser);

    const { data: profileData } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .select("*, branch:branches(*)")
      .eq("id", sessionUser.id)
      .maybeSingle();

    if (!profileData) {
      localStorage.removeItem("amigos_user");
      window.location.href = "/login";
      return;
    }

    setProfile(profileData);

    if (isAdminRole(profileData.role)) {
      const { data: allBranches } = await supabase
        .schema("amigos")
        .from("branches")
        .select("*")
        .order("branch_name");

      setBranches(allBranches || []);
      setSelectedBranch("all");
    } else {
      setBranches(profileData.branch ? [profileData.branch] : []);
      setSelectedBranch(profileData.branch_id);
    }
  };

  const loadEmployees = async () => {
    let query = supabase
      .schema("amigos")
      .from("employees")
      .select("*, branch:branches(branch_name, city, province)")
      .order("created_at", { ascending: false });

    if (selectedBranch !== "all") {
      query = query.eq("branch_id", selectedBranch);
    }

    const { data } = await query;

    setEmployees(data || []);
    setSelectedEmployee(data && data.length > 0 ? data[0] : null);
  };

  const handleRoleChange = (roleValue: string) => {
    setForm({
      ...form,
      role: roleValue,
      position: roleValue === "Others" ? "" : roleValue,
    });
  };

  const handleEditRoleChange = (roleValue: string) => {
    setEditForm({
      ...editForm,
      role: roleValue,
      position: roleValue === "Others" ? "" : roleValue,
    });
  };

  const getSystemRole = (position: string) => {
    if (position === "Branch Admin") return "branch_admin";
    return "employee";
  };

  const openEditModal = (employee: any) => {
    setSelectedEmployee(employee);
    setEditForm({
      branch_id: employee.branch_id,
      is_active: employee.is_active,
      role: employee.role || "Employee",
      position: employee.position || employee.role || "Employee",
    });
    setShowEditModal(true);
  };

  const handleRegisterEmployee = async (e: React.FormEvent) => {
    e.preventDefault();

    let targetBranchId = selectedBranch;

    if (profile?.role === "branch_admin") {
      targetBranchId = profile.branch_id;
    }

    if (!targetBranchId || targetBranchId === "all") {
      alert("Please select a specific branch before registering an employee.");
      return;
    }

    const cleanUsername = form.username.trim().toLowerCase();
    const hashedPassword = await bcrypt.hash(form.password || "@m1g0sGym!", 10);
    const employeeCode = `EMP-${Date.now()}`;
    const systemRole = getSystemRole(form.role);
    const newUserProfileId = crypto.randomUUID();

    const { error: profileError } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .insert({
        id: newUserProfileId,
        username: cleanUsername,
        password_hash: hashedPassword,
        full_name: form.full_name,
        email: form.email,
        role: systemRole,
        branch_id: targetBranchId,
        is_active: true,
      });

    if (profileError) {
      alert(profileError.message);
      return;
    }

    const { error: employeeError } = await supabase
      .schema("amigos")
      .from("employees")
      .insert({
        employee_code: employeeCode,
        full_name: form.full_name,
        contact_number: form.contact_number,
        email: form.email,
        login_email: form.email,
        username: cleanUsername,
        password_hash: hashedPassword,
        role: form.role,
        position: form.position,
        hire_date: form.hire_date,
        branch_id: targetBranchId,
        is_active: true,
        created_by: profile?.id,
      });

    if (employeeError) {
      await supabase
        .schema("amigos")
        .from("user_profiles")
        .delete()
        .eq("id", newUserProfileId);

      alert(employeeError.message);
      return;
    }

    setForm({
      full_name: "",
      contact_number: "",
      email: "",
      username: "",
      password: "@m1g0sGym!",
      role: "Employee",
      position: "Employee",
      hire_date: today,
    });

    setShowRegisterModal(false);
    await loadEmployees();
    alert("Employee registered successfully!");
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedEmployee) return;

    let targetBranchId = editForm.branch_id;

    if (profile?.role === "branch_admin") {
      targetBranchId = profile.branch_id;
    }

    const systemRole = getSystemRole(editForm.role);

    const { error: employeeError } = await supabase
      .schema("amigos")
      .from("employees")
      .update({
        branch_id: targetBranchId,
        is_active: editForm.is_active,
        role: editForm.role,
        position: editForm.position,
      })
      .eq("id", selectedEmployee.id);

    if (employeeError) {
      alert(employeeError.message);
      return;
    }

    const { error: profileError } = await supabase
      .schema("amigos")
      .from("user_profiles")
      .update({
        branch_id: targetBranchId,
        is_active: editForm.is_active,
        role: systemRole,
      })
      .eq("username", selectedEmployee.username);

    if (profileError) {
      alert(profileError.message);
      return;
    }

    setShowEditModal(false);
    await loadEmployees();
    alert("Employee updated successfully!");
  };

  return (
    <main className="flex h-screen overflow-hidden bg-[#050505] text-white">
      <Sidebar active="Employees" />

      <section className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-[70px] items-center justify-between border-b border-yellow-400/10 bg-black px-5">
          <div>
            <h1 className="text-2xl font-black text-white">Employees</h1>
            <p className="mt-1 text-xs text-gray-400">
              Manage employees, accounts, access, and branch assignments.
            </p>
          </div>

          <button
            onClick={() => setShowRegisterModal(true)}
            className="rounded-lg bg-yellow-400 px-4 py-2 text-xs font-black tracking-widest text-black transition hover:bg-yellow-300"
          >
            + REGISTER
          </button>
        </header>

        <div className="grid flex-1 grid-rows-[64px_190px_1fr] gap-5 overflow-hidden p-4">
          <div className="grid grid-cols-4 gap-5">
            <StatCard label="Total" value={employees.length} />
            <StatCard label="Active" value={activeEmployees} />
            <StatCard label="Inactive" value={inactiveEmployees} />
            <StatCard label="Branch Admins" value={branchAdmins} />
          </div>

          <div className="flex h-full min-h-0 flex-col rounded-xl border border-yellow-400/15 bg-black p-4">
            {selectedEmployee ? (
              <div className="flex h-full items-center gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-yellow-400/30 bg-yellow-400/10 text-3xl font-black text-yellow-400">
                  {selectedEmployee.full_name?.charAt(0)}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] uppercase tracking-widest text-gray-500">
                    Selected Employee
                  </p>

                  <h2 className="truncate text-2xl font-black text-white">
                    {selectedEmployee.full_name}
                  </h2>

                  <p className="mt-1 text-xs font-bold text-yellow-400">
                    {selectedEmployee.employee_code}
                  </p>

                  <div className="mt-4 grid grid-cols-5 gap-3">
                    <MiniInfo
                      label="Username"
                      value={selectedEmployee.username || "-"}
                    />
                    <MiniInfo
                      label="Position"
                      value={selectedEmployee.position || selectedEmployee.role}
                    />
                    <MiniInfo
                      label="Branch"
                      value={selectedEmployee.branch?.branch_name || "-"}
                    />
                    <MiniInfo
                      label="Hire Date"
                      value={selectedEmployee.hire_date || "-"}
                    />
                    <MiniInfo
                      label="Status"
                      value={selectedEmployee.is_active ? "Active" : "Inactive"}
                    />
                  </div>
                </div>

                <button
                  onClick={() => openEditModal(selectedEmployee)}
                  className="rounded-lg border border-yellow-400 px-4 py-2 text-xs font-black tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black"
                >
                  EDIT
                </button>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-gray-500">
                No selected employee yet.
              </div>
            )}
          </div>

          <div className="grid min-h-0 grid-cols-[240px_1fr] gap-5">
            <div className="flex h-full min-h-0 flex-col rounded-xl border border-yellow-400/15 bg-black p-4">
              <h2 className="mb-3 text-sm font-black text-white">Filters</h2>

              <input
                type="text"
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mb-3 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-yellow-400"
              />

              {isGlobalUser && (
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-yellow-400"
                >
                  <option value="all">All Branches</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </option>
                  ))}
                </select>
              )}

              {!isGlobalUser && (
                <div className="rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
                  <p className="text-[11px] text-gray-500">Branch</p>
                  <p className="text-xs font-bold text-yellow-400">
                    {profile?.branch?.branch_name}
                  </p>
                </div>
              )}

              <div className="mt-3 rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
                <p className="text-[11px] text-gray-500">Showing</p>
                <p className="text-xs font-bold text-yellow-400">
                  {filteredEmployees.length} of {employees.length}
                </p>
              </div>
            </div>

            <div className="flex h-full min-h-0 flex-col rounded-xl border border-yellow-400/15 bg-black p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-black text-white">
                  Employee List
                </h2>
                <p className="text-xs text-gray-500">
                  Total: {filteredEmployees.length}
                </p>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-yellow-400/10">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-20 bg-[#080808] text-[10px] uppercase text-gray-500 shadow-[0_2px_0_rgba(250,204,21,0.12)]">
                    <tr>
                      <th className="px-3 py-2 text-left">Code</th>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">Username</th>
                      <th className="px-3 py-2 text-left">Position</th>
                      <th className="px-3 py-2 text-left">Branch</th>
                      <th className="px-3 py-2 text-left">Hire Date</th>
                      <th className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-3 py-8 text-center text-gray-500"
                        >
                          No employees found.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((employee) => (
                        <tr
                          key={employee.id}
                          onClick={() => setSelectedEmployee(employee)}
                          className={`cursor-pointer border-t border-yellow-400/10 hover:bg-yellow-400/10 ${
                            selectedEmployee?.id === employee.id
                              ? "bg-yellow-400/10"
                              : ""
                          }`}
                        >
                          <td className="px-3 py-2 font-bold text-yellow-400">
                            {employee.employee_code}
                          </td>
                          <td className="px-3 py-2 font-semibold text-white">
                            {employee.full_name}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {employee.username || "-"}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {employee.position || employee.role}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {employee.branch?.branch_name || "-"}
                          </td>
                          <td className="px-3 py-2 text-gray-400">
                            {employee.hire_date || "-"}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-md px-2 py-1 text-[10px] font-black ${
                                employee.is_active
                                  ? "bg-green-900 text-green-300"
                                  : "bg-red-900 text-red-300"
                              }`}
                            >
                              {employee.is_active ? "ACTIVE" : "INACTIVE"}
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
                  Register Employee
                </h2>
                <p className="text-xs text-gray-400">
                  Add employee details and login credentials.
                </p>
              </div>

              <button
                onClick={() => setShowRegisterModal(false)}
                className="rounded-lg border border-yellow-400 px-3 py-1.5 text-xs font-bold text-yellow-400 hover:bg-yellow-400 hover:text-black"
              >
                X
              </button>
            </div>

            <form onSubmit={handleRegisterEmployee} className="space-y-3">
              <FormInput
                placeholder="Full Name"
                required
                value={form.full_name}
                onChange={(value) => setForm({ ...form, full_name: value })}
              />

              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="Contact Number"
                  value={form.contact_number}
                  onChange={(value) =>
                    setForm({ ...form, contact_number: value })
                  }
                />

                <FormInput
                  type="email"
                  placeholder="Login Email"
                  required
                  value={form.email}
                  onChange={(value) => setForm({ ...form, email: value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="Username"
                  required
                  value={form.username}
                  onChange={(value) => setForm({ ...form, username: value })}
                />

                <FormInput
                  type="password"
                  placeholder="Temporary Password"
                  required
                  value={form.password}
                  onChange={(value) => setForm({ ...form, password: value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.role}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  <option value="Employee">Employee</option>
                  <option value="Front Desk">Front Desk</option>
                  <option value="Trainer">Trainer</option>
                  <option value="Cashier">Cashier</option>
                  <option value="Branch Admin">Branch Admin</option>
                  <option value="Others">Others</option>
                </select>

                <FormInput
                  placeholder="Position"
                  required
                  value={form.position}
                  onChange={(value) => setForm({ ...form, position: value })}
                />
              </div>

              <input
                type="date"
                required
                value={form.hire_date}
                onChange={(e) =>
                  setForm({ ...form, hire_date: e.target.value })
                }
                className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
              />

              {isGlobalUser && (
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  required
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  <option value="all">Select Branch</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </option>
                  ))}
                </select>
              )}

              {!isGlobalUser && (
                <div className="rounded-lg border border-yellow-400/20 bg-zinc-950 px-3 py-3">
                  <p className="text-xs text-gray-400">Assigned Branch</p>
                  <p className="text-sm font-bold text-yellow-400">
                    {profile?.branch?.branch_name}
                  </p>
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
              >
                REGISTER EMPLOYEE
              </button>
            </form>
          </div>
        </div>
      )}

      {showEditModal && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4">
          <div className="w-full max-w-2xl rounded-2xl border border-yellow-400/30 bg-black p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-yellow-400">
                  Edit Employee
                </h2>
                <p className="text-xs text-gray-400">
                  Update employee access, branch, and status.
                </p>
              </div>

              <button
                onClick={() => setShowEditModal(false)}
                className="rounded-lg border border-yellow-400 px-3 py-1.5 text-xs font-bold text-yellow-400 hover:bg-yellow-400 hover:text-black"
              >
                X
              </button>
            </div>

            <form onSubmit={handleUpdateEmployee} className="space-y-3">
              <div className="rounded-lg border border-yellow-400/20 bg-zinc-950 px-3 py-3">
                <p className="text-xs text-gray-400">Employee</p>
                <p className="text-sm font-bold text-yellow-400">
                  {selectedEmployee.full_name}
                </p>
              </div>

              {isGlobalUser && (
                <select
                  value={editForm.branch_id}
                  onChange={(e) =>
                    setEditForm({ ...editForm, branch_id: e.target.value })
                  }
                  required
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </option>
                  ))}
                </select>
              )}

              {!isGlobalUser && (
                <div className="rounded-lg border border-yellow-400/20 bg-zinc-950 px-3 py-3">
                  <p className="text-xs text-gray-400">Assigned Branch</p>
                  <p className="text-sm font-bold text-yellow-400">
                    {profile?.branch?.branch_name}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editForm.role}
                  onChange={(e) => handleEditRoleChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  <option value="Employee">Employee</option>
                  <option value="Front Desk">Front Desk</option>
                  <option value="Trainer">Trainer</option>
                  <option value="Cashier">Cashier</option>
                  <option value="Branch Admin">Branch Admin</option>
                  <option value="Others">Others</option>
                </select>

                <FormInput
                  placeholder="Position"
                  required
                  value={editForm.position}
                  onChange={(value) =>
                    setEditForm({ ...editForm, position: value })
                  }
                />
              </div>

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