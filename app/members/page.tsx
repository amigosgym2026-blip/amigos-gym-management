"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "react-qr-code";
import { supabase } from "@/lib/supabase";
import Sidebar from "@/app/components/Sidebar";

const QR_BACKGROUND_SRC = "/images/Amigos QR Background.png";

function getTodayDate() {
  return new Date().toISOString().split("T")[0];
}

function addDays(dateString: string, days: number) {
  const date = new Date(dateString);
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

function addMonths(dateString: string, months: number) {
  const date = new Date(dateString);
  date.setMonth(date.getMonth() + months);
  return date.toISOString().split("T")[0];
}

function computeEndDate(startDate: string, packageValue: string) {
  if (!startDate) return "";

  switch (packageValue) {
    case "Daily":
      return addDays(startDate, 1);
    case "1MONTH":
      return addMonths(startDate, 1);
    case "3MOS":
      return addMonths(startDate, 3);
    case "6MOS":
      return addMonths(startDate, 6);
    case "12MOS":
      return addMonths(startDate, 12);
    default:
      return startDate;
  }
}

function isGlobalRole(role: string) {
  return role === "developer" || role === "owner" || role === "super_admin";
}

function isExpired(endDate: string) {
  if (!endDate) return false;

  const today = new Date();
  const end = new Date(endDate);

  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  return end < today;
}

function isForRenewal(endDate: string) {
  if (!endDate) return false;

  const today = new Date();
  const end = new Date(endDate);

  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil(
    (end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  return diffDays >= 0 && diffDays <= 7;
}

export default function MembersPage() {
  const today = getTodayDate();

  const [profile, setProfile] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  const [selectedBranch, setSelectedBranch] = useState("all");
  const [members, setMembers] = useState<any[]>([]);
  const [selectedMember, setSelectedMember] = useState<any>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [search, setSearch] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    contact_number: "",
    email: "",
    start_date: today,
    end_date: computeEndDate(today, "12MOS"),
    acknowledgement_receipt_no: "",
    official_receipt_no: "",
    contract_no: "",
    amount: "",
    mode_of_payment: "Cash",
    package: "12MOS",
    coach_name: "",
    remarks: "",
  });

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (profile) {
      loadMembers();
      loadEmployees();
    }
  }, [profile, selectedBranch]);

  const isGlobalUser = isGlobalRole(profile?.role);

  const filteredMembers = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return members;

    return members.filter((member) => {
      return (
        member.full_name?.toLowerCase().includes(keyword) ||
        member.member_code?.toLowerCase().includes(keyword) ||
        member.contact_number?.toLowerCase().includes(keyword) ||
        member.email?.toLowerCase().includes(keyword)
      );
    });
  }, [members, search]);

  const activeMembers = members.filter(
    (member) => member.status === "active" && !isExpired(member.end_date)
  ).length;

  const renewalMembers = members.filter((member) =>
    isForRenewal(member.end_date)
  ).length;

  const expiredMembers = members.filter((member) =>
    isExpired(member.end_date)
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

    if (isGlobalRole(profileData.role)) {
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

      if (profileData.role === "employee") {
        setForm((prev) => ({
          ...prev,
          coach_name: profileData.full_name || "",
        }));
      }
    }
  };

  const loadEmployees = async () => {
    if (!profile) return;

    let targetBranchId = selectedBranch;

    if (!isGlobalRole(profile.role)) {
      targetBranchId = profile.branch_id;
    }

    if (!targetBranchId || targetBranchId === "all") {
      setEmployees([]);
      return;
    }

    const { data } = await supabase
      .schema("amigos")
      .from("employees")
      .select("*")
      .eq("branch_id", targetBranchId)
      .eq("is_active", true)
      .order("full_name");

    setEmployees(data || []);
  };

  const loadMembers = async () => {
    let query = supabase
      .schema("amigos")
      .from("members")
      .select("*, branch:branches(branch_name, city, province)")
      .order("created_at", { ascending: false });

    if (selectedBranch !== "all") {
      query = query.eq("branch_id", selectedBranch);
    }

    const { data } = await query;

    setMembers(data || []);
    setSelectedMember(data && data.length > 0 ? data[0] : null);
  };

  const handlePackageChange = (packageValue: string) => {
    setForm({
      ...form,
      package: packageValue,
      end_date: computeEndDate(form.start_date, packageValue),
    });
  };

  const handleStartDateChange = (startDate: string) => {
    setForm({
      ...form,
      start_date: startDate,
      end_date: computeEndDate(startDate, form.package),
    });
  };

  const downloadQR = () => {
    const svg = document.getElementById("member-qr");

    if (!svg || !selectedMember) {
      alert("No QR selected.");
      return;
    }

    const serializer = new XMLSerializer();
    const svgData = serializer.serializeToString(svg);

    const qrBlob = new Blob([svgData], {
      type: "image/svg+xml;charset=utf-8",
    });

    const qrUrl = URL.createObjectURL(qrBlob);

    const bgImage = new Image();
    const qrImage = new Image();

    bgImage.crossOrigin = "anonymous";
    qrImage.crossOrigin = "anonymous";

    bgImage.src = QR_BACKGROUND_SRC;
    qrImage.src = qrUrl;

    bgImage.onerror = () => {
      URL.revokeObjectURL(qrUrl);
      alert(
        "QR background not found. Put it in public/images/Amigos QR Background.png"
      );
    };

    qrImage.onerror = () => {
      URL.revokeObjectURL(qrUrl);
      alert("QR image failed to load.");
    };

    bgImage.onload = () => {
      qrImage.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        if (!ctx) {
          URL.revokeObjectURL(qrUrl);
          return;
        }

        canvas.width = 1024;
        canvas.height = 1024;

        ctx.drawImage(bgImage, 0, 0, 1024, 1024);

        const qrX = 325;
        const qrY = 385;
        const qrSize = 375;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(qrX - 22, qrY - 22, qrSize + 44, qrSize + 44);
        ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

        ctx.fillStyle = "#facc15";
        ctx.font = "bold 34px Arial";
        ctx.textAlign = "center";
        ctx.fillText(selectedMember.member_code || "", 512, 865);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 30px Arial";
        ctx.fillText(selectedMember.full_name || "", 512, 910);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 22px Arial";
        ctx.fillText(selectedMember.branch?.branch_name || "", 512, 945);

        const pngFile = canvas.toDataURL("image/png");
        const downloadLink = document.createElement("a");

        downloadLink.download = `${selectedMember.member_code}-qr.png`;
        downloadLink.href = pngFile;
        downloadLink.click();

        URL.revokeObjectURL(qrUrl);
      };
    };
  };

  const handleRegisterMember = async (e: React.FormEvent) => {
    e.preventDefault();

    let targetBranchId = selectedBranch;
    let assignedCoach = form.coach_name;

    if (profile?.role === "branch_admin") {
      targetBranchId = profile.branch_id;
    }

    if (profile?.role === "employee") {
      targetBranchId = profile.branch_id;
      assignedCoach = profile.full_name;
    }

    if (!targetBranchId || targetBranchId === "all") {
      alert("Please select a specific branch before registering a member.");
      return;
    }

    if (!assignedCoach) {
      alert("Please select coach or assigned employee.");
      return;
    }

    const memberCode = `AMG-${Date.now()}`;

    const { error } = await supabase.schema("amigos").from("members").insert({
      member_code: memberCode,
      full_name: form.full_name,
      contact_number: form.contact_number,
      email: form.email,
      membership_plan: form.package,
      start_date: form.start_date,
      end_date: form.end_date,
      acknowledgement_receipt_no: form.acknowledgement_receipt_no,
      official_receipt_no: form.official_receipt_no,
      contract_no: form.contract_no,
      amount: form.amount ? Number(form.amount) : null,
      mode_of_payment: form.mode_of_payment,
      package: form.package,
      coach_name: assignedCoach,
      remarks: form.remarks,
      status: "active",
      branch_id: targetBranchId,
      created_by: profile?.id,
    });

    if (error) {
      alert(error.message);
      return;
    }

    setForm({
      full_name: "",
      contact_number: "",
      email: "",
      start_date: today,
      end_date: computeEndDate(today, "12MOS"),
      acknowledgement_receipt_no: "",
      official_receipt_no: "",
      contract_no: "",
      amount: "",
      mode_of_payment: "Cash",
      package: "12MOS",
      coach_name: profile?.role === "employee" ? profile.full_name : "",
      remarks: "",
    });

    setShowRegisterModal(false);
    await loadMembers();
    alert("Member registered successfully!");
  };

  return (
    <main className="flex h-screen overflow-hidden bg-[#050505] text-white">
      <Sidebar active="Members" />

      <section className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-[70px] items-center justify-between border-b border-yellow-400/10 bg-black px-5">
          <div>
            <h1 className="text-2xl font-black text-white">Members</h1>
            <p className="mt-1 text-xs text-gray-400">
              Manage members, QR codes, plans, and membership validity.
            </p>
          </div>

          <button
            onClick={() => setShowRegisterModal(true)}
            className="rounded-lg bg-yellow-400 px-4 py-2 text-xs font-black tracking-widest text-black transition hover:bg-yellow-300"
          >
            + REGISTER
          </button>
        </header>

        <div className="grid flex-1 grid-rows-[64px_210px_1fr] gap-5 overflow-hidden p-4">
          <div className="grid grid-cols-4 gap-3">
            <StatCard label="Total" value={members.length} />
            <StatCard label="Active" value={activeMembers} />
            <StatCard label="Renewal" value={renewalMembers} />
            <StatCard label="Expired" value={expiredMembers} />
          </div>

          
            <div className="grid min-h-0 grid-cols-[1fr_220px] gap-5">
            <div className="rounded-xl border border-yellow-400/15 bg-black p-4">
              {selectedMember ? (
                <div className="flex h-full items-center gap-5">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-yellow-400/30 bg-yellow-400/10 text-3xl font-black text-yellow-400">
                    {selectedMember.full_name?.charAt(0)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] uppercase tracking-widest text-gray-500">
                      Selected Member
                    </p>

                    <h2 className="truncate text-2xl font-black text-white">
                      {selectedMember.full_name}
                    </h2>

                    <p className="mt-1 text-xs font-bold text-yellow-400">
                      {selectedMember.member_code}
                    </p>

                    <div className="mt-4 grid grid-cols-5 gap-3">
                      <MiniInfo
                        label="Plan"
                        value={
                          selectedMember.package ||
                          selectedMember.membership_plan ||
                          "-"
                        }
                      />
                      <MiniInfo
                        label="Amount"
                        value={`₱${selectedMember.amount || 0}`}
                      />
                      <MiniInfo
                        label="Branch"
                        value={selectedMember.branch?.branch_name || "-"}
                      />
                      <MiniInfo
                        label="Coach"
                        value={selectedMember.coach_name || "-"}
                      />
                      <MiniInfo
                        label="End Date"
                        value={selectedMember.end_date || "-"}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-gray-500">
                  No selected member yet.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-yellow-400/15 bg-black p-3 text-center">
              {selectedMember ? (
                <div className="flex h-full flex-col">
                  <p className="mb-2 text-xs font-black uppercase tracking-widest text-yellow-400">
                    Member QR
                  </p>

                  <div className="mx-auto w-fit rounded-xl bg-white p-2">
                    <QRCode
                      id="member-qr"
                      size={86}
                      value={JSON.stringify({
                        type: "member",
                        member_code: selectedMember.member_code,
                        full_name: selectedMember.full_name,
                        branch: selectedMember.branch?.branch_name,
                      })}
                    />
                  </div>

                  <p className="mt-2 truncate text-xs font-bold text-white">
                    {selectedMember.full_name}
                  </p>

                  <p className="truncate text-[10px] text-yellow-400">
                    {selectedMember.member_code}
                  </p>

                  <button
                    onClick={downloadQR}
                    className="mt-auto w-full rounded-lg bg-yellow-400 px-3 py-2 text-[11px] font-black text-black hover:bg-yellow-300"
                  >
                    DOWNLOAD QR
                  </button>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-gray-500">
                  Select member
                </div>
              )}
            </div>
          </div>

          <div className="grid min-h-0 grid-cols-[240px_1fr] gap-5">
            <div className="rounded-xl border border-yellow-400/15 bg-black p-4">
              <h2 className="mb-3 text-sm font-black text-white">Filters</h2>

              <input
                type="text"
                placeholder="Search member..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="mb-3 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-2 text-xs text-white outline-none focus:border-yellow-400"
              />

              {isGlobalUser && (
                <select
                  value={selectedBranch}
                  onChange={(e) => {
                    setSelectedBranch(e.target.value);
                    setForm({ ...form, coach_name: "" });
                  }}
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
                  {filteredMembers.length} of {members.length}
                </p>
              </div>
            </div>

            <div className="flex h-full min-h-0 flex-col rounded-xl border border-yellow-400/15 bg-black p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-black text-white">Member List</h2>
                <p className="text-xs text-gray-500">
                  Total: {filteredMembers.length}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto rounded-lg border border-yellow-400/10">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 z-10 bg-zinc-950 text-[10px] uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Code</th>
                      <th className="px-3 py-2 text-left">Name</th>
                      <th className="px-3 py-2 text-left">Contact</th>
                      <th className="px-3 py-2 text-left">Plan</th>
                      <th className="px-3 py-2 text-left">Amount</th>
                      <th className="px-3 py-2 text-left">Coach</th>
                      <th className="px-3 py-2 text-left">Branch</th>
                      <th className="px-3 py-2 text-left">Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredMembers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-3 py-8 text-center text-gray-500"
                        >
                          No members found.
                        </td>
                      </tr>
                    ) : (
                      filteredMembers.map((member) => {
                        const expired = isExpired(member.end_date);
                        const renewal = isForRenewal(member.end_date);

                        return (
                          <tr
                            key={member.id}
                            onClick={() => setSelectedMember(member)}
                            className={`cursor-pointer border-t border-yellow-400/10 hover:bg-yellow-400/10 ${
                              selectedMember?.id === member.id
                                ? "bg-yellow-400/10"
                                : ""
                            }`}
                          >
                            <td className="px-3 py-2 font-bold text-yellow-400">
                              {member.member_code}
                            </td>
                            <td className="px-3 py-2 font-semibold text-white">
                              {member.full_name}
                            </td>
                            <td className="px-3 py-2 text-gray-400">
                              {member.contact_number || "-"}
                            </td>
                            <td className="px-3 py-2 text-gray-400">
                              {member.package ||
                                member.membership_plan ||
                                "-"}
                            </td>
                            <td className="px-3 py-2 text-gray-400">
                              ₱{member.amount || 0}
                            </td>
                            <td className="px-3 py-2 text-gray-400">
                              {member.coach_name || "-"}
                            </td>
                            <td className="px-3 py-2 text-gray-400">
                              {member.branch?.branch_name || "-"}
                            </td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-md px-2 py-1 text-[10px] font-black ${
                                  expired
                                    ? "bg-red-900 text-red-300"
                                    : renewal
                                    ? "bg-yellow-900 text-yellow-300"
                                    : "bg-green-900 text-green-300"
                                }`}
                              >
                                {expired
                                  ? "EXPIRED"
                                  : renewal
                                  ? "RENEWAL"
                                  : "ACTIVE"}
                              </span>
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
        </div>
      </section>

      {showRegisterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 px-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-yellow-400/30 bg-black p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-black text-yellow-400">
                  Register Member
                </h2>
                <p className="text-xs text-gray-400">
                  Add membership and sales details.
                </p>
              </div>

              <button
                onClick={() => setShowRegisterModal(false)}
                className="rounded-lg border border-yellow-400 px-3 py-1.5 text-xs font-bold text-yellow-400 hover:bg-yellow-400 hover:text-black"
              >
                X
              </button>
            </div>

            <form onSubmit={handleRegisterMember} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="Acknowledgement Receipt"
                  value={form.acknowledgement_receipt_no}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      acknowledgement_receipt_no: value,
                    })
                  }
                />

                <FormInput
                  placeholder="Official Receipt"
                  value={form.official_receipt_no}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      official_receipt_no: value,
                    })
                  }
                />
              </div>

              <FormInput
                placeholder="Contract No."
                value={form.contract_no}
                onChange={(value) =>
                  setForm({
                    ...form,
                    contract_no: value,
                  })
                }
              />

              <FormInput
                placeholder="Full Name"
                value={form.full_name}
                required
                onChange={(value) =>
                  setForm({
                    ...form,
                    full_name: value,
                  })
                }
              />

              <div className="grid grid-cols-2 gap-3">
                <FormInput
                  placeholder="Contact Number"
                  value={form.contact_number}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      contact_number: value,
                    })
                  }
                />

                <FormInput
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      email: value,
                    })
                  }
                />
              </div>

              {isGlobalUser && (
                <select
                  value={selectedBranch}
                  onChange={(e) => {
                    setSelectedBranch(e.target.value);
                    setForm({ ...form, coach_name: "" });
                  }}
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

              {profile?.role === "employee" ? (
                <div className="rounded-lg border border-yellow-400/20 bg-zinc-950 px-3 py-3">
                  <p className="text-xs text-gray-400">Assigned Employee</p>
                  <p className="text-sm font-bold text-yellow-400">
                    {profile?.full_name}
                  </p>
                </div>
              ) : (
                <select
                  value={form.coach_name}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      coach_name: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  <option value="">
                    {selectedBranch === "all"
                      ? "Select branch first"
                      : "Select Coach / Employee"}
                  </option>

                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.full_name}>
                      {employee.full_name}{" "}
                      {employee.position ? `- ${employee.position}` : ""}
                    </option>
                  ))}
                </select>
              )}

              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.package}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                >
                  <option value="Daily">Daily</option>
                  <option value="1MONTH">1 Month</option>
                  <option value="3MOS">3 Months</option>
                  <option value="6MOS">6 Months</option>
                  <option value="12MOS">12 Months</option>
                </select>

                <FormInput
                  type="number"
                  placeholder="Price Amount"
                  value={form.amount}
                  onChange={(value) =>
                    setForm({
                      ...form,
                      amount: value,
                    })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={form.start_date}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                />

                <input
                  type="date"
                  value={form.end_date}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      end_date: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
                />
              </div>

              <textarea
                placeholder="Remarks"
                value={form.remarks}
                onChange={(e) =>
                  setForm({
                    ...form,
                    remarks: e.target.value,
                  })
                }
                className="h-20 w-full rounded-lg border border-gray-700 bg-zinc-950 px-3 py-3 text-sm text-white outline-none focus:border-yellow-400"
              />

              <button
                type="submit"
                className="w-full rounded-lg bg-yellow-400 px-4 py-3 text-sm font-black tracking-widest text-black transition hover:bg-yellow-300"
              >
                REGISTER MEMBER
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