"use client";

import { useEffect, useState } from "react";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/lib/supabase";
import Sidebar from "@/app/components/Sidebar";

function isGlobalRole(role: string) {
  return role === "super_admin" || role === "owner" || role === "developer";
}

function formatPeso(amount: number) {
  return `₱${Number(amount || 0).toLocaleString("en-PH")}`;
}

function toDateString(date: Date | null) {
  if (!date) return new Date().toISOString().split("T")[0];
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().split("T")[0];
}

function getTodayDate() {
  return toDateString(new Date());
}

function getMonthStartDateObject() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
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

function buildMonthlySalesTrend(members: any[]) {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  const salesByMonth = months.map((month) => ({
    month,
    sales: 0,
  }));

  members.forEach((member) => {
    if (!member.start_date) return;

    const date = new Date(member.start_date);
    const monthIndex = date.getMonth();

    if (monthIndex >= 0 && monthIndex <= 11) {
      salesByMonth[monthIndex].sales += Number(member.amount || 0);
    }
  });

  return salesByMonth;
}

function buildHourlyCheckinTrend(rows: any[]) {
  const hours = Array.from({ length: 24 }).map((_, hour) => ({
    hour: hour === 0 ? "12 AM" 
    : hour < 12 ? `${hour} AM`
    : hour === 12
    ? "12 PM"
    : `${hour - 12} PM`,
    checkins: 0,
  }));

  rows.forEach((row) => {
    if (!row.attendance_time) return;

    const date = new Date(row.attendance_time);
    const hour = date.getHours();

    hours[hour].checkins += 1;
  });

  return hours;
}

const tooltipStyle = {
  backgroundColor: "#050505",
  border: "1px solid rgba(250,204,21,0.35)",
  borderRadius: "10px",
  color: "#ffffff",
  fontSize: "12px",
};

export default function DashboardPage() {
  const [profile, setProfile] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState("all");

  const [dateFrom, setDateFrom] = useState<Date | null>(
    getMonthStartDateObject()
  );
  const [dateTo, setDateTo] = useState<Date | null>(new Date());

  const [members, setMembers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<any[]>([]);
  const [todayLogs, setTodayLogs] = useState<any[]>([]);
  const [rangeMembers, setRangeMembers] = useState<any[]>([]);

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (profile) loadDashboardData();
  }, [profile, selectedBranch, dateFrom, dateTo]);

  const isGlobalUser = isGlobalRole(profile?.role || "");
  const isEmployee = profile?.role === "employee";

  const dateFromString = toDateString(dateFrom);
  const dateToString = toDateString(dateTo);

  const loadDashboard = async () => {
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
      setSelectedBranch(profileData.branch?.id || profileData.branch_id || "");
    }
  };

  const applyBranchFilter = (query: any) => {
    if (isGlobalUser) {
      if (selectedBranch !== "all") return query.eq("branch_id", selectedBranch);
      return query;
    }

    return query.eq("branch_id", profile?.branch_id);
  };

  const loadDashboardData = async () => {
    const today = getTodayDate();

    let membersQuery = supabase
      .schema("amigos")
      .from("members")
      .select("*, branch:branches(branch_name)")
      .gte("start_date", dateFromString)
      .lte("start_date", dateToString)
      .order("created_at", { ascending: false });

    membersQuery = applyBranchFilter(membersQuery);
    const { data: membersData } = await membersQuery;

    let employeesQuery = supabase
      .schema("amigos")
      .from("employees")
      .select("*, branch:branches(branch_name)")
      .order("created_at", { ascending: false });

    employeesQuery = applyBranchFilter(employeesQuery);
    const { data: employeesData } = await employeesQuery;

    let attendanceQuery = supabase
      .schema("amigos")
      .from("attendance_logs")
      .select("*")
      .gte("attendance_time", `${dateFromString}T00:00:00`)
      .lte("attendance_time", `${dateToString}T23:59:59`)
      .order("attendance_time", { ascending: false });

    attendanceQuery = applyBranchFilter(attendanceQuery);
    const { data: attendanceData } = await attendanceQuery;

    let todayAttendanceQuery = supabase
      .schema("amigos")
      .from("attendance_logs")
      .select("*")
      .gte("attendance_time", `${today}T00:00:00`)
      .lte("attendance_time", `${today}T23:59:59`);

    todayAttendanceQuery = applyBranchFilter(todayAttendanceQuery);
    const { data: todayAttendanceData } = await todayAttendanceQuery;

    setMembers(membersData || []);
    setEmployees(employeesData || []);
    setAttendanceLogs(attendanceData || []);
    setTodayLogs(todayAttendanceData || []);
    setRangeMembers(membersData || []);
  };

  const totalMembers = members.length;

  const activeMembers = members.filter(
    (member) => member.status === "active" && !isExpired(member.end_date)
  ).length;

  const expiredMembers = members.filter((member) =>
    isExpired(member.end_date)
  ).length;

  const renewalMembers = members.filter((member) =>
    isForRenewal(member.end_date)
  ).length;

  const salesTrendData = buildMonthlySalesTrend(members);

  const filteredSales = members.reduce(
    (total, member) => total + Number(member.amount || 0),
    0
  );

  const branchChartData = Object.entries(
    members.reduce((acc: any, member) => {
      const branchName = member.branch?.branch_name || "No Branch";
      acc[branchName] = (acc[branchName] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const planChartData = Object.entries(
    members.reduce((acc: any, member) => {
      const plan = member.package || member.membership_plan || "No Plan";

      if (!acc[plan]) acc[plan] = { plan, members: 0, revenue: 0 };

      acc[plan].members += 1;
      acc[plan].revenue += Number(member.amount || 0);

      return acc;
    }, {})
  ).map(([, value]) => value);

  const statusChartData = [
    { name: "Active", value: activeMembers },
    { name: "Renewal", value: renewalMembers },
    { name: "Expired", value: expiredMembers },
  ];

  const checkinTrendData = buildDailyTrend(attendanceLogs, "attendance_time");
  const newMembersTrendData = buildDailyTrend(members, "created_at");
  const hourlyCheckinData = buildHourlyCheckinTrend(attendanceLogs);

  const peakHour =
  [...hourlyCheckinData].sort(
    (a, b) => b.checkins - a.checkins
  )[0];

  const resetDateFilter = () => {
    setDateFrom(getMonthStartDateObject());
    setDateTo(new Date());
  };

  return (
    <main className="flex min-h-screen bg-[#050505] text-white">
      <Sidebar active="Dashboard" />

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-[86px] flex-col gap-4 border-b border-yellow-400/10 bg-black px-4 py-4 lg:flex-row lg:items-center lg:justify-between lg:px-5">
          <div>
            <h1 className="text-xl font-black text-white sm:text-2xl">Dashboard</h1>

            <p className="mt-1 text-xs text-gray-400">
              Welcome back,{" "}
              <span className="font-bold text-yellow-400">
                {profile?.full_name}
              </span>
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:grid-cols-none lg:flex lg:items-end">
            {isGlobalUser ? (
              <div>
                <label className="mb-1 block text-[11px] text-gray-500">
                  Branch
                </label>

                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="h-9 w-full rounded-lg border border-yellow-400/30 bg-black px-3 text-xs font-bold text-yellow-400 outline-none lg:w-44"
                >
                  <option value="all">All Branches</option>

                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.branch_name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="rounded-lg border border-yellow-400/20 bg-black px-3 py-2">
                <p className="text-[11px] text-gray-500">Branch</p>
                <p className="text-xs font-bold text-yellow-400">
                  {profile?.branch?.branch_name}
                </p>
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] text-gray-500">
                Date From
              </label>

              <DatePicker
                selected={dateFrom}
                onChange={(date: Date | null) => setDateFrom(date)}
                dateFormat="yyyy-MM-dd"
                className="h-9 w-full rounded-lg border border-yellow-400/30 bg-black px-3 text-xs font-bold text-yellow-400 outline-none lg:w-36"
                calendarClassName="amigos-datepicker"
                popperClassName="z-[9999]"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-gray-500">
                Date To
              </label>

              <DatePicker
                selected={dateTo}
                onChange={(date: Date | null) => setDateTo(date)}
                dateFormat="yyyy-MM-dd"
                minDate={dateFrom || undefined}
                className="h-9 w-full rounded-lg border border-yellow-400/30 bg-black px-3 text-xs font-bold text-yellow-400 outline-none lg:w-36"
                calendarClassName="amigos-datepicker"
                popperClassName="z-[9999]"
              />
            </div>

            <button
              onClick={resetDateFilter}
              className="h-9 w-full rounded-lg border border-yellow-400/40 bg-black px-4 text-xs font-black tracking-widest text-yellow-400 transition hover:bg-yellow-400 hover:text-black lg:w-auto"
            >
              RESET
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
          <div className="grid gap-4 lg:gap-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 2xl:gap-5">
              <DashboardCard title="Total Members" value={totalMembers} subtitle="Selected range" icon={<UsersIcon />} />
              <DashboardCard title="Active Members" value={activeMembers} subtitle="Valid" icon={<UserCheckIcon />} />
              <DashboardCard title="Today Check-ins" value={todayLogs.length} subtitle="Today" icon={<CalendarCheckIcon />} />
              <DashboardCard
                title="Peak Hour"
                value={peakHour?.hour || "--"}
                subtitle={`${peakHour?.checkins || 0} Check-ins`}
                icon={<CalendarCheckIcon />}
              />

              {!isEmployee ? (
                <DashboardCard title="Range Sales" value={formatPeso(filteredSales)} subtitle="By start date" icon={<PesoIcon />} />
              ) : (
                <DashboardCard title="For Renewal" value={renewalMembers} subtitle="7 days" icon={<WarningIcon />} />
              )}

              {!isEmployee ? (
                <DashboardCard title="New Members" value={rangeMembers.length} subtitle="Selected range" icon={<UserPlusIcon />} />
              ) : (
                <DashboardCard title="Expired" value={expiredMembers} subtitle="Follow-up" icon={<ExpiredIcon />} />
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2fr_1fr] xl:gap-5">
              <ChartCard title="Check-ins Overview" className="h-[250px] sm:h-[260px] xl:h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={checkinTrendData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" stroke="#6b7280" fontSize={10} />
                    <YAxis stroke="#6b7280" fontSize={10} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line
                      type="monotone"
                      dataKey="count"
                      name="Check-ins"
                      stroke="#facc15"
                      strokeWidth={3}
                      dot={{ r: 3, fill: "#facc15" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Membership Status" className="h-[250px] sm:h-[260px] xl:h-[230px]">
                <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-[110px_1fr]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={28}
                        outerRadius={45}
                        paddingAngle={4}
                      >
                        <Cell fill="#facc15" />
                        <Cell fill="#3b82f6" />
                        <Cell fill="#ef4444" />
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>

                  <div className="flex flex-col justify-center gap-3">
                    <ProgressRow label="Active" value={activeMembers} total={totalMembers} color="bg-yellow-400" />
                    <ProgressRow label="Renewal" value={renewalMembers} total={totalMembers} color="bg-blue-500" />
                    <ProgressRow label="Expired" value={expiredMembers} total={totalMembers} color="bg-red-400" />
                  </div>
                </div>
              </ChartCard>
            </div>

            {!isEmployee ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3 xl:gap-5">
                <ChartCard title="Sales Overview" className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salesTrendData}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="month" stroke="#6b7280" fontSize={10} />
                      <YAxis stroke="#6b7280" fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(value: any) => formatPeso(value)} />
                      <Bar dataKey="sales" name="Sales" fill="#facc15" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Top Plans" className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={planChartData}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="plan" stroke="#6b7280" fontSize={10} />
                      <YAxis stroke="#6b7280" fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="members" name="Members" fill="#facc15" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Members by Branch" className="h-[260px]">
                  <div className="grid h-full grid-cols-1 items-center gap-4 sm:grid-cols-[95px_1fr]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={branchChartData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={30}
                          outerRadius={45}
                          paddingAngle={4}
                        >
                          {branchChartData.map((_, index) => (
                            <Cell
                              key={index}
                              fill={["#facc15", "#ca8a04", "#71717a", "#eab308", "#a1a1aa"][index % 5]}
                            />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>

                    <div className="flex flex-col justify-center gap-3">
                      {branchChartData.length === 0 ? (
                        <p className="text-[11px] text-gray-500">No branch data.</p>
                      ) : (
                        branchChartData.slice(0, 4).map((item: any) => (
                          <div key={item.name} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate text-gray-400">{item.name}</span>
                            <span className="font-bold text-yellow-400">{item.value}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </ChartCard>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3 xl:gap-5">
                <ChartCard title="New Members Growth" className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={newMembersTrendData}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="date" stroke="#6b7280" fontSize={10} />
                      <YAxis stroke="#6b7280" fontSize={10} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name="New members"
                        stroke="#facc15"
                        fill="#facc15"
                        fillOpacity={0.2}
                        strokeWidth={3}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Quick Summary" className="h-[260px]">
                  <div className="space-y-2">
                    <SummaryRow label="Employees" value={employees.length} />
                    <SummaryRow label="Check-ins" value={todayLogs.length} />
                    <SummaryRow label="Renewals" value={renewalMembers} />
                    <SummaryRow label="Expired" value={expiredMembers} />
                  </div>
                </ChartCard>

                <ChartCard title="Branch" className="h-[260px]">
                  <div className="flex h-full items-center justify-center text-center">
                    <div>
                      <p className="text-xs text-gray-500">Assigned Branch</p>
                      <p className="mt-1 text-base font-black text-yellow-400">
                        {profile?.branch?.branch_name || "-"}
                      </p>
                    </div>
                  </div>
                </ChartCard>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[0.8fr_1.2fr] xl:gap-5">
              <ChartCard title="Peak Check-in Hours (24 Hours)" className="h-[300px] sm:h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={hourlyCheckinData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" />

              <XAxis
                dataKey="hour"
                stroke="#6b7280"
                interval={0}
                fontSize={8}
                angle={-45}
                textAnchor="end"
                height={70}
              />

              <YAxis
                stroke="#6b7280"
                fontSize={10}
              />

              <Tooltip contentStyle={tooltipStyle} />

              <Line
                type="monotone"
                dataKey="checkins"
                name="Check-ins"
                stroke="#facc15"
                strokeWidth={3}
                dot={{
                  fill: "#facc15",
                  r: 3,
                }}
                activeDot={{
                  r: 6,
                }}
              />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Recent Time-ins" className="min-h-[230px]">
                <div className="overflow-auto rounded-lg border border-yellow-400/10">
                  <table className="w-full min-w-[620px] text-[11px]">
                    <thead className="bg-zinc-950 uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-2 text-left">Name</th>
                        <th className="px-3 py-2 text-left">Gym ID</th>
                        <th className="px-3 py-2 text-left">Time</th>
                        <th className="px-3 py-2 text-left">Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {attendanceLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-4 text-center text-gray-500">
                            No recent attendance yet.
                          </td>
                        </tr>
                      ) : (
                        attendanceLogs.slice(0, 5).map((log) => {
                          const date = new Date(log.attendance_time);

                          return (
                            <tr key={log.id} className="border-t border-yellow-400/10">
                              <td className="px-3 py-2 font-semibold text-white">{log.member_name}</td>
                              <td className="px-3 py-2 text-yellow-400">{log.member_code}</td>
                              <td className="px-3 py-2 text-gray-300">
                                {date.toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </td>
                              <td className="px-3 py-2">
                                <span className="rounded-md bg-green-900 px-2 py-1 text-[10px] font-black text-green-300">
                                  TIME IN
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </ChartCard>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function buildDailyTrend(rows: any[], dateColumn: string) {
  const days = Array.from({ length: 7 }).map((_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));

    const key = toDateString(date);

    return {
      key,
      date: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      count: 0,
    };
  });

  rows.forEach((row) => {
    if (!row[dateColumn]) return;

    const rowDate = toDateString(new Date(row[dateColumn]));
    const target = days.find((day) => day.key === rowDate);

    if (target) target.count += 1;
  });

  return days;
}

function DashboardCard({ title, value, subtitle, icon }: any) {
  return (
    <div className="rounded-xl border border-yellow-400/15 bg-black p-3 shadow-[0_0_12px_rgba(250,204,21,0.04)]">
      <div className="mb-1 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-yellow-400/10 text-yellow-400">
          {icon}
        </div>

        <p className="truncate text-[11px] text-gray-400">{title}</p>
      </div>

      <h2 className="truncate text-lg font-black text-white sm:text-xl">{value}</h2>
      <p className="text-[11px] text-gray-500">{subtitle}</p>
    </div>
  );
}

function ChartCard({ title, children, className = "" }: any) {
  return (
    <div
      className={`rounded-xl border border-yellow-400/15 bg-black p-4 shadow-[0_0_12px_rgba(250,204,21,0.04)] ${className}`}
    >
      <h2 className="mb-3 text-sm font-black text-white">{title}</h2>
      <div className="h-[calc(100%-32px)] min-h-[120px] overflow-hidden">{children}</div>
    </div>
  );
}

function ProgressRow({ label, value, total, color }: any) {
  const percentage = total === 0 ? 0 : Math.round((value / total) * 100);

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <p className="text-[10px] font-bold text-gray-300">{label}</p>
        <p className="text-[10px] text-gray-500">
          {value} ({percentage}%)
        </p>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
        <div className={`h-full ${color}`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: any) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-yellow-400/10 bg-zinc-950 px-3 py-2">
      <span className="text-[11px] text-gray-400">{label}</span>
      <span className="text-xs font-black text-yellow-400">{value}</span>
    </div>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3ZM8 11c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3Zm0 2c-2.7 0-6 1.3-6 4v2h12v-2c0-2.7-3.3-4-6-4Zm8 0c-.3 0-.7 0-1 .1 1.2.9 2 2.1 2 3.9v2h5v-2c0-2.7-3.3-4-6-4Z" />
    </svg>
  );
}

function UserCheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M12 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM4 20c0-3.3 4-6 8-6 .9 0 1.8.1 2.6.4A6 6 0 0 0 14 17c0 1.1.3 2.1.8 3H4Zm15.5-6.5L21 15l-4.5 4.5L14 17l1.5-1.5 1 1 3-3Z" />
    </svg>
  );
}

function CalendarCheckIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M7 2h2v2h6V2h2v2h3v18H4V4h3V2Zm13 8H4v10h16V10Zm-8 8 5-5-1.4-1.4-3.6 3.6-1.6-1.6L9 15l3 3Z" />
    </svg>
  );
}

function PesoIcon() {
  return <span className="text-base font-black">₱</span>;
}

function UserPlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M15 12c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4 1.8 4 4 4ZM15 14c-2.7 0-8 1.3-8 4v2h10.5c-.3-.6-.5-1.3-.5-2 0-1.5.7-2.8 1.8-3.7-1.4-.2-2.9-.3-3.8-.3ZM21 17h-2v-2h-2v2h-2v2h2v2h2v-2h2v-2Z" />
    </svg>
  );
}

function WarningIcon() {
  return <span className="text-sm font-black">!</span>;
}

function ExpiredIcon() {
  return <span className="text-sm font-black">×</span>;
}